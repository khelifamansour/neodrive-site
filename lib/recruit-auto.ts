/**
 * Recrutement automatique (Alger) — tâche planifiée /api/candidatures/auto, toutes les 5 min.
 *
 * 1. CV importés (appli Android, ZIP, page web) → note IA (lib/recruit-import.ts).
 * 2. Note CV ≥ invite_min → invitation au formulaire + tests (SMS + e-mail ; WhatsApp seulement si activé).
 *    Note CV < invite_min → message de refus poli, une seule fois, 24 h après l'import.
 * 3. Formulaire non rempli → 1 relance à 24 h, 1 dernière à 72 h, puis plus rien.
 * 4. Formulaire rempli → analyse approfondie du CV (lib/recruit-deep.ts) → note NeoDrive → décision :
 *    « top » (≥ top_min) : statut « à appeler » + message proposant des créneaux d'appel ;
 *    « écarté » (< reject_below, copier-coller, prétention hors grille) : message de refus poli 24 h après, une seule fois.
 * 5. Un seul e-mail par jour au fondateur (résumé des nouveaux tops et des créneaux choisis), entre 18 h et 22 h (Alger).
 * 6. Alerte SMS immédiate au fondateur (2 numéros) pour chaque candidat intéressant (formulaire ≥ 75 ou décision « top »),
 *    une seule fois par candidat (job_applications.alerted_at), jamais de 22 h à 8 h (Paris) : envoyée à 8 h.
 *
 * Messages aux candidats : uniquement de 8 h à 20 h 30, heure d'Alger. Jamais l'ancien stock : seules les lignes
 * « auto = true » (nouvelles par défaut) sont traitées ; le bouton « Inviter les candidats en attente » de
 * /recrutement-admin en ajoute. Pause par candidat (auto_paused) et interrupteur général (recruit_auto_settings.enabled).
 * Tout est journalisé dans recruit_log (type « auto »).
 */
import { createHmac, timingSafeEqual } from "crypto";
import { crmDatabase } from "./crm-agent";
import { brevoReady, marketingEmailGate, OWNER_EMAIL, sendEmail, sendSms, SITE, type MarketingGate } from "./brevo";
import { POSTES, isPoste } from "./hiring";
import { noteNeoDrive, PASTE_EXCLUDE, salaryRule } from "./recruit-score";
import { relay, templateStatus } from "./package-sender";
import { rescoreCvs, runImportJobs } from "./recruit-import";
import { runDeep } from "./recruit-deep";

type Db = ReturnType<typeof crmDatabase>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const H = 3600_000;

export type AutoSettings = {
  enabled: boolean; whatsapp: boolean; invite_min: number; top_min: number; reject_below: number; max_per_run: number;
  contact_wa: string | null; hana_recruiter: boolean; last_digest_on: string | null; updated_at?: string;
  /** Rapport complet (classement de tous les candidats) à envoyer une fois les imports terminés. */
  report_pending?: boolean;
};
export const DEFAULT_SETTINGS: AutoSettings = { enabled: true, whatsapp: false, invite_min: 45, top_min: 65, reject_below: 45, max_per_run: 25, contact_wa: null, hana_recruiter: false, last_digest_on: null };

export async function readSettings(db: Db = crmDatabase()): Promise<AutoSettings> {
  const { data } = await db.from("recruit_auto_settings").select("*").eq("id", 1).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data || {}) } as AutoSettings;
}

export async function saveSettings(db: Db, patch: Partial<AutoSettings>) {
  const p: Row = {};
  for (const k of ["enabled", "whatsapp", "hana_recruiter"] as const) if (typeof patch[k] === "boolean") p[k] = patch[k];
  for (const k of ["invite_min", "top_min", "reject_below"] as const) if (patch[k] != null && Number.isFinite(Number(patch[k]))) p[k] = Math.max(0, Math.min(100, Math.round(Number(patch[k]))));
  if (patch.max_per_run != null && Number.isFinite(Number(patch.max_per_run))) p.max_per_run = Math.max(0, Math.min(60, Math.round(Number(patch.max_per_run))));
  if ("contact_wa" in patch) p.contact_wa = String(patch.contact_wa || "").replace(/\D/g, "").slice(0, 15) || null;
  p.updated_at = new Date().toISOString();
  await db.from("recruit_auto_settings").upsert({ id: 1, ...p });
  return readSettings(db);
}

// ───────── outils ─────────
export const t9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
/** Numéro de portable au format international (Algérie 213 5/6/7…, ou portable français 33 6/7…), sinon null. */
export function mobileIntl(raw: unknown): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (/^213[567]\d{8}$/.test(d)) return d;
  if (/^2130[567]\d{8}$/.test(d)) return "213" + d.slice(4);
  if (/^0[567]\d{8}$/.test(d)) return "213" + d.slice(1);
  if (/^[567]\d{8}$/.test(d)) return "213" + d;
  if (/^33[67]\d{8}$/.test(d)) return d;
  return null;
}
const validEmail = (e: unknown) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e ?? "").trim());
/** Heure d'Alger (UTC+1 toute l'année). */
export const algiersHour = (now = new Date()) => (now.getUTCHours() + 1) % 24;
export const algiersDay = (now = new Date()) => new Date(now.getTime() + H).toISOString().slice(0, 10);
/** Messages aux candidats : de 8 h à 20 h 30, heure d'Alger. */
export const quietHours = (now = new Date()) => { const m = algiersHour(now) * 60 + now.getUTCMinutes(); return m < 8 * 60 || m >= 20 * 60 + 30; };
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** SMS en alphabet GSM (1 SMS = 160 caractères) : on garde é è à ù, on remplace le reste. */
export const toGsm = (s: string) => s.replace(/[êë]/g, "e").replace(/[âä]/g, "a").replace(/[îï]/g, "i").replace(/[ôö]/g, "o").replace(/[ûü]/g, "u").replace(/ç/g, "c").replace(/[Ê]/g, "E").replace(/[«»“”]/g, "\"").replace(/[’‘]/g, "'").replace(/œ/g, "oe").replace(/…/g, "...").replace(/[  ]/g, " ").replace(/[–—]/g, "-");
const firstName = (n: unknown) => { const w = String(n ?? "").trim().split(/\s+/)[0] || ""; return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""; };
const hello = (n: unknown) => { const f = firstName(n); return f && f.length > 1 && !/^(cv|curriculum)$/i.test(f) ? `Bonjour ${f}` : "Bonjour"; };
const short = (p: unknown) => isPoste(p) ? POSTES[p].short : "NeoDrive";
const formLink = (p: unknown) => `easydrive-auto.fr/candidature?poste=${isPoste(p) ? p : "closer"}`;

