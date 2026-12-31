/**
 * Brevo (ex-Sendinblue) : envoi d'e-mails et de SMS pour NeoDrive.
 * Clé et expéditeur enregistrés sur /connexions (BREVO_API_KEY, BREVO_SENDER_EMAIL).
 */
import { createHmac } from "crypto";
import { crmDatabase, normalizePhone } from "./crm-agent";
import { dataClient, readJson, writeJson } from "./datastore";

export const SITE = "https://www.easydrive-auto.fr";
export const OWNER_EMAIL = "khelifamansour@hotmail.fr";
export const brevoReady = () => Boolean(process.env.BREVO_API_KEY);
let senderOverride = "";
export const setSenderOverride = (e: string) => { senderOverride = e; };
const senderEmail = () => senderOverride || process.env.BREVO_SENDER_EMAIL || "contact.neodrivefrance@gmail.com";

async function brevo(path: string, body: unknown) {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw Object.assign(new Error("Brevo n'est pas encore connecté (page /connexions)"), { fatal: true });
  const r = await fetch(`https://api.brevo.com/v3/${path}`, { method: "POST", headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.message || `Brevo ${r.status}`), { fatal: r.status === 401 || r.status === 403 });
  return j;
}

/** Pièce jointe Brevo : nom du fichier + contenu encodé en base64. */
export type EmailAttachment = { name: string; content: string };

/** Options d'envoi. priority = true : e-mail prioritaire (manuel du fondateur, alerte au fondateur, transactionnel réservation / livraison /
 * carte grise / codes d'accès) : il peut puiser dans la réserve EMAIL_RESERVE. Par défaut (priority absent) : NON prioritaire, refusé dès que
 * le crédit Brevo restant tombe à EMAIL_RESERVE ou moins. label : nom de la fonction pour le compteur du jour (sinon déduit du sujet). */
export type SendEmailOpts = { cc?: string[]; bcc?: string[]; replyTo?: string; priority?: boolean; label?: string };

/** Envoi refusé AVANT Brevo (réserve protégée ou quota épuisé) : rien n'est parti, rien n'est consommé. */
export class EmailQuotaError extends Error {
  skipped = true; fatal = false; quota = true;
  constructor(message: string, public remaining: number | null, public priority: boolean) { super(message); this.name = "EmailQuotaError"; }
}
export const isEmailQuotaError = (e: unknown): e is EmailQuotaError => Boolean(e && typeof e === "object" && (e as { quota?: unknown }).quota === true);

export async function sendEmail(to: string, toName: string, subject: string, html: string, attachments?: EmailAttachment[], opts?: SendEmailOpts) {
  const cc = (opts?.cc || []).map(e => e.trim()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.toLowerCase() !== to.toLowerCase());
  const bcc = (opts?.bcc || []).map(e => e.trim()).filter(Boolean);
  const priority = Boolean(opts?.priority);
  const label = opts?.label || labelFromSubject(subject);
  // Brevo compte un crédit par destinataire (to + cc + bcc).
  const n = 1 + cc.length + bcc.length;
  await checkEmailQuota(n, priority, label, to, subject);
  const j = await brevo("smtp/email", { sender: { name: "NeoDrive", email: senderEmail() }, replyTo: { email: opts?.replyTo || process.env.BREVO_REPLY_TO || "contact.neodrivefrance@gmail.com", name: "NeoDrive" }, to: [{ email: to, ...(toName ? { name: toName } : {}) }], ...(cc.length ? { cc: cc.map(email => ({ email })) } : {}), ...(bcc.length ? { bcc: bcc.map(email => ({ email })) } : {}), subject, htmlContent: html, ...(attachments?.length ? { attachment: attachments } : {}) });
  consumeCredits(n);
  countSent(label, n, priority ? "priority" : "normal");
  return j?.messageId || null;
}

