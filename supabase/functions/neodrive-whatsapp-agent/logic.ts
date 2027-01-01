// Logique pure de Hana (sans réseau) : testable avec Node (--experimental-strip-types) ou Deno.

/** 9 derniers chiffres d'un numéro (comparaison tolérante 06… / +33 6… / 336…). */
export const t9 = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);
/** Numéro de Hana : on n'envoie jamais rien à ce numéro. */
export const NEVER_SEND = "676192234";

/** Réponses consécutives de Hana sans information nouvelle avant de passer la main. */
export const BOT_STREAK_MAX = 6;
/** Après « je transmets à l'équipe », Hana se tait pendant ce délai. */
export const HANDOVER_SILENCE_MS = 24 * 3600_000;
/** Une conversation reprise après ce délai repart de zéro (compteurs remis à zéro). */
export const SESSION_GAP_MS = 7 * 86400_000;

export const HANDOVER_TEXT = "Merci pour vos messages 🙏 Je transmets à l'équipe NeoDrive, qui revient vers vous rapidement.";
export const FAILURE_TEXT = "Merci pour votre message 🙏 Je transmets à l'équipe NeoDrive, qui revient vers vous rapidement.";
export const CLIENT_ESCALADE_TEXT = "Merci pour votre message 🙏 Je transmets à l'équipe NeoDrive, qui revient vers vous rapidement.";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2019']/g, " ");

const CLOSING_WORDS = new Set(["ok", "okay", "oki", "okk", "okey", "d", "accord", "dac", "daccord", "merci", "mercii", "merciii", "beaucoup", "bien", "infiniment", "a", "vous", "toi", "super", "parfait", "top", "genial", "cool", "nickel", "entendu", "note", "recu", "bonne", "bon", "journee", "soiree", "nuit", "week", "end", "weekend", "fin", "de", "bientot", "tres", "ca", "marche", "c", "est", "au", "revoir", "aurevoir", "bisous", "cordialement", "thanks", "thank", "you", "et", "encore", "madame", "monsieur", "hana", "oui", "voila", "impeccable", "excellent"]);
const ANSWER = new Set(["ok", "okay", "oki", "okk", "okey", "accord", "dac", "daccord", "entendu", "oui"]);
const POLITE = new Set(["merci", "mercii", "merciii", "bonne", "journee", "soiree", "nuit", "bientot", "revoir", "aurevoir", "cordialement", "thanks", "bisous"]);

/**
 * Message de clôture (« ok », « merci », « bonne soirée », 👍, emojis seuls) : Hana ne répond pas.
 * Un simple « ok / d'accord / oui » qui répond à une question de Hana n'est PAS une clôture (c'est une réponse).
 */
export function isClosing(text: string, lastBot = ""): boolean {
  const raw = String(text || "").trim();
  if (!raw) return true;
  if (raw.length > 80 || /[?؟]/.test(raw)) return false;
  // Texte écrit dans un autre alphabet (arabe, etc.) : jamais une clôture. La liste des mots de clôture est en français, et un
  // « السلام عليكم » est un bonjour (audit du 25/12/2026 : deux messages en arabe étaient restés sans réponse).
  if (/\p{L}/u.test(raw) && /[^\p{Script=Latin}\P{L}]/u.test(raw)) return false;
  if (/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Emoji_Component}\s\u200D\uFE0F!.]+$/u.test(raw) && !/\d/.test(raw)) return true;
  const words = norm(raw).replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200D\uFE0F]/gu, " ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  if (!words.every(w => CLOSING_WORDS.has(w))) return false;
  // « oui », « ok », « d'accord » après une question de Hana : c'est une réponse (ex. « Souhaitez-vous être rappelé ? »).
  const askedQuestion = /\?/.test(String(lastBot || "").slice(-220));
  if (askedQuestion && words.some(w => ANSWER.has(w))) return false;
  if (words.includes("oui") && !words.some(w => POLITE.has(w))) return false;
  return true;
}