/** Lien court et signé vers la page de choix des créneaux (/candidature/rdv?t=…). */
const rdvKey = () => process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "neodrive";
export const rdvToken = (appId: number) => `${appId}.${createHmac("sha256", rdvKey()).update(`rdv:${appId}`).digest("base64url").slice(0, 12)}`;
export function readRdvToken(t: unknown): number | null {
  const [id, sig] = String(t ?? "").split(".");
  const n = Number(id); if (!(n > 0) || !sig) return null;
  const want = Buffer.from(rdvToken(n).split(".")[1]); const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want) ? n : null;
}
const rdvLink = (appId: number) => `easydrive-auto.fr/candidature/rdv?t=${rdvToken(appId)}`;

const btn = (href: string, label: string) => `<p><a href="${href}" style="display:inline-block;background:#f05a28;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${label}</a></p>`;
const wrap = (body: string) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">${body}<p>Cordialement,<br>L'équipe NeoDrive</p></div>`;

// ───────── textes des messages (affichés tels quels dans /recrutement-admin) ─────────
type Msg = { sms: string; subject: string; html: string };
export const MESSAGES = {
  invite: (c: Row): Msg => ({
    sms: `${hello(c.full_name)}, merci pour votre candidature chez NeoDrive (${short(c.poste)}, freelance à distance depuis l'Algérie). Étape suivante : notre formulaire en ligne avec quelques tests (30 à 40 min, seul(e) et sans IA) : ${formLink(c.poste)} L'équipe NeoDrive`,
    subject: `NeoDrive – votre candidature (${short(c.poste)}) : l'étape suivante`,
    html: wrap(`<p>${esc(hello(c.full_name))},</p><p>Merci pour votre candidature chez NeoDrive, marque française de voitures sans permis électriques. Votre profil nous intéresse pour la mission <b>${esc(isPoste(c.poste) ? POSTES[c.poste].title : "")}</b> (prestataire freelance, à distance depuis chez vous en Algérie, aux horaires français).</p><p>Étape suivante : notre formulaire en ligne avec quelques tests (français, logique, énigmes, rédaction et mises en situation). Comptez 30 à 40 minutes, en une seule fois, <b>seul(e) et sans outil d'intelligence artificielle</b>.</p>${btn(`https://www.${formLink(c.poste)}`, "Remplir le formulaire")}<p>Nous revenons vers vous rapidement après votre envoi.</p>`),
  }),
  reminder1: (c: Row): Msg => ({
    sms: `${hello(c.full_name)}, petit rappel de NeoDrive : votre formulaire de candidature (${short(c.poste)}) vous attend. 30 à 40 min, en une seule fois : ${formLink(c.poste)} L'équipe NeoDrive`,
    subject: `NeoDrive – rappel : votre formulaire de candidature (${short(c.poste)})`,
    html: wrap(`<p>${esc(hello(c.full_name))},</p><p>Petit rappel : votre formulaire de candidature pour la mission <b>${esc(short(c.poste))}</b> vous attend. Comptez 30 à 40 minutes, en une seule fois.</p>${btn(`https://www.${formLink(c.poste)}`, "Remplir le formulaire")}`),
  }),
  reminder2: (c: Row): Msg => ({
    sms: `${hello(c.full_name)}, dernier rappel de NeoDrive : si la mission ${short(c.poste)} vous intéresse toujours, le formulaire est ici : ${formLink(c.poste)} Ensuite, nous ne vous relancerons plus. L'équipe NeoDrive`,
    subject: `NeoDrive – dernier rappel pour votre candidature (${short(c.poste)})`,
    html: wrap(`<p>${esc(hello(c.full_name))},</p><p>Dernier rappel : si la mission <b>${esc(short(c.poste))}</b> vous intéresse toujours, le formulaire reste ouvert. Ensuite, nous ne vous relancerons plus.</p>${btn(`https://www.${formLink(c.poste)}`, "Remplir le formulaire")}`),
  }),
  top: (c: Row, contactWa?: string | null): Msg => ({
    sms: `${hello(c.full_name)}, merci pour votre candidature NeoDrive : vos résultats sont très bons et nous aimerions échanger 15 min avec vous. Choisissez vos créneaux ici : ${rdvLink(c.id)}${contactWa ? ` ou envoyez un vocal WhatsApp d'1 min pour vous présenter : wa.me/${contactWa}` : ""} L'équipe NeoDrive`,
    subject: `NeoDrive – votre candidature (${short(c.poste)}) : échangeons 15 minutes`,
    html: wrap(`<p>${esc(hello(c.full_name))},</p><p>Merci d'avoir rempli notre formulaire. Vos résultats sont très bons et nous aimerions échanger 15 minutes avec vous par téléphone.</p><p>Choisissez 2 ou 3 créneaux qui vous conviennent (heure française) :</p>${btn(`https://www.${rdvLink(c.id)}`, "Choisir mes créneaux")}${contactWa ? `<p>Vous pouvez aussi nous envoyer dès maintenant un message vocal WhatsApp d'une minute pour vous présenter : <a href="https://wa.me/${contactWa}">wa.me/${contactWa}</a></p>` : ""}`),
  }),
  reject: (c: Row): Msg => ({
    sms: `${hello(c.full_name)}, merci pour votre candidature chez NeoDrive et pour le temps que vous y avez consacré. Après étude attentive, nous ne pouvons pas y donner suite pour le moment. Nous vous souhaitons pleine réussite. L'équipe NeoDrive`,
    subject: "NeoDrive – votre candidature",
    html: wrap(`<p>${esc(hello(c.full_name))},</p><p>Merci pour votre candidature chez NeoDrive et pour le temps que vous y avez consacré.</p><p>Après étude attentive, nous ne pouvons pas y donner suite pour le moment. Nous gardons votre profil en mémoire et vous souhaitons pleine réussite dans vos projets.</p>`),
  }),
};
export type MsgKind = keyof typeof MESSAGES;
const KIND_LABEL: Record<MsgKind, string> = { invite: "Invitation au formulaire", reminder1: "Relance 1 (24 h)", reminder2: "Relance 2 (72 h, dernière)", top: "Proposition d'appel (top candidat)", reject: "Message de refus" };

// ───────── WhatsApp (désactivé par défaut) ─────────
export const RECRUIT_WA_TEMPLATE = "neodrive_recrutement_test";
const WA_BODY = "Bonjour {{1}}, merci pour votre candidature chez NeoDrive ({{2}}, freelance à distance depuis l'Algérie). Étape suivante : notre formulaire en ligne avec quelques tests (30 à 40 min, seul(e) et sans IA) : {{3}}\n\nL'équipe NeoDrive";
export const recruitTemplateStatus = (create = false) => templateStatus(RECRUIT_WA_TEMPLATE, create, [{ type: "BODY", text: WA_BODY, example: { body_text: [["Amine", "Commercial closer", "https://www.easydrive-auto.fr/candidature?poste=closer"]] } }], "UTILITY");
let waOk: boolean | null = null;
async function sendInviteWhatsApp(c: Row, phone: string): Promise<boolean> {
  if (process.env.WHATSAPP_SENDING !== "on") return false;
  if (waOk === null) waOk = await recruitTemplateStatus(false).then(t => t.status === "APPROVED").catch(() => false);
  if (!waOk) return false;
  const r = await relay("send-template", { to: phone, name: RECRUIT_WA_TEMPLATE, language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "fr", params: [firstName(c.full_name) || "et bienvenue", short(c.poste), `https://www.${formLink(c.poste)}`] }).catch(() => null);
  if (!r?.ok) { waOk = false; return false; }
  return true;
}

// ───────── alertes SMS au fondateur ─────────
/** Numéros du fondateur alertés pour chaque candidat intéressant (jamais le 06 76 19 22 34). */
export const founderAlertPhones = () => [...new Set(["0689781710"].map(p => p.trim()))].filter(p => p && t9(p) !== "676192234");
/** Seuls les candidats apparus après la mise en service sont alertés automatiquement (l'ancien stock n'est jamais renvoyé). */
const ALERT_SINCE = "2026-12-05T20:00:00Z";
export const parisHour = (now = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(now)) % 24;
/** Pas d'alerte de 22 h à 8 h (Paris) : les candidats trouvés la nuit sont alertés à 8 h par la tâche planifiée. */
export const alertQuiet = (now = new Date()) => { const h = parisHour(now); return h >= 22 || h < 8; };
/** Candidat intéressant : formulaire noté ≥ 75 (sauf verdict « à écarter ») ou décision automatique « top ». */
export const alertWorthy = (a: Row) => ((a.final_score ?? 0) >= 75 && a.ai_verdict !== "à écarter") || a.auto_decision === "top";
const alertScore = (a: Row) => a.auto_decision === "top" && a.auto_note != null ? Math.max(a.auto_note, a.final_score ?? 0) : a.final_score ?? a.auto_note ?? "?";
export const founderAlertText = (a: Row) => toGsm(`TOP candidat ${short(a.poste)} : ${String(a.full_name || "?").trim().slice(0, 40)}, ${alertScore(a)}/100. Tel : ${a.phone || "?"}. easydrive-auto.fr/recrutement-admin`);

/**
 * Alerte SMS (transactionnel) aux numéros du fondateur, une seule fois par candidat : alerted_at est posé AVANT l'envoi
 * (verrou atomique, aucun doublon entre le formulaire et la tâche planifiée), puis remis à zéro si aucun SMS n'est parti.
 */
export async function alertFounder(db: Db, a: Row, now = new Date()): Promise<{ sent: number; reason?: string }> {
  if (a.alerted_at || !alertWorthy(a)) return { sent: 0, reason: "pas concerné" };
  if (alertQuiet(now)) return { sent: 0, reason: "heures calmes (22 h – 8 h à Paris) : alerte à 8 h" };
  if (!brevoReady()) return { sent: 0, reason: "Brevo non connecté" };
  const { data: claim } = await db.from("job_applications").update({ alerted_at: new Date().toISOString() }).eq("id", a.id).is("alerted_at", null).select("id");
  if (!claim?.length) return { sent: 0, reason: "déjà alerté" };
  const text = founderAlertText(a); let sent = 0;
  for (const p of founderAlertPhones()) { try { await sendSms(p, text, "transactional"); sent++; } catch (e) { console.error("[RECRUT] alerte SMS fondateur", (e as Error).message); } }
  try { const { whatsappOwner } = await import("./package-sender"); await whatsappOwner(text, "Candidat"); } catch (e) { console.error("[RECRUT] alerte WhatsApp fondateur", (e as Error).message); }
  // E-mail « URGENT » en plus des SMS (pas d'alerte WhatsApp possible tant que Meta n'a pas validé).
  let mailed = false;
  try {
    const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch] as string));
    const score = a.final_score ?? a.auto_note ?? "?";
    await sendEmail(OWNER_EMAIL, "Mansour", `URGENT : candidat à appeler - ${String(a.full_name || "").slice(0, 60)} (${score}/100)`,
      `<p><b>URGENT : un bon candidat vient d'arriver, à appeler vite.</b></p><p>${esc(text)}</p><p><a href="https://www.easydrive-auto.fr/recrutement-admin">Ouvrir la fiche dans Recrutement admin</a></p>`, undefined, { priority: true, label: "alerte-candidat-urgent" });
    mailed = true; sent++;
  } catch (e) { console.error("[RECRUT] alerte e-mail fondateur", (e as Error).message); }
  if (!sent) await db.from("job_applications").update({ alerted_at: null }).eq("id", a.id);
  else await logAuto(db, a, `Alerte envoyée au fondateur (SMS : ${sent - (mailed ? 1 : 0)} numéro(s)${mailed ? " + e-mail URGENT" : ""}) : « ${text} »`);
  return { sent };
}

