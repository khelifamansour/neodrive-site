/**
 * Preuves après un appel et relances liées à un devis (file unique : table proof_followups).
 *
 * - « appel » : dès qu'un appel a lieu (standard IA Vapi, ou résultat d'appel noté par l'équipe), le client reçoit
 *   un SMS court et, si on a son e-mail, un e-mail avec les preuves (vidéos de vraies livraisons, prix livré,
 *   paiement à la livraison, garantie 2 ans). Une seule fois par client et par jour.
 * - « devis » : quand l'équipe note « Devis envoyé », 4 relances sont programmées : H+2, J+1, J+3, J+7.
 *   Elles s'arrêtent dès que le client répond, réserve, passe en Client / Perdu, se désinscrit ou change de phase.
 *
 * Interrupteurs (désactivés par défaut) : CALL_FOLLOWUP=on et QUOTE_FOLLOWUP=on.
 * Heures d'envoi : 8 h – 20 h (heure de Paris), sinon l'envoi attend le prochain passage du cron /api/crm/proof-followups.
 * Le plafond SMS de lib/brevo.ts (1 SMS par client sur SMS_CAP_DAYS jours) s'applique : un SMS refusé bascule sur l'e-mail.
 * Les relances e-mail automatiques classiques (/api/crm/auto-followup) ignorent déjà la phase « Devis envoyé » : pas de doublon.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE, brevoReady, isEmailQuotaError, sendEmail, sendSms, unsubscribeUrl } from "./brevo";
import { normalizePhone } from "./crm-agent";
import { CONFORT_DELIVERED_TOTAL, DELIVERY_FLAT_PRICE, REGISTRATION_PRICE, VEHICLES } from "./neodrive-pricing";
import { RELANCES, relay } from "./package-sender";

type DB = SupabaseClient;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const PHONE = "06 89 78 17 10";
export const VIDEO_TEMOIGNAGE = "https://tzlsdjzcxdjaatcpwqwn.supabase.co/storage/v1/object/public/social-media/site/temoignage-yonne.mp4";
export const VIDEO_LIVRAISON = `${SITE}/client1.mp4`;
/** Prix Citroën Ami relevé sur citroen.fr le 31/12/2026 (même chiffre que la page d'accueil). */
const AMI_PRICE = 8490;
const eur = (n: number) => `${n.toLocaleString("fr-FR").replace(/\s/g, " ")} €`;
/** Adresse courte pour les SMS (textes GSM-7 : ni emoji ni ê/ç/î/ô, pour rester sur 2 SMS au plus). */
const SHORT = "easydrive-auto.fr";
const CONFORT = VEHICLES.confort.price;
const SAVING = AMI_PRICE - CONFORT;

export const callFollowupOn = () => process.env.CALL_FOLLOWUP === "on";
export const quoteFollowupOn = () => process.env.QUOTE_FOLLOWUP === "on";

/** Résultats d'appel de l'équipe qui déclenchent l'envoi des preuves. */
export const CALL_PROOF_RESULTS = ["Intéressé", "Devis envoyé", "À rappeler", "Injoignable", "Messagerie"];
const MISSED = ["Injoignable", "Messagerie"];

/** Décalages de la séquence « devis » (en heures). */
const QUOTE_STEPS = [2, 24, 72, 168];

export function parisHour(d = new Date()) { return Number(d.toLocaleString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false })); }
export const inSendingHours = (d = new Date()) => { const h = parisHour(d); return h >= 8 && h < 20; };
const firstName = (n: unknown) => { const s = String(n || "").trim().split(/\s+/)[0] || ""; return /prospect|client|appel/i.test(s) ? "" : s; };

/* ───────────── Textes ───────────── */

export function callSms(lead: Row, missed: boolean) {
  const p = firstName(lead.nom); const hi = p ? `Bonjour ${p}` : "Bonjour";
  return `${hi}, ${missed ? "nous avons essayé de vous joindre" : "merci pour votre appel"}. NeoDrive Confort neuve ${eur(CONFORT_DELIVERED_TOTAL)} livrée, carte grise comprise, paiement à la livraison, garantie 2 ans. Vidéos clients : ${SHORT}/videos - ${PHONE}`;
}