/** Numéros du fondateur (alertes internes) : jamais plafonnés. */
const FOUNDER_PHONES = new Set(["33689781710", "33628261446", normalizePhone(process.env.OWNER_SMS_PHONE || "")].filter(Boolean));
/** Jours pendant lesquels un client ne reçoit qu'UN SMS (décision du fondateur : un seul SMS, pas de harcèlement). */
const SMS_CAP_DAYS = Number(process.env.SMS_CAP_DAYS || 60);

/** Enlève les mentions qui font peur ou froid aux clients (STOP, désinscription, « TRÈS IMPORTANT »). */
export function softenSms(text: string) {
  return text
    .replace(/\(?[^.!?\n()]*\bSTOP\b[^.!?\n()]*[.!?]?\)?/g, "")
    .replace(/\bTR[EÈ]S IMPORTANT\b\s*:?\s*/gi, "")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/ {2,}/g, " ").trim();
}

function smsDb() { try { return crmDatabase(); } catch { return null; } }

/** type « transactional » pour les codes d'accès et confirmations (envoyés à toute heure) ; « marketing » pour la prospection (bloquée le soir).
 * Plafond : UN SMS par client sur SMS_CAP_DAYS jours. Seuls passent en plus les envois « force » (codes de connexion, jour de livraison,
 * signature, paiement reçu, SMS demandés explicitement par le fondateur) et les alertes au fondateur. Un envoi bloqué renvoie null. */
export async function sendSms(phone: string, content: string, type: "marketing" | "transactional" = "marketing", opts?: { force?: boolean }) {
  const to = normalizePhone(phone);
  if (!to) throw new Error("Numéro invalide");
  if (to.replace(/\D/g, "").endsWith("676192234")) throw new Error("Numéro de Hana (NeoDrive) : pas de SMS");
  const founder = FOUNDER_PHONES.has(to), force = Boolean(opts?.force) || founder;
  const db = founder ? null : smsDb();
  if (!force && db) {
    const since = new Date(Date.now() - SMS_CAP_DAYS * 86400000).toISOString();
    const { data } = await db.from("sms_log").select("id").eq("phone", to).gte("sent_at", since).limit(1);
    if (data?.length) { console.log(`[SMS] plafond : ${to} a déjà reçu un SMS, envoi ignoré`); return null; }
  }
  const text = founder ? content : softenSms(content);
  const j = await brevo("transactionalSMS/sms", { sender: "NeoDrive", recipient: to, content: text, type });
  if (db) await db.from("sms_log").insert({ phone: to, forced: force, preview: text.slice(0, 60) }).then(() => null, () => null);
  return j?.messageId ? String(j.messageId) : null;
}

/** Lien de désinscription signé (sans compte client). */
export function unsubscribeUrl(leadId: number) {
  const sig = createHmac("sha256", process.env.CRON_SECRET || "neodrive").update(String(leadId)).digest("hex").slice(0, 20);
  return `${SITE}/api/crm/unsubscribe?id=${leadId}&s=${sig}`;
}
export function checkUnsubscribe(id: string, sig: string) {
  const good = createHmac("sha256", process.env.CRON_SECRET || "neodrive").update(String(Number(id))).digest("hex").slice(0, 20);
  return Boolean(id) && sig === good;
}