const STOP = new Set(["avec", "pour", "dans", "vous", "votre", "vos", "nous", "notre", "nos", "est", "sont", "une", "des", "les", "qui", "que", "pas", "plus", "sur", "par", "elle", "cette", "tout", "tous", "aussi", "bien", "tres", "comme", "mais", "donc"]);
const words = (s: string) => new Set(norm(s).replace(/https?:\/\/\S+/g, " ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)));

/** Similarité (Jaccard sur les mots) entre deux réponses, de 0 à 1. */
export function similarity(a: string, b: string): number {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

const WELCOME = /merci d.avoir contact[ée] neodrive/i;
/** Hana se répète : réponse quasi identique à l'une des 4 dernières, ou message d'accueil renvoyé en cours de conversation. */
export function isRepeat(answer: string, previous: string[]): boolean {
  const recent = previous.filter(Boolean).slice(-4);
  if (WELCOME.test(answer) && previous.some(p => p && p.length > 0)) return true;
  if (answer.length < 60) return false;
  return recent.some(p => similarity(answer, p) >= 0.6);
}

/** Le client refuse ou s'agace : le programme n'ajoute alors pas le lien de réservation (fondateur, 01/01). */
const REFUSAL = /^\s*non+\s*[.!]*$|\bnon merci\b|\bj ai (deja )?dit non\b|\b(veux|peux|voudrais) pas\b|\bpas interessee?\b|\b(m )?interesse pas\b|\btrop chere?\b|\brepet(e|er|ez)\b|\barretez\b|\blaissez moi\b|\bstop\b/;
export const isRefusal = (text: string) => REFUSAL.test(norm(String(text || "")));

/** Règles de vocabulaire du fondateur appliquées à toute réponse envoyée. */
export function sanitize(s: string): string {
  return String(s || "")
    .replace(/je vous demande pardon/gi, "je suis désolée")
    .replace(/(^|[.!?]\s+)pardon\b\s*[,!.]?\s*(\p{L})/giu, (_m, a: string, b: string) => a + b.toUpperCase())
    .replace(/\bpardon\b\s*[,!.]?\s*/gi, "")
    .replace(/\bentrep[ôo]ts?\b/gi, "site")
    .replace(/[^.!?\n]*\bSTOP\b[^.!?\n]*[.!?]?/g, "")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/ {2,}/g, " ")
    .trim();
}

// ───────── heures calmes (22 h – 8 h, Paris) ─────────
export const parisHour = (d = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(d)) % 24;
export const quiet = (d = new Date()) => { const h = parisHour(d); return h >= 22 || h < 8; };
/** Moment d'envoi d'une alerte : tout de suite, ou 8 h (Paris) si on est entre 22 h et 8 h. */
export function alertDueAt(now = new Date()): string {
  if (!quiet(now)) return now.toISOString();
  let t = new Date(Math.ceil(now.getTime() / 300_000) * 300_000);
  for (let i = 0; i < 400 && quiet(t); i++) t = new Date(t.getTime() + 300_000);
  return t.toISOString();
}
export const parisDay = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

// ───────── qualification ─────────
export type Qualif = {
  prenom?: string | null; ville?: string | null; code_postal?: string | null; budget?: string | null; paiement_comptant?: string | null;
  conducteur?: string | null; age_conducteur?: string | null; permis_am?: string | null; delai?: string | null; modele?: string | null;
  budget_ok?: boolean | null; delai_moins_1_mois?: boolean | null;
  usage?: string | null; km_jour?: string | null; temperature?: string | null;
};
const QKEYS: (keyof Qualif)[] = ["prenom", "ville", "code_postal", "budget", "paiement_comptant", "conducteur", "age_conducteur", "permis_am", "delai", "modele", "budget_ok", "delai_moins_1_mois", "usage", "km_jour", "temperature"];
const empty = (v: unknown) => v === null || v === undefined || (typeof v === "string" && (!v.trim() || /^(inconnu|null|n\/a|non précisé|non precise)$/i.test(v.trim())));

/** Fusionne les informations extraites dans la fiche ; changed = au moins une information nouvelle ou modifiée. */
export function mergeQualif(old: Qualif, add: Partial<Qualif> | null | undefined): { q: Qualif; changed: string[] } {
  const q: Qualif = { ...(old || {}) }; const changed: string[] = [];
  for (const k of QKEYS) {
    const v = add?.[k];
    if (empty(v)) continue;
    const val = typeof v === "string" ? v.trim().slice(0, 120) : v;
    if (q[k] !== val) { (q as Record<string, unknown>)[k] = val; changed.push(k); }
  }
  if (q.code_postal && !/^\d{4,5}$/.test(String(q.code_postal).replace(/\s/g, ""))) delete q.code_postal;
  return { q, changed };
}

/** Informations encore manquantes (pour guider Hana, une question à la fois). */
export function missing(q: Qualif): string[] {
  const m: string[] = [];
  if (empty(q.usage) && empty(q.conducteur)) m.push("pour qui et quel usage");
  if (empty(q.km_jour)) m.push("combien de km par jour");
  if (empty(q.budget) && empty(q.paiement_comptant) && typeof q.budget_ok !== "boolean") m.push("budget");
  if (empty(q.ville) && empty(q.code_postal)) m.push("ville ou code postal");
  if (empty(q.delai)) m.push("pour quand");
  return m;
}
export const qualified = (q: Qualif) => missing(q).length <= 1 && (!empty(q.ville) || !empty(q.code_postal));
/** Client chaud : budget confirmé (budget_ok vrai), besoin sous un mois, ville connue. Budget inconnu ou insuffisant = jamais « chaud »
 *  (règle du fondateur, 19/12 : mieux trier avant d'alerter). */
export const isHot = (q: Qualif) => q.budget_ok === true && (q.delai_moins_1_mois === true || q.temperature === "chaud") && (!empty(q.ville) || !empty(q.code_postal));

export function qualifLine(q: Qualif): string {
  const parts: string[] = [];
  if (!empty(q.temperature)) parts.push(`température : ${q.temperature}`);
  if (!empty(q.usage)) parts.push(`usage : ${q.usage}`);
  if (!empty(q.km_jour)) parts.push(`km par jour : ${q.km_jour}`);
  if (!empty(q.ville) || !empty(q.code_postal)) parts.push(`ville : ${[q.ville, q.code_postal].filter(x => !empty(x)).join(" ")}`);
  if (!empty(q.budget)) parts.push(`budget : ${q.budget}`);
  if (!empty(q.paiement_comptant)) parts.push(`paiement en une fois : ${q.paiement_comptant}`);
  if (!empty(q.conducteur)) parts.push(`conducteur : ${q.conducteur}`);
  if (!empty(q.age_conducteur)) parts.push(`âge : ${q.age_conducteur}`);
  if (!empty(q.permis_am)) parts.push(`permis AM : ${q.permis_am}`);
  if (!empty(q.delai)) parts.push(`pour quand : ${q.delai}`);
  if (!empty(q.modele)) parts.push(`modèle : ${q.modele}`);
  return parts.join(" ; ");
}

// ───────── sortie structurée du modèle ─────────
const ns = { type: ["string", "null"] };
export const REPLY_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["reponse", "infos", "rappel", "creneau_rappel", "jour_rappel", "besoin_humain", "resume"],
  properties: {
    reponse: { type: "string", description: "Le message WhatsApp à envoyer au client (codes médias éventuels à la fin)." },
    infos: {
      type: "object", additionalProperties: false,
      required: QKEYS as string[],
      properties: {
        prenom: ns, ville: ns, code_postal: ns, budget: ns, paiement_comptant: { type: ["string", "null"], enum: ["oui", "non", null] },
        conducteur: ns, age_conducteur: ns, permis_am: { type: ["string", "null"], enum: ["oui", "non", "pas nécessaire", null] }, delai: ns, modele: ns,
        budget_ok: { type: ["boolean", "null"] }, delai_moins_1_mois: { type: ["boolean", "null"] },
        usage: ns, km_jour: ns, temperature: { type: ["string", "null"], enum: ["chaud", "tiède", "froid", null] },
      },
    },
    rappel: { type: "string", enum: ["oui", "non", "inconnu"] },
    creneau_rappel: { type: ["string", "null"], enum: ["matin", "après-midi", "soir", null] },
    jour_rappel: ns,
    besoin_humain: { type: "boolean" },
    resume: { type: "string" },
  },
} as const;

export type ModelOut = { reponse: string; infos: Partial<Qualif>; rappel: "oui" | "non" | "inconnu"; creneau_rappel: string | null; jour_rappel: string | null; besoin_humain: boolean; resume: string };

export function parseModelOut(text: string): ModelOut {
  try {
    const j = JSON.parse(text);
    if (j && typeof j.reponse === "string") return { reponse: j.reponse, infos: j.infos || {}, rappel: ["oui", "non"].includes(j.rappel) ? j.rappel : "inconnu", creneau_rappel: j.creneau_rappel || null, jour_rappel: j.jour_rappel || null, besoin_humain: !!j.besoin_humain, resume: String(j.resume || "").slice(0, 300) };
  } catch { /* texte libre */ }
  return { reponse: String(text || ""), infos: {}, rappel: "inconnu", creneau_rappel: null, jour_rappel: null, besoin_humain: false, resume: "" };
}

/** Le client a-t-il déjà commandé (réservation non annulée) ? */
export const activeReservation = (rows: { telephone?: string; statut?: string }[], phone: string) =>
  rows.find(r => t9(r.telephone) === t9(phone) && t9(phone).length === 9 && !/annul/i.test(String(r.statut || ""))) || null;
