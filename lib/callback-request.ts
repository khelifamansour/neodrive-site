/**
 * « Je veux être rappelé » : le client demande un rappel en un geste (page /etre-rappele ou /prix-livre),
 * sans calendrier ni rendez-vous fixe. Serveur uniquement.
 *
 * - Lien signé par fiche (HMAC, même principe que le lien de créneaux du recrutement) : callbackLink(leadId).
 * - La fiche passe « Chaud », phase « À rappeler », un événement « callback_requested » est ajouté à history.
 * - Alerte immédiate au fondateur : 1 SMS transactionnel à chacun de ses numéros (jamais le 06 76 19 22 34)
 *   + 1 e-mail « URGENT : client à rappeler – Nom ». De 22 h à 8 h (Paris) l'alerte est mise en attente
 *   (pending: true) et envoyée à 8 h par /api/crm/rappel-client (tâche planifiée).
 * - Aucun message n'est envoyé au client. next_followup_at n'est jamais modifié (pas de relance déclenchée).
 */
import { createHmac, timingSafeEqual } from "crypto";
import { crmDatabase, normalizePhone } from "./crm-agent";
import { brevoReady, OWNER_EMAIL, sendEmail, sendSms, SITE } from "./brevo";
import { whatsappOwner } from "./package-sender";
import { alertQuiet, founderAlertPhones, toGsm } from "./recruit-auto";

type Db = ReturnType<typeof crmDatabase>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

export const MOMENTS = { matin: "le matin", apresmidi: "l'après-midi", soir: "en soirée", indifferent: "n'importe quand" } as const;
export type Moment = keyof typeof MOMENTS;
export const isMoment = (m: unknown): m is Moment => typeof m === "string" && m in MOMENTS;
/** Heure de début de chaque créneau (Paris), pour la colonne « rappel » du CRM. */
const SLOT_HOUR: Record<Moment, number> = { matin: 9, apresmidi: 14, soir: 18, indifferent: 9 };
/** Pas de nouvelle alerte pour la même fiche avant 6 h (double clic, rechargement, abus). */
const REALERT_MS = 6 * 3600_000;

// ───────── lien signé ─────────
const key = () => process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "neodrive";
export const callbackToken = (leadId: number) => `${leadId}.${createHmac("sha256", key()).update(`rappel:${leadId}`).digest("base64url").slice(0, 12)}`;
export function readCallbackToken(t: unknown): number | null {
  const [id, sig] = String(t ?? "").split(".");
  const n = Number(id); if (!(n > 0) || !Number.isInteger(n) || !sig) return null;
  const want = Buffer.from(callbackToken(n).split(".")[1]); const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want) ? n : null;
}
/** Lien court (sans https://www., pour les SMS) vers la page « Je veux être rappelé » de cette fiche. */
export const callbackLink = (leadId: number) => `easydrive-auto.fr/etre-rappele?l=${callbackToken(leadId)}`;
export const callbackUrl = (leadId: number) => `https://www.${callbackLink(leadId)}`;

/** Texte proposé (NON branché) pour un SMS client portant le lien de rappel. */
export const proposedCustomerSms = (leadId: number) =>
  `NeoDrive : souvent en livraison, on vous rappelle quand vous voulez (matin, apres-midi ou soir). Un clic : ${callbackLink(leadId)}`;