/** Tâche planifiée : alerte les candidats intéressants pas encore alertés (trouvés la nuit, ou décision « top » automatique). */
export async function founderAlerts(db: Db, now = new Date(), dry = false) {
  const { data } = await db.from("job_applications").select("id,created_at,poste,full_name,phone,final_score,ai_verdict,auto_decision,auto_note,auto_decided_at,alerted_at").is("alerted_at", null).or("final_score.gte.75,auto_decision.eq.top").order("id").limit(200);
  const since = new Date(ALERT_SINCE).getTime(); const after = (t: unknown) => !!t && new Date(String(t)).getTime() >= since;
  const due = ((data || []) as Row[]).filter(a => ((a.final_score ?? 0) >= 75 && a.ai_verdict !== "à écarter" && after(a.created_at)) || (a.auto_decision === "top" && after(a.auto_decided_at)));
  if (!due.length) return { pending: 0 };
  if (dry) return { pending: due.length, dry: true, sms: due.map(founderAlertText) };
  if (alertQuiet(now)) return { pending: due.length, reason: "heures calmes (22 h – 8 h à Paris) : alerte à 8 h" };
  let sent = 0;
  for (const a of due.slice(0, 10)) if ((await alertFounder(db, a, now)).sent) sent++;
  return { pending: due.length, alerted: sent };
}

