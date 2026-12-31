/**
 * Envoi automatique du package de bienvenue aux nouveaux contacts Leboncoin, depuis le
 * numéro WhatsApp de NeoDrive (celui de Hana) : WhatsApp impose un modèle validé par Meta
 * pour écrire en premier. Quand le client répond, c'est Hana qui prend la conversation.
 * Base : le contact a lui-même écrit à NeoDrive sur Leboncoin (réponse à sa demande),
 * un seul message de bienvenue, STOP respecté.
 */
import { crmDatabase, normalizePhone } from "./crm-agent";
import { isOffTopic, personalLine } from "./welcome-package";

const SITE = "https://www.easydrive-auto.fr";

/** Relais Supabase (fonction neodrive-wa-send) : utilise le jeton Meta de Hana, qui est à jour. */
const RELAY_URL = "https://tzlsdjzcxdjaatcpwqwn.supabase.co/functions/v1/neodrive-wa-send";
export async function relay(action: string, payload: Record<string, unknown>) {
  // Pause de sécurité : numéro WhatsApp en vérification chez Meta (7/11/2026). Aucun envoi sortant sauf si WHATSAPP_SENDING=on.
  // Exception : les alertes vers le WhatsApp personnel du fondateur (06 28 26 14 46) restent permises.
  if ((action === "send-template" || action === "send-text") && process.env.WHATSAPP_SENDING !== "on" && String(payload.to || "").replace(/\D/g, "").slice(-9) !== "628261446") {
    throw Object.assign(new Error("Envois WhatsApp en pause (compte en vérification)"), { fatal: true });
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw Object.assign(new Error("Clé Supabase du serveur absente"), { fatal: true });
  const r = await fetch(RELAY_URL, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }), cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

/** Diagnostic WhatsApp (état du numéro, abonnement webhook de Hana) ou ré-abonnement. N'envoie aucun message. */
export async function waAdmin(action: "health" | "subscribe") {
  const r = await relay(action, {});
  if (!r.ok) throw new Error(r.j?.error?.message || r.j?.error || `Relais ${r.status}`);
  return r.j;
}

export const PACKAGE_TEMPLATE = process.env.WHATSAPP_PACKAGE_TEMPLATE || "neodrive_bienvenue_v2";
export const PACKAGE_VIDEO = `${"https://www.easydrive-auto.fr"}/presentation.mp4`;

/** Corps du modèle Meta du package de bienvenue ({{1}} = prénom) : aussi montré dans « 💬 Conversation WhatsApp » de l'espace équipe. */
export const PACKAGE_BODY = [
  "Bonjour {{1}},",
  "",
  "Vous avez contacté NeoDrive sur Leboncoin au sujet de notre voiture sans permis électrique. Voici la vidéo de présentation.",
  "",
  "Voiture neuve, garantie 2 ans : 5 990 €, en stock. Livraison chez vous 350 €, carte grise 150 €. Paiement à la livraison, sans acompte.",
  "",
  "Pour qui est la voiture, et quel est votre code postal ?",
].join("\n");

export function packageParams(lead: any): [string, string] {
  const first = String(lead?.nom || "").trim().split(/\s+/)[0] || "";
  const prenom = first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : "et merci";
  const perso = (personalLine(lead) || "Votre NeoDrive peut être livrée chez vous rapidement.").replace(/\n+/g, " ");
  return [prenom, perso.slice(0, 300)];
}

/** Lit (et crée si demandé) le modèle du package chez Meta, et celui de la relance. */
export async function packageTemplateStatus(create: boolean) {
  const pkg = await packageOnlyStatus(create);
  let relance: any = null;
  try { relance = await relanceTemplateStatus(create); } catch (e: any) { relance = { name: "relances", status: "ERREUR", reason: e?.message || null }; }
  let rapport: any = null;
  try { rapport = await templateStatus(RAPPORT_TEMPLATE, create, [{ type: "BODY", text: RAPPORT_BODY, example: { body_text: [["06/11 15:20", "Package → Marie (06 12 34 56 78) · Relance J+1 → Paul (07 98 76 54 32)"]] } }], "UTILITY"); } catch (e: any) { rapport = { name: RAPPORT_TEMPLATE, status: "ERREUR", reason: e?.message || null }; }
  return { ...pkg, relance, rapport };
}

async function packageOnlyStatus(create: boolean) {
  return templateStatus(PACKAGE_TEMPLATE, create, async () => {
    const up = await relay("upload-handle", { url: PACKAGE_VIDEO, type: "video/mp4" });
    if (!up.ok || !up.j?.h) throw new Error(up.j?.error?.message || up.j?.error || "Téléversement de la vidéo refusé");
    return [
      { type: "HEADER", format: "VIDEO", example: { header_handle: [up.j.h] } },
      { type: "BODY", text: PACKAGE_BODY, example: { body_text: [["Marie"]] } },
      { type: "FOOTER", text: "Répondez STOP pour ne plus être contacté" },
      { type: "BUTTONS", buttons: [
        { type: "URL", text: "Voir toutes les vidéos", url: `${SITE}/videos` },
        { type: "URL", text: "Voir le prix et réserver", url: `${SITE}/reservation-devis` },
        { type: "QUICK_REPLY", text: "STOP" },
      ] },
    ];
  });
}

export async function templateStatus(name: string, create: boolean, components: any[] | (() => Promise<any[]>), category = "MARKETING") {
  const r = await relay("template-status", { name });
  if (!r.ok) throw new Error(r.j?.error?.message || r.j?.error || "Lecture du modèle impossible");
  const found = (r.j.data || []).find((x: any) => x.name === name);
  if (found || !create) return { name, status: found?.status || "ABSENT", reason: found?.rejected_reason || null };
  const comps = typeof components === "function" ? await components() : components;
  const c = await relay("template-create", { template: { name, category, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", components: comps } });
  if (!c.ok) throw new Error(c.j?.error?.error_user_msg || c.j?.error?.message || "Création du modèle refusée");
  return { name, status: String(c.j.status || "PENDING"), reason: null };
}

async function sendTemplate(phone: string, params: string[], name = PACKAGE_TEMPLATE) {
  const r = await relay("send-template", { to: normalizePhone(phone), name, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params, ...(name === PACKAGE_TEMPLATE ? { headerVideo: PACKAGE_VIDEO } : {}) });
  if (!r.ok) {
    const code = r.j?.error?.code;
    throw Object.assign(new Error(r.j?.error?.message || r.j?.error || "Envoi refusé"), { code, fatal: r.status === 401 || r.status === 403 || code === 190 || code === 132001 || code === 131042 });
  }
  return r.j?.messages?.[0]?.id || null;
}

const sentPackage = (lead: any) => (Array.isArray(lead?.history) ? lead.history : []).some((h: any) => h?.type === "package");

/** Envoie le package aux nouveaux contacts (au plus `limit` par appel, pour protéger le numéro). */
export async function sendDailyPackages(limit = Number(process.env.PACKAGE_PER_RUN || 20)) {
  const db = crmDatabase();
  const { data, error } = await db.from("leads").select("*").eq("statut", "Nouveau").is("opted_out_at", null).not("telephone", "is", null).order("id", { ascending: true }).limit(400);
  if (error) throw new Error(error.message);
  // Seulement les NOUVEAUX contacts (pas de rattrapage de l'ancien stock), pour protéger le numéro.
  const maxAge = Date.now() - Number(process.env.PACKAGE_MAX_AGE_DAYS || 2) * 86400000;
  const todo = (data || []).filter((l: any) => normalizePhone(l.telephone) && normalizePhone(l.telephone) !== OWNER_TEST_PHONE && !sentPackage(l) && !isOffTopic(l) && l.created_at && new Date(l.created_at).getTime() >= maxAge).slice(0, limit);
  const results: any[] = []; let stopped = "";
  for (const lead of todo) {
    try {
      const params = [packageParams(lead)[0]];
      const id = await sendTemplate(lead.telephone, params);
      const now = new Date().toISOString();
      const body = "🎬 [vidéo de présentation]\n" + PACKAGE_BODY.replace("{{1}}", params[0]);
      await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel: "whatsapp", body, provider_message_id: id, status: "sent", ai_generated: false });
      await db.from("leads").update({ statut: "Contacté", phase: "Attente réponse", last_contact_at: now, derniere_relance: now, next_followup_at: null, history: [...(Array.isArray(lead.history) ? lead.history : []), { type: "package", template: PACKAGE_TEMPLATE, sent_at: now, basis: "réponse à la demande Leboncoin" }].slice(-60), updated_at: now }).eq("id", lead.id);
      results.push({ id: lead.id, sent: true, nom: lead.nom || "", tel: lead.telephone, type: "package" });
    } catch (e: any) {
      if (e?.code === 131026) {
        // Pas de WhatsApp sur ce numéro : on le note, l'e-mail et le SMS prennent le relais.
        const at = new Date().toISOString();
        await db.from("leads").update({ statut: "Contacté", phase: "Attente réponse", history: [...(Array.isArray(lead.history) ? lead.history : []), { type: "package", channel: "none", reason: "no_whatsapp", sent_at: at }].slice(-60), updated_at: at }).eq("id", lead.id);
        results.push({ id: lead.id, noWhatsapp: true });
        continue;
      }
      results.push({ id: lead.id, error: e?.message || "erreur" });
      if (e?.fatal) { stopped = e.message; break; }
    }
  }
  return { sent: results.filter(r => r.sent).length, failed: results.filter(r => r.error).length, remaining: Math.max(0, (data || []).filter((l: any) => normalizePhone(l.telephone) && !sentPackage(l) && !isOffTopic(l)).length - results.filter(r => r.sent).length), stopped, results };
}

/* ---------- Relances automatiques : 3 messages différents, arrêt dès la première réponse ou STOP ---------- */
const CATALOGUE = { link: `${SITE}/catalogue-neodrive-2026.pdf`, filename: "Catalogue NeoDrive 2026.pdf" };
type Step = { step: number; name: string; afterDays: number; body: string; header?: "VIDEO" | "DOCUMENT"; media?: string };
export const RELANCES: Step[] = [
  { step: 1, name: "neodrive_relance_livraison", afterDays: 1, header: "VIDEO", media: `${SITE}/client1.mp4`, body: [
    "Bonjour {{1}} 🙂",
    "",
    "Voici une vraie livraison NeoDrive chez un client 🚚 C'est comme ça que votre voiture arrive chez vous, prête à rouler.",
    "",
    "La Confort est en stock à 5 990 €, rien à payer avant la livraison.",
    "",
    "Quel est votre code postal ? Je vous donne le prix livré chez vous.",
  ].join("\n") },
  { step: 2, name: "neodrive_relance_catalogue", afterDays: 2, header: "DOCUMENT", media: CATALOGUE.link, body: [
    "Bonjour {{1}},",
    "",
    "Je vous laisse notre catalogue 2026 📄 : les 3 versions, les équipements et les prix.",
    "",
    "Vous hésitez entre quelles versions ? Dites-moi pour qui c'est et je vous conseille en 2 minutes.",
  ].join("\n") },
  { step: 3, name: "neodrive_relance_derniere", afterDays: 4, body: [
    "Bonjour {{1}},",
    "",
    "Dernier message de ma part concernant votre demande NeoDrive 🙂",
    "",
    "Si votre projet tient toujours, répondez simplement OUI : je vous prépare le prix livré chez vous ou un conseiller vous rappelle.",
    "",
    "Sinon, pas de souci, je ne vous relancerai plus. Bonne journée !",
  ].join("\n") },
];

async function relanceComponents(st: Step) {
  const comps: any[] = [];
  if (st.header) {
    const up = await relay("upload-handle", { url: st.media, type: st.header === "VIDEO" ? "video/mp4" : "application/pdf" });
    if (!up.ok || !up.j?.h) throw new Error(up.j?.error?.message || up.j?.error || "Téléversement du média refusé");
    comps.push({ type: "HEADER", format: st.header, example: { header_handle: [up.j.h] } });
  }
  comps.push({ type: "BODY", text: st.body, example: { body_text: [["Marie"]] } });
  comps.push({ type: "FOOTER", text: "Répondez STOP pour ne plus être contacté" });
  comps.push({ type: "BUTTONS", buttons: [{ type: "URL", text: "Prix livré et réservation", url: `${SITE}/reservation-devis` }, { type: "QUICK_REPLY", text: "STOP" }] });
  return comps;
}

async function relanceTemplateStatus(create: boolean) {
  const out: any[] = [];
  for (const st of RELANCES) {
    try { out.push(await templateStatus(st.name, create, () => relanceComponents(st))); }
    catch (e: any) { out.push({ name: st.name, status: "ERREUR", reason: e?.message || null }); }
  }
  const all = out.every(x => x.status === "APPROVED") ? "APPROVED" : out.some(x => x.status === "REJECTED") ? "REJECTED" : out.some(x => x.status === "PENDING") ? "PENDING" : out.some(x => x.status === "ERREUR") ? "ERREUR" : "ABSENT";
  return { name: "relances", status: all, reason: null, details: out };
}

async function sendRelanceTemplate(phone: string, prenom: string, st: Step) {
  const r = await relay("send-template", { to: normalizePhone(phone), name: st.name, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: [prenom],
    ...(st.header === "VIDEO" ? { headerVideo: st.media } : {}), ...(st.header === "DOCUMENT" ? { headerDocument: CATALOGUE } : {}) });
  if (!r.ok) { const code = r.j?.error?.code; throw Object.assign(new Error(r.j?.error?.message || r.j?.error || "Envoi refusé"), { fatal: r.status === 401 || r.status === 403 || code === 190 || code === 132001 || code === 131042 }); }
  return r.j?.messages?.[0]?.id || null;
}

/** Numéros qui ont répondu sur WhatsApp (conversations de Hana) depuis une date. */
async function repliedSince(phones: string[], sinceIso: string) {
  const db = crmDatabase(); const out = new Set<string>();
  if (!phones.length) return out;
  const { data } = await db.from("whatsapp_ai_processed").select("phone,created_at").in("phone", phones).gte("created_at", sinceIso).limit(5000);
  for (const row of data || []) out.add(String((row as any).phone));
  return out;
}

/** Envoie la relance suivante (J+1 vidéo livraison, J+3 catalogue, J+7 dernier message) aux contacts sans réponse. Pas le dimanche. */
export async function sendRelances(limit = Number(process.env.RELANCE_PER_RUN || 20)) {
  if (new Date().toLocaleDateString("fr-FR", { weekday: "long", timeZone: "Europe/Paris" }) === "dimanche") return { sent: 0, failed: 0, answered: 0, stopped: "", results: [], skipped: "dimanche" };
  const db = crmDatabase();
  const { data, error } = await db.from("leads").select("*").eq("statut", "Contacté").is("opted_out_at", null).not("telephone", "is", null).order("id", { ascending: true }).limit(1000);
  if (error) throw new Error(error.message);
  const hist = (l: any) => (Array.isArray(l?.history) ? l.history : []);
  const now = Date.now();
  const candidates = (data || []).map((l: any) => {
    const pkg = hist(l).find((h: any) => h?.type === "package");
    if (!pkg?.sent_at || !normalizePhone(l.telephone) || (pkg.channel && pkg.channel !== "whatsapp")) return null;
    const done = hist(l).filter((h: any) => h?.type === "relance");
    const lastStep = done.reduce((m: number, h: any) => Math.max(m, Number(h?.step || 0)), 0);
    const next = RELANCES.find(r => r.step === lastStep + 1);
    if (!next) return null;
    const lastAt = lastStep ? done.find((h: any) => Number(h?.step) === lastStep)?.sent_at : pkg.sent_at;
    if (!lastAt || now - new Date(lastAt).getTime() < next.afterDays * 86400000) return null;
    if (l.last_inbound_at && new Date(l.last_inbound_at).getTime() >= new Date(pkg.sent_at).getTime()) return null;
    return { lead: l, next, since: pkg.sent_at as string };
  }).filter(Boolean) as { lead: any; next: Step; since: string }[];
  const oldest = candidates.reduce((m, c) => (!m || c.since < m ? c.since : m), "");
  const replied = await repliedSince(candidates.map(c => normalizePhone(c.lead.telephone)), oldest || new Date(now - 30 * 86400000).toISOString());
  const answered = candidates.filter(c => replied.has(normalizePhone(c.lead.telephone)));
  for (const c of answered) await db.from("leads").update({ statut: "Chaud", phase: "Attente réponse", last_inbound_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", c.lead.id);
  const todo = candidates.filter(c => !replied.has(normalizePhone(c.lead.telephone))).slice(0, limit);
  const results: any[] = []; let stopped = "";
  for (const { lead, next } of todo) {
    try {
      const prenom = packageParams(lead)[0];
      const id = await sendRelanceTemplate(lead.telephone, prenom, next);
      const at = new Date().toISOString();
      await db.from("crm_messages").insert({ lead_id: lead.id, direction: "outbound", channel: "whatsapp", body: (next.header ? `[${next.header === "VIDEO" ? "vidéo livraison" : "catalogue PDF"}]\n` : "") + next.body.replace("{{1}}", prenom), provider_message_id: id, status: "sent", ai_generated: false });
      await db.from("leads").update({ phase: next.step === 3 ? "Terminé si pas de réponse" : "Réfléchit", last_contact_at: at, derniere_relance: at, history: [...hist(lead), { type: "relance", step: next.step, template: next.name, sent_at: at }].slice(-60), updated_at: at }).eq("id", lead.id);
      results.push({ id: lead.id, step: next.step, sent: true, nom: lead.nom || "", tel: lead.telephone, type: `relance${next.step}` });
    } catch (e: any) {
      results.push({ id: lead.id, error: e?.message || "erreur" });
      if (e?.fatal) { stopped = e.message; break; }
    }
  }
  return { sent: results.filter(r => r.sent).length, failed: results.filter(r => r.error).length, answered: answered.length, stopped, results };
}

/** Test du fondateur : envoie le package uniquement à son numéro personnel (fixe, aucun autre numéro possible). */
const OWNER_TEST_PHONE = "33628261446";
export async function sendOwnerTestPackage() {
  const id = await sendTemplate(OWNER_TEST_PHONE, ["Mansour"]);
  return { sent: true, to: "06 28 26 14 46", id };
}

/* ---------- Copie et résumé pour le fondateur sur son WhatsApp ---------- */
const RAPPORT_TEMPLATE = "neodrive_rapport_envois";
const RAPPORT_BODY = "📊 Envois NeoDrive du {{1}} : {{2}}. Le détail est dans le CRM.";
const LABEL: Record<string, string> = { package: "Package WhatsApp", relance1: "Relance J+1 (vidéo livraison)", relance2: "Relance J+3 (catalogue)", relance3: "Relance J+7 (dernier message)", email1: "E-mail catalogue + vidéos", email2: "E-mail prix livré", email3: "E-mail financement (propriétaire, pas locataire)", email4: "E-mail livraisons clients (confiance)", sms: "SMS de bienvenue", sms_mid: "Relance SMS J+2 (catalogue + vidéos)", sms2: "Relance SMS J+5", missed_sms: "SMS appel manqué", sms_campaign: "Campagne SMS rappel (anciens contacts)", hana_relance: "Relance conversation Hana (conseiller)" };
const fmtTel = (t: string) => { const n = normalizePhone(t); return n.startsWith("33") ? ("0" + n.slice(2)).replace(/(\d{2})(?=\d)/g, "$1 ") : n; };

/** Après chaque envoi : une copie de chaque type de message envoyé + la liste des clients, sur le WhatsApp du fondateur. */
export async function notifyOwner(sent: any[], copyEmail?: (type: string) => Promise<void>) {
  const ok = sent.filter(r => r?.sent);
  if (!ok.length) return { notified: false };
  const types = [...new Set(ok.map(r => String(r.type)))];
  for (const t of types) {
    try {
      if (t === "package") await sendTemplate(OWNER_TEST_PHONE, ["Mansour"]);
      else if (t.startsWith("email") || t.startsWith("sms") || t === "missed_sms") { if (copyEmail) await copyEmail(t); }
      else { const st = RELANCES.find(r => `relance${r.step}` === t); if (st) await sendRelanceTemplate(OWNER_TEST_PHONE, "Mansour", st); }
    } catch (e) { console.error("[OWNER] copie impossible", t, e); }
  }
  const when = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const lines = types.map(t => `${LABEL[t] || t} (${ok.filter(r => r.type === t).length}) : ` + ok.filter(r => r.type === t).map(r => `${String(r.nom || "Sans nom").trim().split(/\s+/)[0]} ${r.email || fmtTel(r.tel)}`).join(", "));
  const text = `📊 Envois NeoDrive du ${when}\n\n` + lines.join("\n\n") + `\n\nVous venez de recevoir une copie de chaque message envoyé (WhatsApp ici, e-mails sur votre boîte mail). Détail dans le CRM : ${SITE}/crm`;
  const r = await relay("send-text", { to: OWNER_TEST_PHONE, text }).catch(() => ({ ok: false, j: {} as any, status: 0 }));
  if (r.ok) return { notified: true, via: "texte" };
  if (process.env.WHATSAPP_SENDING !== "on") {
    // WhatsApp en pause : résumé par e-mail.
    try { const { sendEmail, brevoReady, OWNER_EMAIL } = await import("./brevo"); if (brevoReady()) { await sendEmail(OWNER_EMAIL, "Mansour", `NeoDrive — envois du ${when}`, `<pre style="font-family:Arial,sans-serif;white-space:pre-wrap">${text.replace(/</g, "&lt;")}</pre>`); return { notified: true, via: "email" }; } } catch (e) { console.error("[OWNER] email", e); }
    return { notified: false, via: "pause" };
  }
  // Hors fenêtre de 24 h : modèle « rapport » (une seule ligne, sans retour à la ligne).
  const flat = lines.join(" · ").replace(/\s+/g, " ").slice(0, 900);
  const t = await relay("send-template", { to: OWNER_TEST_PHONE, name: RAPPORT_TEMPLATE, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: [when, flat] });
  return { notified: t.ok, via: "modèle", error: t.ok ? null : (t.j?.error?.message || t.j?.error) };
}

/** Message WhatsApp libre au fondateur (modèle « rapport » si la fenêtre de 24 h est fermée). */
export async function whatsappOwner(text: string, title: string) {
  const r = await relay("send-text", { to: OWNER_TEST_PHONE, text }).catch(() => ({ ok: false, status: 0, j: {} as any }));
  if (r.ok) return true;
  const when = new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const t = await relay("send-template", { to: OWNER_TEST_PHONE, name: RAPPORT_TEMPLATE, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: [when, `${title} — ${text}`.replace(/\s+/g, " ").slice(0, 900)] });
  return t.ok;
}

/** Nombre de messages WhatsApp commerciaux (packages + relances) déjà envoyés aujourd'hui (heure de Paris). */
export async function whatsappSentToday() {
  const today = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  const { data } = await crmDatabase().from("leads").select("history").gte("updated_at", new Date(Date.now() - 2 * 86400000).toISOString()).limit(3000);
  let n = 0;
  for (const l of data || []) for (const h of (Array.isArray((l as any).history) ? (l as any).history : [])) {
    if ((h?.type === "package" || h?.type === "relance") && h?.channel !== "none" && h?.sent_at && new Date(h.sent_at).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }) === today) n++;
  }
  return n;
}