function shell(lead: Row, intro: string, body: string) {
  const p = firstName(lead.nom);
  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#141414;line-height:1.55;max-width:620px">
<p>${p ? `Bonjour ${p},` : "Bonjour,"}</p><p>${intro}</p>${body}
<p style="margin-top:18px"><a href="${SITE}/reservation-devis?modele=confort" style="display:inline-block;background:#f05a28;color:#fff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:10px">Recevoir mon devis</a></p>
<p>Une question ? Appelez-nous au <b>${PHONE}</b>, nous répondons nous-mêmes.</p>
<p>Bien cordialement,<br>Mansour – NeoDrive</p>
${lead.id ? `<p style="font-size:12px;color:#777">Vous ne souhaitez plus recevoir nos messages ? <a href="${unsubscribeUrl(Number(lead.id))}" style="color:#777">Se désinscrire</a></p>` : ""}</div>`;
}

const PROOFS = `<table style="border-collapse:collapse;width:100%;margin:10px 0">
<tr><td style="padding:8px;border-bottom:1px solid #eee">NeoDrive Confort neuve, en stock</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${eur(CONFORT)}</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee">Livraison et préparation, partout en France métropolitaine</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${eur(DELIVERY_FLAT_PRICE)}</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eee">Carte grise</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${eur(REGISTRATION_PRICE)}</td></tr>
<tr><td style="padding:8px;font-weight:bold">Total livrée chez vous</td><td style="padding:8px;text-align:right;font-weight:bold;white-space:nowrap">${eur(CONFORT_DELIVERED_TOTAL)}</td></tr></table>
<ul style="padding-left:18px">
<li><b>0 € d'acompte</b> : vous payez à la livraison, la voiture devant vous.</li>
<li><b>Garantie 2 ans</b>, intervention chez vous en cas de panne.</li>
<li><b>Carrosserie en acier</b>, chauffage, caméra de recul, Bluetooth, alarme.</li></ul>
<p><b>Ils l'ont reçue :</b><br>▶ <a href="${VIDEO_TEMOIGNAGE}">Témoignage d'une cliente (Yonne)</a><br>▶ <a href="${VIDEO_LIVRAISON}">Une vraie livraison chez un client</a><br>▶ <a href="${SITE}/videos">Toutes nos vidéos</a></p>`;

const COMPARE = `<p><b>Faites le vrai calcul :</b></p><ul style="padding-left:18px">
<li><b>Citroën Ami neuve : ${eur(AMI_PRICE)}</b> (prix relevé sur citroen.fr le 31/12/2026). NeoDrive Confort neuve : ${eur(CONFORT)}. <b>${eur(SAVING)} de moins.</b></li>
<li><b>Leasing</b> : vous payez chaque mois, puis vous rendez la voiture. L'argent est perdu.</li>
<li><b>Occasion entre particuliers</b> : contrôle technique et réparations à prévoir, batterie souvent fatiguée, pannes après l'achat, vendue sans garantie.</li>
<li><b>NeoDrive</b> : neuve, garantie 2 ans, elle est à vous et vous pouvez la revendre.</li></ul>`;

export function callEmail(lead: Row, missed: boolean) {
  return {
    subject: missed ? "NeoDrive : nous avons essayé de vous joindre" : "Merci pour votre appel : votre NeoDrive livrée chez vous",
    html: shell(lead, missed ? "Nous avons essayé de vous joindre au sujet de votre voiture sans permis. Voici l'essentiel, pour décider tranquillement :" : "Merci pour votre appel. Comme promis, voici l'essentiel pour décider tranquillement :", PROOFS),
  };
}

function quoteContent(step: number, lead: Row) {
  const p = firstName(lead.nom); const hi = p ? `Bonjour ${p}` : "Bonjour";
  if (step === 1) return { sms: `${hi}, votre devis NeoDrive : Confort neuve ${eur(CONFORT_DELIVERED_TOTAL)} livrée, carte grise comprise, rien à payer avant la livraison. Vidéos : ${SHORT}/videos - ${PHONE}`, subject: "Votre devis NeoDrive : les réponses à vos questions", html: shell(lead, "Suite à votre devis, voici l'essentiel :", PROOFS) };
  if (step === 2) return { sms: `${hi}, une vraie livraison NeoDrive chez un client : ${SHORT}/client1.mp4 La Confort est en stock, livrée en 1 à 4 semaines. ${PHONE}`, subject: "Une vraie livraison NeoDrive, en vidéo", html: shell(lead, "Rien ne vaut une vraie livraison. Voici comment votre voiture arrive chez vous :", `<p>▶ <a href="${VIDEO_LIVRAISON}">Livraison chez un client</a><br>▶ <a href="${VIDEO_TEMOIGNAGE}">Témoignage d'une cliente</a></p><p>La Confort est en stock : livrée chez vous en 1 à 4 semaines, ${eur(CONFORT_DELIVERED_TOTAL)} tout compris.</p>`) };
  if (step === 3) return { sms: `${hi}, Citroen Ami neuve ${eur(AMI_PRICE)}, NeoDrive Confort neuve ${eur(CONFORT)} : ${eur(SAVING)} de moins, garantie 2 ans. ${SHORT} - ${PHONE}`, subject: "Ami, leasing, occasion ou NeoDrive : le vrai calcul", html: shell(lead, "Vous comparez sans doute plusieurs solutions. C'est normal, voici le vrai calcul :", COMPARE + PROOFS) };
  return { sms: `${hi}, dernier message au sujet de votre devis NeoDrive (${eur(CONFORT_DELIVERED_TOTAL)} livrée, paiement à la livraison). Si votre projet tient toujours : ${PHONE}`, subject: "NeoDrive : dernier message au sujet de votre devis", html: shell(lead, "C'est notre dernier message au sujet de votre devis. Si votre projet tient toujours, nous sommes là :", `<p>Votre NeoDrive Confort neuve : <b>${eur(CONFORT_DELIVERED_TOTAL)} livrée chez vous</b>, carte grise comprise, rien à payer avant la livraison, garantie 2 ans.</p>`) };
}