// ───────── envoi ─────────
type Ctx = { db: Db; dry: boolean; gate: MarketingGate; s: AutoSettings; actions: Row[] };

async function logAuto(db: Db, c: Row, note: string) {
  await db.from("recruit_log").insert({ poste: String(c.poste || "").slice(0, 20), phone9: t9(c.phone), full_name: String(c.full_name || "").slice(0, 120), kind: "auto", note: note.slice(0, 1000) });
}

/** Envoie un message à un candidat : SMS (ou WhatsApp pour l'invitation si activé) + e-mail selon `email`. Renvoie les canaux utilisés. */
async function deliver(ctx: Ctx, c: Row, kind: MsgKind, email: "always" | "nophone"): Promise<string[]> {
  const m = kind === "top" ? MESSAGES.top(c, ctx.s.contact_wa) : MESSAGES[kind](c);
  const phone = mobileIntl(c.phone); const mail = validEmail(c.email) ? String(c.email).trim() : null;
  const plan: string[] = [];
  if (phone) plan.push(kind === "invite" && ctx.s.whatsapp ? "whatsapp/sms" : "sms");
  if (mail && (email === "always" || !phone)) plan.push("email");
  if (ctx.dry) { ctx.actions.push({ kind, label: KIND_LABEL[kind], name: c.full_name, poste: c.poste, phone, email: mail, via: plan, sms: phone ? toGsm(m.sms) : null }); return plan.length ? plan : []; }
  const via: string[] = []; const errors: string[] = [];
  if (phone) {
    let done = false;
    if (kind === "invite" && ctx.s.whatsapp) { done = await sendInviteWhatsApp(c, phone).catch(() => false); if (done) via.push("WhatsApp"); }
    if (!done) { try { await sendSms("+" + phone, toGsm(m.sms)); via.push("SMS"); } catch (e) { errors.push("SMS : " + (e as Error).message); } }
  }
  if (mail && (email === "always" || !phone || !via.length)) {
    if (await ctx.gate.take()) { try { await sendEmail(mail, String(c.full_name || ""), m.subject, m.html); via.push("e-mail"); } catch (e) { ctx.gate.giveBack(); errors.push("e-mail : " + (e as Error).message); } }
    else errors.push("e-mail reporté (quota Brevo)");
  }
  const text = phone ? toGsm(m.sms) : m.subject;
  await logAuto(ctx.db, c, via.length ? `${KIND_LABEL[kind]} envoyé(e) par ${via.join(" + ")} : « ${text} »${errors.length ? ` (${errors.join(" ; ")})` : ""}` : `${KIND_LABEL[kind]} : échec (${errors.join(" ; ") || "ni portable ni e-mail valides"})`);
  ctx.actions.push({ kind, name: c.full_name, via, errors });
  return via;
}

// ───────── tâche principale ─────────
export type RunOptions = { dry?: boolean; now?: Date; work?: boolean; budgetMs?: number; db?: Db };