/** État des domaines d'envoi dans Brevo (lecture seule). */
export async function brevoDomains() {
  const key = process.env.BREVO_API_KEY; if (!key) return null;
  const r = await fetch("https://api.brevo.com/v3/senders/domains", { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  return (j?.domains || []).map((d: any) => ({ domain: d.domain_name, authenticated: d.authenticated, verified: d.verified }));
}

/** Plan et crédits restants (e-mails, SMS) du compte Brevo. */
export async function brevoAccount() {
  const key = process.env.BREVO_API_KEY; if (!key) return null;
  const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  return (j?.plan || []).map((p: any) => ({ type: p.type, credits: p.credits, creditsType: p.creditsType }));
}

/** Derniers événements d'envoi Brevo vers une adresse (livré, bloqué, rejeté…). */
export async function brevoEvents(email: string) {
  const key = process.env.BREVO_API_KEY; if (!key) return null;
  const r = await fetch(`https://api.brevo.com/v3/smtp/statistics/events?limit=15&sort=desc&email=${encodeURIComponent(email)}`, { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  return (j?.events || []).map((e: any) => ({ date: e.date, event: e.event, reason: e.reason || null, from: e.from, subject: e.subject }));
}

/* ---------- Budget des e-mails marketing / en masse (quota Brevo) ----------
 * Règle du fondateur : les envois automatiques, marketing ou en masse ne doivent JAMAIS épuiser le quota Brevo.
 * On garde toujours EMAIL_RESERVE e-mails (100 minimum depuis le 21/12, variable BREVO_EMAIL_RESERVE pour monter plus haut) pour les e-mails
 * prioritaires : messages manuels du fondateur (mail-now, email-docs), carte grise, alertes au fondateur, confirmations de réservation,
 * bons de livraison, codes d'accès. Garde centrale dans sendEmail : tout envoi sans { priority: true } est refusé (EmailQuotaError,
 * rien n'est envoyé) dès que le crédit restant est ≤ EMAIL_RESERVE. Les boucles marketing passent en plus par marketingEmailGate.
 *
 * - Formule gratuite (type « free », creditsType « sendLimit ») : credits = e-mails restants aujourd'hui (300/jour)
 *   → budget marketing = max(0, credits − réserve), plafonné à MARKETING_DAILY_MAX (280 par défaut) moins le marketing déjà
 *   envoyé aujourd'hui (compteur interne, heure de Paris).
 * - Formule payante (tout autre type) : pas de limite quotidienne côté Brevo. Choix : on n'épuise jamais les crédits restants
 *   (credits − réserve) et on garde un plafond quotidien raisonnable pour la délivrabilité, MARKETING_DAILY_MAX
 *   (BREVO_MARKETING_DAILY_MAX, 130 par défaut depuis le 20/12 pour laisser 100 envois par jour à la prospection des professionnels ; 0 ou « illimité » = pas de plafond), compté par un compteur interne journalier
 *   (heure de Paris) enregistré dans le stockage privé (brevo/marketing-AAAA-MM-JJ.json).
 * - Lecture du crédit impossible (Brevo injoignable, clé absente, réponse inattendue) : prudence, budget 0 et erreur signalée.
 */
const envInt = (v: string | undefined, d: number) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : d; };
/** Nombre d'e-mails toujours gardés en réserve pour les envois prioritaires (règle du fondateur du 21/12/2026 : 100 par jour gardés libres,
 * donc 200 au plus pour les relances et envois automatiques). */
export const EMAIL_RESERVE = Math.max(100, envInt(process.env.BREVO_EMAIL_RESERVE, 100));
/** Plafond quotidien des e-mails marketing (null = illimité). */
export const MARKETING_DAILY_MAX: number | null = /^(0|illimit[ée]|unlimited)$/i.test(String(process.env.BREVO_MARKETING_DAILY_MAX || "").trim()) ? null : envInt(process.env.BREVO_MARKETING_DAILY_MAX, 130);
/** Seuil d'alerte au fondateur (crédit du jour restant). */
export const LOW_CREDIT_ALERT = envInt(process.env.BREVO_LOW_CREDIT_ALERT, EMAIL_RESERVE + 10);

export type MarketingBudget = {
  /** E-mails marketing encore autorisés maintenant. */
  allowed: number;
  /** Crédits e-mail restants chez Brevo (null si inconnu). */
  remaining: number | null;
  reserve: number;
  plan: string;
  mode: "gratuit-quotidien" | "payant" | "inconnu";
  /** Marketing déjà envoyé aujourd'hui (compteur interne, heure de Paris). */
  sentToday: number;
  dailyMax: number | null;
  error?: string;
};

const parisDay = () => new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
const counterPath = (day = parisDay()) => `brevo/marketing-${day}.json`;

async function readMarketingCounter(): Promise<number> {
  const sb = dataClient(); if (!sb) return 0;
  const j = await readJson<{ sent?: number }>(sb, counterPath()).catch(() => null);
  return Number(j?.sent) || 0;
}
async function addMarketingCounter(n: number, label: string) {
  if (n <= 0) return;
  const sb = dataClient(); if (!sb) return;
  const path = counterPath();
  const cur = await readJson<{ sent?: number; by?: Record<string, number> }>(sb, path).catch(() => null);
  const by = { ...(cur?.by || {}) }; by[label] = (by[label] || 0) + n;
  await writeJson(sb, path, { sent: (Number(cur?.sent) || 0) + n, by, updated_at: new Date().toISOString() }).catch(e => console.error("[BREVO-BUDGET] compteur", e));
}

/** Plan e-mail du compte (lève une erreur si la lecture échoue : à traiter avec prudence). */
async function readEmailPlan() {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("Brevo non connecté");
  const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": key, accept: "application/json" }, cache: "no-store" });
  if (!r.ok) throw new Error(`lecture du compte Brevo impossible (${r.status})`);
  const j = await r.json().catch(() => null);
  const plans = Array.isArray(j?.plan) ? j.plan : [];
  const p = plans.find((x: { type?: string }) => x?.type && x.type !== "sms");
  if (!p) throw new Error("plan e-mail Brevo introuvable");
  const plan = { type: String(p.type), credits: typeof p.credits === "number" ? p.credits : Number.isFinite(Number(p.credits)) ? Number(p.credits) : null, creditsType: String(p.creditsType || "") };
  creditCache = { credits: plan.credits, at: Date.now() };
  return plan;
}

/* ---------- Garde centrale du quota (toutes les fonctions qui appellent sendEmail) ----------
 * Source de vérité : le crédit e-mail renvoyé par l'API compte Brevo (formule gratuite : e-mails restants aujourd'hui, remis à
 * zéro par Brevo lui-même ; formule payante : crédits restants). Lu au plus une fois par minute et par instance (toutes les 10 s
 * près du seuil), puis décrémenté localement à chaque envoi. Compteur du jour (heure de Paris) dans brevo/sent-AAAA-MM-JJ.json. */
let creditCache: { credits: number | null; at: number } | null = null;

/** Crédit e-mail restant chez Brevo (null si inconnu). fresh = relecture immédiate (sans cache). */
export async function emailCreditsLeft(fresh = false): Promise<number | null> {
  const c = creditCache;
  const ttl = c && c.credits !== null && c.credits <= EMAIL_RESERVE + 20 ? 10_000 : 60_000;
  if (!fresh && c && Date.now() - c.at < ttl) return c.credits;
  try { return (await readEmailPlan()).credits; }
  catch (e) { console.error("[BREVO-QUOTA] lecture du crédit impossible :", (e as Error).message); return c ? c.credits : null; }
}
function consumeCredits(n: number) { if (creditCache && creditCache.credits !== null) creditCache = { ...creditCache, credits: Math.max(0, creditCache.credits - n) }; }
const labelFromSubject = (subject: string) => String(subject || "").replace(/<[^>]*>/g, "").replace(/[0-9]+/g, "#").replace(/\s+/g, " ").trim().slice(0, 40) || "sans-sujet";

async function checkEmailQuota(n: number, priority: boolean, label: string, to: string, subject: string) {
  if (!brevoReady()) return; // l'appel Brevo lèvera l'erreur « non connecté »
  let left = await emailCreditsLeft();
  // Proche du seuil avec une valeur en cache : on relit avant de refuser (le quota a pu être remis à zéro).
  if (left !== null && (priority ? left < n : left - n < EMAIL_RESERVE) && creditCache && Date.now() - creditCache.at > 2_000) left = await emailCreditsLeft(true);
  if (left === null) return; // crédit illisible : on n'empêche pas le travail (les envois marketing restent bloqués par marketingEmailGate)
  if (priority && left < n) {
    countSent(label, n, "refused");
    console.error(`[BREVO-QUOTA] e-mail prioritaire NON envoyé (crédit ${left}) : « ${subject} » → ${to}`);
    throw new EmailQuotaError(`Quota Brevo épuisé (${left} e-mail${left > 1 ? "s" : ""} restant${left > 1 ? "s" : ""}) : e-mail NON envoyé. Réessayer demain ou passer par la messagerie.`, left, true);
  }
  if (!priority && left - n < EMAIL_RESERVE) {
    countSent(label, n, "refused");
    console.warn(`[BREVO-QUOTA] e-mail non prioritaire refusé (crédit ${left}, réserve ${EMAIL_RESERVE}) : [${label}] « ${subject} » → ${to}`);
    throw new EmailQuotaError(`Réserve Brevo protégée : ${left} e-mail${left > 1 ? "s" : ""} restant${left > 1 ? "s" : ""}, ${EMAIL_RESERVE} gardés pour les envois prioritaires. E-mail non envoyé (reporté).`, left, false);
  }
}

/** Compteur du jour (heure de Paris), sans bloquer l'envoi : total, prioritaires, refusés et détail par fonction. */
let counterChain: Promise<unknown> = Promise.resolve();
function countSent(label: string, n: number, kind: "normal" | "priority" | "refused") {
  const sb = dataClient(); if (!sb) return;
  const path = `brevo/sent-${parisDay()}.json`;
  counterChain = counterChain.then(async () => {
    type C = { sent?: number; priority?: number; refused?: number; by?: Record<string, number>; refusedBy?: Record<string, number> };
    const cur = await readJson<C>(sb, path).catch(() => null) || {};
    const next: C & { updated_at: string } = { sent: Number(cur.sent) || 0, priority: Number(cur.priority) || 0, refused: Number(cur.refused) || 0, by: { ...(cur.by || {}) }, refusedBy: { ...(cur.refusedBy || {}) }, updated_at: new Date().toISOString() };
    if (kind === "refused") { next.refused! += n; next.refusedBy![label] = (next.refusedBy![label] || 0) + n; }
    else { next.sent! += n; if (kind === "priority") next.priority! += n; next.by![label] = (next.by![label] || 0) + n; }
    await writeJson(sb, path, next);
  }).catch(e => console.error("[BREVO-QUOTA] compteur", (e as Error).message));
}

/** Compteur du jour (lecture, pour /api/crm/relay-check?brevo=today). */
export async function emailCounterToday(day = parisDay()) {
  const sb = dataClient(); if (!sb) return null;
  return readJson<Record<string, unknown>>(sb, `brevo/sent-${day}.json`).catch(() => null);
}

/** Nombre d'e-mails marketing encore autorisés : max(0, crédits restants − réserve), voir les règles ci-dessus. */
export async function marketingEmailBudget(): Promise<MarketingBudget> {
  const base = { reserve: EMAIL_RESERVE, dailyMax: MARKETING_DAILY_MAX };
  let plan: Awaited<ReturnType<typeof readEmailPlan>>;
  try { plan = await readEmailPlan(); }
  catch (e) { const error = `Budget marketing à 0 par prudence : ${(e as Error).message}`; console.error("[BREVO-BUDGET]", error); return { ...base, allowed: 0, remaining: null, plan: "?", mode: "inconnu", sentToday: 0, error }; }
  const sentToday = await readMarketingCounter().catch(() => 0);
  const cap = MARKETING_DAILY_MAX === null ? Infinity : Math.max(0, MARKETING_DAILY_MAX - sentToday);
  const free = plan.type === "free" && plan.creditsType === "sendLimit";
  if (free && plan.credits === null) return { ...base, allowed: 0, remaining: null, plan: plan.type, mode: "inconnu", sentToday, error: "Budget marketing à 0 par prudence : crédit du jour illisible" };
  const fromCredits = plan.credits === null ? Infinity : Math.max(0, Math.floor(plan.credits) - EMAIL_RESERVE);
  const allowed = Math.min(fromCredits, cap);
  return { ...base, allowed: Number.isFinite(allowed) ? allowed : Number.MAX_SAFE_INTEGER, remaining: plan.credits, plan: plan.type, mode: free ? "gratuit-quotidien" : "payant", sentToday };
}

/** Alerte unitaire au fondateur (une fois par jour) quand le crédit du jour passe sous LOW_CREDIT_ALERT. Prise sur la réserve. */
export async function alertLowCredit(remaining: number | null, context = "") {
  if (remaining === null || remaining >= LOW_CREDIT_ALERT || !brevoReady()) return false;
  const sb = dataClient(); const day = parisDay(); const path = "brevo/low-credit-alert.json";
  if (sb) {
    const last = await readJson<{ day?: string }>(sb, path).catch(() => null);
    if (last?.day === day) return false;
    await writeJson(sb, path, { day, remaining, at: new Date().toISOString() }).catch(() => null);
  }
  console.warn("[BREVO-BUDGET] crédit bas", remaining, context);
  try {
    await sendEmail(OWNER_EMAIL, "Mansour", `Brevo : plus que ${remaining} e-mails disponibles aujourd'hui`, `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5"><p>Il ne reste que <b>${remaining}</b> e-mails sur le quota Brevo du jour.</p><p>Les envois automatiques, marketing et groupés sont arrêtés automatiquement : ${EMAIL_RESERVE} e-mails restent réservés aux envois prioritaires (vos e-mails manuels, cartes grises, alertes, confirmations de réservation, bons de livraison). Les envois reportés repartiront demain, sans doublon.</p>${context ? `<p style="color:#555">${context.replace(/</g, "&lt;")}</p>` : ""}</div>`, undefined, { priority: true, label: "alerte-credit-bas" });
    return true;
  } catch (e) { console.error("[BREVO-BUDGET] alerte", e); return false; }
}

/**
 * Garde-fou à utiliser dans toute boucle d'envoi marketing : `if (!(await gate.take())) { reporté; continue; }` avant chaque e-mail.
 * Le crédit est lu au premier take() (aucun appel si rien à envoyer) puis relu tous les 20 envois (ne peut que baisser).
 * finish() enregistre le compteur du jour, alerte le fondateur si besoin et renvoie le résumé à mettre dans la réponse JSON.
 */
export function marketingEmailGate(label: string) {
  let budget: MarketingBudget | null = null; let initial = 0; let left = 0; let sent = 0; let refused = 0; let finished = false; let after: number | null = null;
  const refresh = async () => { const b = await marketingEmailBudget(); if (!budget) { budget = b; initial = left = b.allowed; } else { budget = b; left = Math.min(left, b.allowed); } };
  return {
    async take(): Promise<boolean> {
      if (!budget) await refresh();
      if (left <= 0) { refused++; return false; }
      left--; sent++;
      if (sent % 20 === 0) await refresh();
      return true;
    },
    /** Rend une place prise par take() quand l'envoi a échoué avant d'atteindre Brevo (ne consomme pas le quota). */
    giveBack() { if (sent > 0) { sent--; left++; } },
    get budget() { return budget; },
    async finish(deferred = refused) {
      if (!finished) {
        finished = true;
        await addMarketingCounter(sent, label);
        if (budget && budget.remaining !== null && (sent || refused)) {
          after = await readEmailPlan().then(p => p.credits).catch(() => null);
          await alertLowCredit(after ?? Math.max(0, budget.remaining - sent), `Dernier envoi : ${label} (${sent} envoyé${sent > 1 ? "s" : ""}, ${deferred} reporté${deferred > 1 ? "s" : ""}).`);
        }
      }
      const b = budget as MarketingBudget | null;
      return { sent, deferred, budget: b ? initial : null, remainingBefore: b ? b.remaining : null, remainingAfter: after, reserve: EMAIL_RESERVE, plan: b ? b.plan : null, mode: b ? b.mode : null, ...(b?.error ? { error: b.error } : {}) };
    },
  };
}
export type MarketingGate = ReturnType<typeof marketingEmailGate>;