/* ───────────── Programmation ───────────── */

/** Après un appel : programme l'envoi des preuves (une fois par client et par jour) et l'envoie tout de suite si on est dans les heures d'envoi. */
export async function queueCallFollowup(db: DB, leadId: number, result = "") {
  if (!callFollowupOn() || !leadId) return { queued: false, reason: "CALL_FOLLOWUP désactivé" };
  const { data, error } = await db.from("proof_followups").insert({ lead_id: leadId, kind: "appel", step: 1, detail: result || null }).select("id").maybeSingle();
  if (error || !data) return { queued: false, reason: error?.code === "23505" ? "déjà envoyé aujourd'hui" : error?.message || "?" };
  if (inSendingHours()) await processProofFollowups(db, { ids: [Number(data.id)] });
  return { queued: true };
}

/** « Devis envoyé » : programme les 4 relances (les anciennes relances devis encore en attente sont annulées). */
export async function queueQuoteFollowups(db: DB, leadId: number) {
  if (!quoteFollowupOn() || !leadId) return { queued: 0 };
  // Les relances d'un devis précédent encore en attente sont remplacées par celles du nouveau devis.
  await db.from("proof_followups").delete().eq("lead_id", leadId).eq("kind", "devis").eq("status", "à envoyer");
  const now = Date.now(); let queued = 0;
  for (const [i, h] of QUOTE_STEPS.entries()) {
    const { error } = await db.from("proof_followups").insert({ lead_id: leadId, kind: "devis", step: i + 1, due_at: new Date(now + h * 3600e3).toISOString() });
    if (!error) queued++; // conflit = étape déjà envoyée aujourd'hui (devis noté deux fois le même jour)
  }
  return { queued };
}

/* ───────────── Envoi ───────────── */

async function blocked(db: DB, lead: Row, kind: string, since: string | null): Promise<string | null> {
  if (!lead) return "client introuvable";
  if (lead.opted_out_at) return "désinscrit";
  if (["Client", "Perdu"].includes(String(lead.statut || ""))) return `statut ${lead.statut}`;
  if (kind === "devis" && lead.phase !== "Devis envoyé") return `phase changée (${lead.phase || "aucune"})`;
  if (kind === "devis" && since && lead.last_inbound_at && new Date(lead.last_inbound_at) > new Date(since)) return "le client a répondu";
  const phone = normalizePhone(lead.telephone || "");
  if (phone) {
    const k9 = phone.slice(-9);
    const [{ data: bl }, { data: res }] = await Promise.all([
      db.from("whatsapp_blacklist").select("phone").ilike("phone", `%${k9}`).limit(1),
      db.from("reservations").select("id").ilike("telephone", `%${k9.slice(-8)}`).neq("statut", "Annulée").limit(1),
    ]);
    if (bl?.length) return "numéro sur liste noire";
    if (res?.length) return "a déjà une réservation";
  }
  if (lead.email) {
    const { data: res } = await db.from("reservations").select("id").ilike("email", String(lead.email)).neq("statut", "Annulée").limit(1);
    if (res?.length) return "a déjà une réservation";
  }
  return null;
}