export async function runAuto(opts: RunOptions = {}) {
  const t0 = Date.now(); const now = opts.now || new Date(); const dry = !!opts.dry; const db = opts.db || crmDatabase();
  const out: Row = { dry, at: now.toISOString(), algiers_hour: algiersHour(now) };
  const s = await readSettings(db);
  out.enabled = s.enabled;
  // Verrou global (5 min) : deux passages ne tournent jamais en même temps (aucun message en double).
  if (!dry) {
    const { data: lock } = await db.from("recruit_auto_settings").update({ run_lock_until: new Date(Date.now() + 290_000).toISOString() }).eq("id", 1).or(`run_lock_until.is.null,run_lock_until.lt.${new Date().toISOString()}`).select("id");
    if (!lock?.length) return { ...out, skipped: "passage précédent encore en cours" };
  }
  try { return await runLocked(opts, db, s, out, t0, now, dry); }
  finally { if (!dry) await db.from("recruit_auto_settings").update({ run_lock_until: null }).eq("id", 1); }
}

async function runLocked(opts: RunOptions, db: Db, s: AutoSettings, out: Row, t0: number, now: Date, dry: boolean) {

  // A. Travail de fond (même si l'automatisation est coupée : import et notes des CV envoyés depuis l'appli).
  if (!dry && opts.work !== false) {
    const budget = opts.budgetMs ?? 150_000;
    out.imports = await runImportJobs(Math.max(30_000, budget - 40_000)).catch(e => ({ error: (e as Error).message }));
    const scored: Row[] = [];
    for (let i = 0; i < 6 && Date.now() - t0 < budget; i++) { const r = await rescoreCvs(8).catch(() => null); if (!r) break; scored.push(...r.results); if (!r.remaining || !r.results.length) break; }
    out.rescored = scored.length;
  }
  if (!dry && s.report_pending) out.report = await fullReport(db).catch(e => ({ error: (e as Error).message }));
  // Alertes SMS au fondateur (même si l'automatisation est coupée : candidats intéressants restés en attente, ex. la nuit).
  if (!s.enabled) return { ...out, alerts: await founderAlerts(db, now, dry).catch(e => ({ error: (e as Error).message })), skipped: "automatisation coupée (interrupteur général)" };

  const [{ data: invsRaw }, { data: appsRaw }] = await Promise.all([
    db.from("job_invitations").select("*").order("id").limit(5000),
    db.from("job_applications").select("id,created_at,poste,full_name,email,phone,status,ai_score,ai_verdict,final_score,paste_count,salary_expectation,test_french,test_logic,test_writing,bac_average,answers,auto,auto_paused,auto_decision,auto_note,auto_decided_at,auto_top_at,auto_rejected_at,auto_digest_at,auto_slots").order("id").limit(5000),
  ]);
  const invs = (invsRaw || []) as Row[]; const apps = (appsRaw || []) as Row[];
  const applied = new Set(apps.map(a => t9(a.phone)).filter(Boolean));
  const pausedTails = new Set([...invs, ...apps].filter(r => r.auto_paused).map(r => t9(r.phone)).filter(Boolean));

  // B. Analyse approfondie des formulaires remplis (nouveaux seulement).
  const autoApps = apps.filter(a => a.auto && !a.auto_paused && !a.auto_decision);
  if (!dry && opts.work !== false && autoApps.length && Date.now() - t0 < 200_000) out.deep = await runDeep(autoApps.map(a => a.id)).catch(e => ({ error: (e as Error).message }));
  const deepRows = autoApps.length ? ((await db.from("cv_deep").select("poste,phone9,data").in("phone9", autoApps.map(a => t9(a.phone)))).data || []) as Row[] : [];

  // C. Décisions (sans message ; à toute heure).
  const decisions: Row[] = [];
  for (const a of autoApps) {
    const deep = deepRows.find(d => d.poste === a.poste && d.phone9 === t9(a.phone))?.data || null;
    if (!deep && now.getTime() - new Date(a.created_at).getTime() < 3 * H) continue; // on attend l'analyse du CV (3 h max)
    const n = noteNeoDrive(a, null, deep && !deep.missing ? deep : null);
    const sal = salaryRule(n.note, a.salary_expectation);
    const why: string[] = [];
    if (String(a.status || "").startsWith("écarté")) why.push(`statut « ${a.status} »`);
    if (n.pastes >= PASTE_EXCLUDE) why.push(`${n.pastes} copier-coller`);
    if (!sal.keep) why.push("prétention hors grille");
    if (n.note < s.reject_below) why.push(`note ${n.note} < ${s.reject_below}`);
    const decision = why.length ? "écarté" : n.note >= s.top_min && a.ai_verdict !== "à écarter" ? "top" : "à revoir";
    const status = decision === "top" && ["nouveau", "à appeler"].includes(a.status || "nouveau") ? "à appeler" : decision === "écarté" && ["nouveau", "à appeler"].includes(a.status || "nouveau") ? "écarté (auto)" : a.status;
    decisions.push({ id: a.id, name: a.full_name, decision, note: n.note, why: why.join(", ") });
    const prev = a.status;
    Object.assign(a, { auto_decision: decision, auto_note: n.note, auto_decided_at: now.toISOString(), status });
    if (!dry) {
      await db.from("job_applications").update({ auto_decision: decision, auto_note: n.note, auto_decided_at: now.toISOString(), status }).eq("id", a.id);
      await logAuto(db, a, `Décision automatique : ${decision === "top" ? "TOP candidat" : decision === "écarté" ? "écarté" : "à revoir par le fondateur"} — note NeoDrive ${n.note}/100${why.length ? ` (${why.join(", ")})` : ""}${status !== prev ? `, statut « ${status} »` : ""}`);
    }
  }
  out.decisions = decisions;
  out.alerts = await founderAlerts(db, now, dry).catch(e => ({ error: (e as Error).message }));

  // D. Messages aux candidats (8 h – 20 h 30, heure d'Alger ; plafond par passage).
  const ctx: Ctx = { db, dry, gate: marketingEmailGate("recrutement-auto"), s, actions: [] };
  if (quietHours(now)) out.messages = "heures calmes (8 h – 20 h 30 à Alger) : aucun message";
  else if (!dry && !brevoReady()) out.messages = "Brevo non connecté";
  else {
    let budget = s.max_per_run;
    const ok = (r: Row) => r.auto && !r.auto_paused && !pausedTails.has(t9(r.phone)) && (mobileIntl(r.phone) || validEmail(r.email));
    const stamp = async (table: string, id: number, patch: Row) => { if (!dry) await db.from(table).update(patch).eq("id", id); };
    const nowIso = now.toISOString();
    const old = (t: unknown, h: number) => !!t && now.getTime() - new Date(String(t)).getTime() >= h * H;
    const done = new Set<string>(); // une seule action par numéro et par passage

    // 1. Tops : proposition d'appel.
    for (const a of apps) {
      if (budget <= 0) break;
      if (!ok(a) || a.auto_decision !== "top" || a.auto_top_at || /^(écarté|recruté)/.test(a.status || "") || done.has(t9(a.phone))) continue;
      const via = await deliver(ctx, a, "top", "always"); budget--; done.add(t9(a.phone));
      if (via.length) await stamp("job_applications", a.id, { auto_top_at: nowIso });
    }
    // 2. Invitations au formulaire.
    const invited = new Set(invs.filter(i => i.auto_invited_at || i.sms_sent_at || i.email_sent_at).map(i => t9(i.phone)).filter(Boolean));
    for (const i of invs) {
      if (budget <= 0) break;
      const k = t9(i.phone);
      if (!ok(i) || i.cv_score == null || i.cv_score < s.invite_min || i.auto_invited_at || i.sms_sent_at || i.email_sent_at || i.auto_rejected_at || (k && (applied.has(k) || invited.has(k) || done.has(k)))) continue;
      const via = await deliver(ctx, i, "invite", "always"); budget--; if (k) { done.add(k); invited.add(k); }
      if (via.length) await stamp("job_invitations", i.id, { auto_invited_at: nowIso, auto_last_at: nowIso, ...(via.includes("SMS") ? { sms_sent_at: nowIso } : {}), ...(via.includes("e-mail") ? { email_sent_at: nowIso } : {}), ...(via.includes("WhatsApp") ? { whatsapp_at: nowIso } : {}) });
    }
    // 3. Relances (24 h puis 72 h après l'invitation, jamais plus de 2).
    for (const i of invs) {
      if (budget <= 0) break;
      const k = t9(i.phone); const base = i.auto_invited_at || i.sms_sent_at || i.email_sent_at;
      if (!ok(i) || !base || (i.auto_reminders || 0) >= 2 || (k && (applied.has(k) || done.has(k)))) continue;
      const step = (i.auto_reminders || 0) === 0 && old(base, 24) ? "reminder1" : (i.auto_reminders || 0) === 1 && old(base, 72) ? "reminder2" : null;
      if (!step) continue;
      // Une relance n'est faite que si l'invitation est partie automatiquement, ou depuis le bouton « Inviter les candidats en attente ».
      if (!i.auto_invited_at) continue;
      await deliver(ctx, i, step, "nophone"); budget--; if (k) done.add(k);
      // Compté même en cas d'échec : jamais plus de 2 tentatives.
      await stamp("job_invitations", i.id, { auto_reminders: (i.auto_reminders || 0) + 1, auto_last_at: nowIso });
    }
    // 4. Refus après formulaire (24 h après la décision, une seule fois, si le statut est toujours « écarté »).
    for (const a of apps) {
      if (budget <= 0) break;
      if (!ok(a) || a.auto_decision !== "écarté" || a.auto_rejected_at || !String(a.status || "").startsWith("écarté") || !old(a.auto_decided_at, 24) || done.has(t9(a.phone))) continue;
      await deliver(ctx, a, "reject", "nophone"); budget--; done.add(t9(a.phone));
      await stamp("job_applications", a.id, { auto_rejected_at: nowIso });
    }
    // 5. Refus sur CV (note < invite_min), 24 h après l'import, une seule fois.
    for (const i of invs) {
      if (budget <= 0) break;
      const k = t9(i.phone);
      if (!ok(i) || i.cv_score == null || i.cv_score < 0 || i.cv_score >= s.invite_min || i.auto_rejected_at || i.auto_invited_at || i.sms_sent_at || i.email_sent_at || !old(i.created_at, 24) || (k && (applied.has(k) || done.has(k) || invited.has(k)))) continue;
      await deliver(ctx, i, "reject", "nophone"); budget--; if (k) done.add(k);
      await stamp("job_invitations", i.id, { auto_rejected_at: nowIso, auto_last_at: nowIso });
    }
    out.messages = ctx.actions;
    if (!dry) out.email_quota = await ctx.gate.finish();
  }

  // E. Résumé quotidien au fondateur (un e-mail par jour maximum, 18 h – 22 h à Alger).
  out.digest = await digest(db, s, apps, now, dry).catch(e => ({ error: (e as Error).message }));
  return out;
}