// ───────── outils ─────────
export const last9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
/** 33612345678 → 06 12 34 56 78 (sinon le numéro tel quel). */
export const prettyPhone = (p: unknown) => {
  const n = normalizePhone(p);
  return /^33\d{9}$/.test(n) ? `0${n.slice(2)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : String(p ?? "");
};
const clean = (v: unknown, n = 200) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));
const hist = (l: Row): Row[] => (Array.isArray(l.history) ? l.history : []);
const SOURCE_LABEL: Record<string, string> = { leboncoin: "Leboncoin", whatsapp: "WhatsApp", pub_meta: "Pub Meta", reservation: "Réservation site", telephone: "Téléphone", site_prix_livre: "Page prix livré", site_rappel: "Page être rappelé", tiktok: "TikTok", sms: "SMS" };
export const sourceLabel = (s: unknown) => SOURCE_LABEL[String(s || "").toLowerCase()] || (s ? String(s) : "inconnue");

function parisParts(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24 };
}
function parisToIso(y: number, m: number, d: number, h: number) {
  const guess = new Date(Date.UTC(y, m - 1, d, h, 0));
  const off = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/Paris" })).getTime() - new Date(guess.toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return new Date(guess.getTime() - off).toISOString();
}
/** Prochain début de créneau (aujourd'hui s'il n'est pas passé, sinon demain ; le dimanche passe au lundi). */
export function nextSlotIso(m: Moment, now = new Date()) {
  const p = parisParts(now); const h = SLOT_HOUR[m];
  let day = new Date(Date.UTC(p.y, p.m - 1, p.d));
  const endHour = m === "matin" ? 12 : m === "apresmidi" ? 18 : m === "soir" ? 21 : 19;
  if (p.h >= endHour) day = new Date(day.getTime() + 86400_000);
  if (day.getUTCDay() === 0) day = new Date(day.getTime() + 86400_000);
  const sameDay = day.getUTCDate() === p.d && day.getUTCMonth() === p.m - 1;
  const iso = parisToIso(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h);
  return sameDay && new Date(iso).getTime() < now.getTime() ? new Date(now.getTime() + 15 * 60_000).toISOString() : iso;
}

// ───────── fiche prospect ─────────
export type ContactInput = { phone?: string; email?: string; nom?: string; ville?: string; code_postal?: string; modele?: string; source: string; note?: string };

/**
 * Retrouve la fiche par téléphone (9 derniers chiffres) ou par e-mail, sinon la crée.
 * Une fiche créée ici n'est jamais « Nouveau » (statut « Réfléchit ») et n'a pas de next_followup_at :
 * ni SMS de bienvenue ni relance automatique ne partent vers ce client.
 */
export async function upsertContact(db: Db, c: ContactInput): Promise<{ lead: Row; created: boolean } | { error: string }> {
  const phone = c.phone ? normalizePhone(c.phone) : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c.email || "").trim()) ? String(c.email).trim().toLowerCase().slice(0, 120) : "";
  if (!phone && !email) return { error: "Indiquez un numéro de téléphone ou un e-mail." };
  if (phone && !/^\d{9,15}$/.test(phone)) return { error: "Numéro de téléphone invalide." };
  const cols = "id,nom,telephone,email,ville,departement,annonce,source,statut,phase,notes,history,opted_out_at,last_contact_at,modele_interesse,rappel";
  let ex: Row | undefined;
  if (phone) {
    const { data } = await db.from("leads").select(cols).ilike("telephone", `%${last9(phone)}`).order("id", { ascending: false }).limit(5);
    ex = (data || []).find(l => last9(l.telephone) === last9(phone));
  }
  if (!ex && email) {
    const { data } = await db.from("leads").select(cols).ilike("email", email).order("id", { ascending: false }).limit(1);
    ex = data?.[0];
  }
  const now = new Date().toISOString();
  const day = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const nom = clean(c.nom, 80); const ville = clean(c.ville, 80); const cp = String(c.code_postal || "").replace(/\D/g, "").slice(0, 5);
  const dept = /^\d{5}$/.test(cp) ? (cp.startsWith("97") ? cp.slice(0, 3) : cp.slice(0, 2)) : null;
  const line = c.note ? `[${day}] ${clean(c.note, 400)}` : "";
  if (ex) {
    const patch: Row = { updated_at: now };
    if (nom && (!ex.nom || /^(appel|réservation|appel entrant|appel manqué)/i.test(String(ex.nom)))) patch.nom = nom;
    if (email && !ex.email) patch.email = email;
    if (phone && !ex.telephone) patch.telephone = phone;
    if (ville && !ex.ville) patch.ville = ville;
    if (dept && !ex.departement) patch.departement = dept;
    if (c.modele && !ex.modele_interesse) patch.modele_interesse = clean(c.modele, 60);
    if (line) patch.notes = [ex.notes, line].filter(Boolean).join("\n").slice(-4000);
    const { data, error } = await db.from("leads").update(patch).eq("id", ex.id).select(cols).single();
    if (error || !data) return { error: error?.message || "Mise à jour impossible" };
    return { lead: data, created: false };
  }
  const { data, error } = await db.from("leads").insert({
    nom: nom || "Contact site", telephone: phone || null, email: email || null, ville: ville || null, departement: dept,
    modele_interesse: c.modele ? clean(c.modele, 60) : null, source: c.source, statut: "Réfléchit", phase: "À contacter",
    followup_step: 0, notes: line || null, history: [{ type: "site_contact", at: now, source: c.source }], whatsapp_opt_in: false, lead_score: 60,
    updated_at: now,
  }).select(cols).single();
  if (error || !data) return { error: error?.message || "Création impossible" };
  return { lead: data, created: true };
}

// ───────── demande de rappel ─────────
export type CallbackEvent = { type: "callback_requested"; at: string; moment: Moment; question?: string; via: string; pending: boolean; alerted_at?: string | null; sms?: number; mailed?: boolean };

export const founderCallbackSms = (l: Row, ev: Pick<CallbackEvent, "moment" | "question">) => toGsm([
  `A RAPPELER : ${clean(l.nom, 40) || "Client"} ${prettyPhone(l.telephone) || "(pas de tel)"}`,
  l.ville ? `, ${clean(l.ville, 30)}` : "",
  `. Pref : ${MOMENTS[ev.moment]}`,
  `. Source : ${sourceLabel(l.source)}${l.annonce ? ` "${clean(l.annonce, 40)}"` : ""}`,
  ev.question ? `. Question : ${clean(ev.question, 90).replace(/[.?!\s]+$/, "")}` : "",
  ". easydrive-auto.fr/crm",
].join("")).slice(0, 320);

function founderCallbackHtml(l: Row, ev: CallbackEvent) {
  const tel = prettyPhone(l.telephone);
  const row = (k: string, v: unknown) => v ? `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : "";
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">
<p style="font-size:17px"><b>URGENT : ce client demande à être rappelé.</b></p>
<table>${row("Nom", l.nom || "Client")}${row("Téléphone", tel)}${row("Ville", [l.ville, l.departement].filter(Boolean).join(" · "))}${row("Moment préféré", MOMENTS[ev.moment])}${row("Question", ev.question)}${row("Source", sourceLabel(l.source))}${row("Annonce", l.annonce)}${row("Modèle", l.modele_interesse)}${row("Demande faite", new Date(ev.at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</table>
${l.telephone ? `<p><a href="tel:+${normalizePhone(l.telephone)}" style="display:inline-block;background:#f05a28;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Appeler ${esc(tel)}</a></p>` : ""}
<p><a href="${SITE}/crm">Ouvrir le CRM</a> · fiche n° ${l.id}</p></div>`;
}

/** Envoie l'alerte au fondateur (SMS aux 2 numéros + e-mail). Ne vérifie pas les heures calmes. */
async function sendFounderAlert(l: Row, ev: CallbackEvent) {
  let sms = 0, mailed = false;
  if (!brevoReady()) return { sms, mailed };
  const text = founderCallbackSms(l, ev);
  for (const p of founderAlertPhones()) { try { await sendSms(p, text, "transactional"); sms++; } catch (e) { console.error("[RAPPEL-CLIENT] SMS fondateur", (e as Error).message); } }
  try { await whatsappOwner(text, "Client à rappeler"); } catch (e) { console.error("[RAPPEL-CLIENT] WhatsApp fondateur", (e as Error).message); }
  try { await sendEmail(OWNER_EMAIL, "Mansour", `URGENT : client à rappeler – ${clean(l.nom, 60) || prettyPhone(l.telephone) || "Client"}`, founderCallbackHtml(l, ev), undefined, { priority: true, label: "alerte-rappel-client" }); mailed = true; }
  catch (e) { console.error("[RAPPEL-CLIENT] e-mail fondateur", (e as Error).message); }
  return { sms, mailed };
}

/**
 * Marque la fiche « rappel demandé » et prévient le fondateur (ou met l'alerte en attente pour 8 h).
 * Ne contacte jamais le client.
 */
export async function requestCallback(db: Db, leadId: number, opts: { moment: Moment; question?: string; via: string; hold?: boolean }, now = new Date()) {
  const { data: l } = await db.from("leads").select("id,nom,telephone,email,ville,departement,annonce,source,statut,phase,notes,history,opted_out_at,modele_interesse").eq("id", leadId).maybeSingle();
  if (!l) return { ok: false as const, error: "Fiche introuvable" };
  const at = now.toISOString();
  const recent = hist(l).some(h => h?.type === "callback_requested" && now.getTime() - new Date(String(h.at)).getTime() < REALERT_MS);
  const quiet = alertQuiet(now) || !!opts.hold;
  const question = clean(opts.question, 300);
  const ev: CallbackEvent = { type: "callback_requested", at, moment: opts.moment, ...(question ? { question } : {}), via: opts.via, pending: !recent && quiet, alerted_at: null };
  const rappel = nextSlotIso(opts.moment, now);
  const line = `[${now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}] Le client demande à être rappelé (${MOMENTS[opts.moment]})${question ? ` : « ${question} »` : ""} — via ${opts.via}.`;
  const patch = { statut: l.statut === "Client" ? "Client" : "Chaud", phase: "À rappeler", rappel, notes: [l.notes, line].filter(Boolean).join("\n").slice(-4000), history: [...hist(l), ev].slice(-60), updated_at: at };
  const { error } = await db.from("leads").update(patch).eq("id", l.id);
  if (error) return { ok: false as const, error: error.message };

  if (recent) return { ok: true as const, alert: "déjà signalé il y a moins de 6 h" };
  if (quiet) return { ok: true as const, alert: opts.hold ? "trop de demandes cette heure-ci : alerte envoyée à 8 h" : "heures calmes (22 h – 8 h) : alerte envoyée à 8 h" };
  const sent = await sendFounderAlert({ ...l, ...patch }, ev);
  await markAlerted(db, l.id, at, sent);
  return { ok: true as const, alert: `SMS : ${sent.sms}, e-mail : ${sent.mailed ? "oui" : "non"}` };
}

async function markAlerted(db: Db, leadId: number, evAt: string, sent: { sms: number; mailed: boolean }) {
  const { data: cur } = await db.from("leads").select("history").eq("id", leadId).single();
  const h = hist(cur || {}).map(x => x?.type === "callback_requested" && x.at === evAt ? { ...x, pending: !(sent.sms || sent.mailed), alerted_at: sent.sms || sent.mailed ? new Date().toISOString() : null, sms: sent.sms, mailed: sent.mailed } : x);
  await db.from("leads").update({ history: h }).eq("id", leadId);
}

/** Nombre de demandes de rappel arrivées dans l'heure (garde-fou contre les envois en rafale). */
export async function callbacksLastHour(db: Db, now = new Date()) {
  const { data } = await db.from("leads").select("history").contains("history", [{ type: "callback_requested" }]).gte("updated_at", new Date(now.getTime() - 3600_000).toISOString()).limit(200);
  return (data || []).reduce((n, l) => n + hist(l).filter(h => h?.type === "callback_requested" && now.getTime() - new Date(String(h.at)).getTime() < 3600_000).length, 0);
}

/** Tâche planifiée : envoie à 8 h les alertes mises en attente pendant la nuit. */
export async function flushPendingCallbacks(db: Db, now = new Date(), dry = false) {
  const { data } = await db.from("leads").select("id,nom,telephone,email,ville,departement,annonce,source,statut,history,modele_interesse").contains("history", [{ type: "callback_requested", pending: true }]).limit(50);
  const due = (data || []).flatMap(l => hist(l).filter(h => h?.type === "callback_requested" && h.pending && now.getTime() - new Date(String(h.at)).getTime() < 3 * 86400_000).map(ev => ({ l, ev: ev as CallbackEvent })));
  if (dry) return { pending: due.length, sms: due.map(d => founderCallbackSms(d.l, d.ev)) };
  if (alertQuiet(now)) return { pending: due.length, skipped: "heures calmes (22 h – 8 h à Paris)" };
  let alerted = 0;
  for (const { l, ev } of due.slice(0, 15)) { const s = await sendFounderAlert(l, ev); await markAlerted(db, l.id, ev.at, s); if (s.sms || s.mailed) alerted++; }
  return { pending: due.length, alerted };
}