async function tryEmail(lead: Row, subject: string, html: string): Promise<string | null> {
  if (!lead.email || !brevoReady()) return null;
  try { await sendEmail(String(lead.email), String(lead.nom || ""), subject, html, undefined, { label: "preuves-relance" }); return "email"; }
  catch (e) { if (isEmailQuotaError(e)) return null; throw e; }
}
async function trySms(lead: Row, text: string): Promise<string | null> {
  if (!lead.telephone) return null;
  try { return (await sendSms(String(lead.telephone), text, "marketing")) ? "sms" : null; } catch { return null; }
}
async function tryWhatsApp(lead: Row): Promise<string | null> {
  if (process.env.WHATSAPP_SENDING !== "on" || !lead.telephone) return null;
  const t = RELANCES[0]; const to = normalizePhone(lead.telephone);
  const r = await relay("send-template", { to, name: t.name, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: [firstName(lead.nom) || "et merci"], headerVideo: t.media }).catch(() => ({ ok: false }));
  return r.ok ? "whatsapp" : null;
}

/** Envoie les relances dues (ou celles demandées par id). Retourne le détail par ligne. */
export async function processProofFollowups(db: DB, opts: { ids?: number[]; limit?: number } = {}) {
  const out: Row[] = [];
  if (!opts.ids && !inSendingHours()) return out;
  let q = db.from("proof_followups").select("*").eq("status", "à envoyer");
  q = opts.ids ? q.in("id", opts.ids) : q.lte("due_at", new Date().toISOString()).order("due_at").limit(opts.limit || 20);
  const { data: rows } = await q;
  for (const r of rows || []) {
    const on = r.kind === "appel" ? callFollowupOn() : quoteFollowupOn();
    if (!on) continue;
    const { data: lead } = await db.from("leads").select("id,nom,email,telephone,statut,phase,opted_out_at,last_inbound_at,history").eq("id", r.lead_id).maybeSingle();
    const why = await blocked(db, lead as Row, r.kind, r.created_at);
    if (why) {
      // Le client a répondu ou a réservé : toute la séquence s'arrête.
      await db.from("proof_followups").update({ status: "arrêtée", detail: why }).eq("lead_id", r.lead_id).eq("kind", r.kind).eq("status", "à envoyer");
      out.push({ id: r.id, stopped: why }); continue;
    }
    const L = lead as Row; const channels: string[] = [];
    try {
      if (r.kind === "appel") {
        const missed = MISSED.includes(String(r.detail || ""));
        const s = await trySms(L, callSms(L, missed)); if (s) channels.push(s);
        const m = callEmail(L, missed); const e = await tryEmail(L, m.subject, m.html); if (e) channels.push(e);
      } else {
        const c = quoteContent(Number(r.step), L);
        if (r.step === 2) { const w = await tryWhatsApp(L); if (w) channels.push(w); }
        if (!channels.length && r.step !== 3) { const s = await trySms(L, c.sms); if (s) channels.push(s); }
        if (!channels.length || r.step === 3) { const e = await tryEmail(L, c.subject, c.html); if (e) channels.push(e); }
      }
    } catch (e) { out.push({ id: r.id, error: (e as Error).message }); continue; }
    const now = new Date().toISOString();
    if (!channels.length) {
      await db.from("proof_followups").update({ status: "impossible", detail: "ni SMS (plafond ou numéro absent) ni e-mail" }).eq("id", r.id);
      out.push({ id: r.id, sent: false }); continue;
    }
    await db.from("proof_followups").update({ status: "envoyée", sent_at: now, channel: channels.join("+") }).eq("id", r.id);
    const label = r.kind === "appel" ? "Preuves après appel" : `Relance devis ${r.step}/4`;
    await db.from("crm_messages").insert({ lead_id: L.id, direction: "outbound", channel: channels[0], body: `${label} (${channels.join(" + ")})`, status: "sent", ai_generated: true });
    const history = [...(Array.isArray(L.history) ? L.history : []), { type: r.kind === "appel" ? "call_proofs" : "quote_followup", step: r.step, channel: channels.join("+"), sent_at: now }].slice(-50);
    await db.from("leads").update({ history, last_contact_at: now, derniere_relance: now, updated_at: now }).eq("id", L.id);
    out.push({ id: r.id, sent: true, channels });
  }
  return out;
}