/** Un seul e-mail par jour au fondateur : nouveaux tops (note, résumé, téléphone, WhatsApp) et créneaux choisis. */
export async function digest(db: Db, s: AutoSettings, apps: Row[], now = new Date(), dry = false, force = false) {
  const today = algiersDay(now); const h = algiersHour(now);
  if (!force && (s.last_digest_on === today || h < 18 || h >= 22)) return { sent: false, reason: s.last_digest_on === today ? "déjà envoyé aujourd'hui" : "hors créneau (18 h – 22 h à Alger)" };
  const tops = apps.filter(a => a.auto && a.auto_decision === "top" && !a.auto_digest_at);
  const slots = apps.filter(a => a.auto_slots?.at && !a.auto_slots?.digested);
  const since = new Date(now.getTime() - 24 * H).toISOString();
  const { data: logs } = await db.from("recruit_log").select("note").eq("kind", "auto").gte("created_at", since).limit(2000);
  const count = (re: RegExp) => (logs || []).filter(l => re.test(String(l.note || ""))).length;
  const stats = { invitations: count(/^Invitation au formulaire envoy/), relances: count(/^Relance \d/), refus: count(/^Message de refus envoy/), tops: tops.length, creneaux: slots.length };
  if (!tops.length && !slots.length) return { sent: false, reason: "rien de nouveau", stats };
  if (dry) return { sent: false, dry: true, tops: tops.map(a => a.full_name), slots: slots.map(a => a.full_name), stats };
  if (!brevoReady()) return { sent: false, reason: "Brevo non connecté" };
  const ids = [...tops, ...slots].map(a => a.id);
  const { data: full } = await db.from("job_applications").select("id,ai_summary,city").in("id", ids);
  const info = new Map((full || []).map(r => [r.id, r]));
  const wa = (p: unknown) => { const m = mobileIntl(p); return m ? `<a href="https://wa.me/${m}">WhatsApp</a> · <a href="tel:+${m}">+${m}</a>` : esc(p); };
  const card = (a: Row, extra = "") => `<tr><td style="padding:10px;border-bottom:1px solid #eee"><b>${esc(a.full_name)}</b> — ${esc(short(a.poste))}${info.get(a.id)?.city ? `, ${esc(info.get(a.id)!.city)}` : ""}<br><span style="font-size:20px;font-weight:bold;color:#15803d">${a.auto_note ?? "?"}/100</span> <span style="color:#666">note NeoDrive</span><br>${esc(String(info.get(a.id)?.ai_summary || "").slice(0, 300))}${extra}<br>${wa(a.phone)}</td></tr>`;
  const slotTxt = (a: Row) => `<br><b>Créneaux choisis :</b> ${esc((a.auto_slots?.slots || []).join(" · "))}${a.auto_slots?.note ? `<br><i>« ${esc(a.auto_slots.note)} »</i>` : ""}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#111;font-size:14px;line-height:1.5"><h2 style="margin:0 0 4px">Recrutement : ${tops.length} nouveau${tops.length > 1 ? "x" : ""} top candidat${tops.length > 1 ? "s" : ""}</h2><p style="color:#666;margin:0 0 12px">Dernières 24 h : ${stats.invitations} invitation(s), ${stats.relances} relance(s), ${stats.refus} refus envoyés automatiquement.</p>${tops.length ? `<table style="width:100%;border-collapse:collapse">${tops.map(a => card(a, a.auto_slots?.slots?.length ? slotTxt(a) : "")).join("")}</table>` : ""}${slots.filter(a => !tops.includes(a)).length ? `<h3>Créneaux d'appel choisis</h3><table style="width:100%;border-collapse:collapse">${slots.filter(a => !tops.includes(a)).map(a => card(a, slotTxt(a))).join("")}</table>` : ""}<p style="margin:18px 0"><a href="${SITE}/recrutement-admin" style="background:#f05a28;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Ouvrir le recrutement</a></p><p style="color:#888;font-size:12px">Un seul e-mail par jour. Réglages et pause de l'automatisation : ${SITE}/recrutement-admin</p></div>`;
  await sendEmail(OWNER_EMAIL, "Mansour", `🧑‍💼 Recrutement : ${tops.length} top candidat${tops.length > 1 ? "s" : ""}${slots.length ? `, ${slots.length} créneau(x) choisi(s)` : ""}`, html);
  const at = now.toISOString();
  await db.from("recruit_auto_settings").update({ last_digest_on: today }).eq("id", 1);
  if (tops.length) await db.from("job_applications").update({ auto_digest_at: at }).in("id", tops.map(a => a.id));
  for (const a of slots) await db.from("job_applications").update({ auto_slots: { ...a.auto_slots, digested: true } }).eq("id", a.id);
  return { sent: true, stats };
}

/** Ancien stock : invitations jamais envoyées, note CV suffisante, pas de formulaire, joignables. Le bouton du fondateur les passe en automatique. */
export async function backlog(db: Db, s: AutoSettings) {
  const [{ data: invs }, { data: apps }] = await Promise.all([
    db.from("job_invitations").select("id,poste,full_name,phone,email,cv_score,auto,sms_sent_at,email_sent_at,whatsapp_at,auto_paused").eq("auto", false).gte("cv_score", s.invite_min).order("cv_score", { ascending: false }).limit(2000),
    db.from("job_applications").select("phone"),
  ]);
  const applied = new Set((apps || []).map(a => t9(a.phone)));
  const seen = new Set<string>();
  return (invs || []).filter(i => {
    const k = t9(i.phone);
    if (i.sms_sent_at || i.email_sent_at || i.whatsapp_at || i.auto_paused || (k && applied.has(k)) || !(mobileIntl(i.phone) || validEmail(i.email))) return false;
    if (k) { if (seen.has(k)) return false; seen.add(k); }
    return true;
  });
}

/**
 * Rapport complet, envoyé UNE fois au fondateur quand tous les ZIP sont importés et tous les CV notés :
 * classement de tous les candidats (note, poste, résumé, téléphone + WhatsApp, statut).
 */
export async function fullReport(db: Db, force = false) {
  const [{ count: jobs }, { count: unscored }] = await Promise.all([
    db.from("recruit_import_jobs").select("id", { count: "exact", head: true }).in("status", ["en attente", "en cours"]),
    db.from("job_invitations").select("id", { count: "exact", head: true }).is("cv_score", null).not("cv_path", "is", null),
  ]);
  if (!force && ((jobs || 0) > 0 || (unscored || 0) > 0)) return { sent: false, reason: `en attente : ${jobs || 0} ZIP, ${unscored || 0} CV à noter` };
  if (!brevoReady()) return { sent: false, reason: "Brevo non connecté" };
  const s = await readSettings(db);
  const [{ data: invs }, { data: apps }] = await Promise.all([
    db.from("job_invitations").select("id,poste,full_name,phone,email,cv_score,cv_summary,auto,auto_paused,auto_invited_at,sms_sent_at,email_sent_at,whatsapp_at").gte("cv_score", 0).limit(5000),
    db.from("job_applications").select("id,poste,full_name,phone,status,final_score,ai_score,auto_note,auto_decision,ai_summary").limit(5000),
  ]);
  type L = { name: string; poste: string; score: number; summary: string; phone: unknown; status: string; rank: number };
  const lines: L[] = []; const seen = new Set<string>();
  for (const a of (apps || []) as Row[]) {
    const k = t9(a.phone); if (k) seen.add(k);
    if (/^(écarté|recruté|indisponible)/.test(a.status || "")) continue;
    const sc = a.auto_note ?? a.final_score ?? a.ai_score ?? 0;
    const prio = a.auto_decision === "top" || a.status === "à appeler" || sc >= s.top_min;
    lines.push({ name: a.full_name, poste: a.poste, score: sc, summary: String(a.ai_summary || ""), phone: a.phone, status: prio ? "🔥 à rappeler en priorité" : "test fait", rank: prio ? 0 : 1 });
  }
  const byScore = ((invs || []) as Row[]).sort((x, y) => (y.cv_score || 0) - (x.cv_score || 0));
  for (const i of byScore) {
    const k = t9(i.phone); if (k && seen.has(k)) continue; if (k) seen.add(k);
    if ((i.cv_score || 0) < s.invite_min) continue;
    const invited = i.auto_invited_at || i.sms_sent_at || i.email_sent_at || i.whatsapp_at;
    const reach = mobileIntl(i.phone) || validEmail(i.email);
    lines.push({ name: i.full_name, poste: i.poste, score: i.cv_score, summary: String(i.cv_summary || "").replace(/\s*\(Notes :.*\)$/, ""), phone: i.phone, status: invited ? "invité (test pas encore fait)" : !reach ? "⚠️ sans téléphone ni e-mail" : i.auto && !i.auto_paused ? "invitation automatique (8 h – 20 h 30, Alger)" : "pas encore invité", rank: 2 });
  }
  lines.sort((a, b) => a.rank - b.rank || b.score - a.score);
  const wa = (p: unknown) => { const m = mobileIntl(p); return m ? `<a href="https://wa.me/${m}">WhatsApp</a> · <a href="tel:+${m}">+${m}</a>` : esc(p || "—"); };
  const row = (l: L, n: number) => `<tr><td style="padding:6px;border-bottom:1px solid #eee;vertical-align:top">${n}</td><td style="padding:6px;border-bottom:1px solid #eee"><b>${esc(l.name)}</b> — ${esc(short(l.poste))} · <b style="color:${l.score >= 65 ? "#15803d" : l.score >= 50 ? "#b45309" : "#555"}">${l.score}/100</b><br><span style="color:#555">${esc(l.summary.slice(0, 160))}</span><br>${wa(l.phone)} · <i>${esc(l.status)}</i></td></tr>`;
  const prio = lines.filter(l => l.rank === 0).length; const tested = lines.filter(l => l.rank === 1).length; const rest = lines.filter(l => l.rank === 2);
  const html = `<div style="font-family:Arial,sans-serif;max-width:700px;margin:auto;color:#111;font-size:14px;line-height:1.45"><h2 style="margin:0 0 6px">Recrutement : classement complet (${lines.length} candidats)</h2><p style="margin:0 0 12px;color:#444">Tous les ZIP sont importés et tous les CV notés. <b>${prio}</b> à rappeler en priorité · ${tested} ont fait le test · ${rest.length} bons CV (note ≥ ${s.invite_min}) dont ${rest.filter(l => l.status.startsWith("invitation automatique")).length} recevront l'invitation au test automatiquement (SMS + e-mail, de 8 h à 20 h 30 à Alger), puis 2 relances au maximum.</p><table style="width:100%;border-collapse:collapse">${lines.slice(0, 200).map((l, i) => row(l, i + 1)).join("")}</table>${lines.length > 200 ? `<p>… et ${lines.length - 200} autres dans l'espace recrutement.</p>` : ""}<p style="margin:18px 0"><a href="${SITE}/recrutement-admin" style="background:#f05a28;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Ouvrir le recrutement</a></p><p style="color:#888;font-size:12px">Ensuite : un seul résumé par jour avec les nouveaux tops.</p></div>`;
  await sendEmail(OWNER_EMAIL, "Mansour", `🧑‍💼 Recrutement : ${prio} à rappeler, ${lines.length} candidats classés`, html);
  await db.from("recruit_auto_settings").update({ report_pending: false }).eq("id", 1);
  await db.from("recruit_log").insert({ poste: "", phone9: "", full_name: "—", kind: "auto", note: `Rapport complet envoyé au fondateur (${lines.length} candidats, ${prio} à rappeler en priorité).` });
  return { sent: true, total: lines.length, prio, tested, invited_or_planned: rest.length };
}
