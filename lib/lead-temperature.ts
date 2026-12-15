/**
 * Température des fiches clients (🔥 chaud / 🌤 tiède / ❄️ froid) : affichage, règles et file « 🎯 À appeler maintenant ».
 * Le calcul lui-même est fait dans la base (fonction SQL public.lead_temperature_eval, migration 20261215140000_lead_temperature.sql),
 * recalculé à chaque message client (Hana / CRM), changement de statut, avis de Hana ou réservation, et rafraîchi par
 * public.refresh_lead_temperatures(owner) quand le closer ouvre son tableau de bord (la fraîcheur des messages vieillit).
 * Fichier sans dépendance serveur : importable par l'écran /equipe.
 */

export type Temperature = "chaud" | "tiede" | "froid";
export const TEMP_KEYS: Temperature[] = ["chaud", "tiede", "froid"];

/** Couleurs : chaud = rouge-orangé chaleureux, tiède = ambre, froid = bleu doux (palette chaude de la case « réservation »). */
export const TEMPS: Record<Temperature, { emoji: string; label: string; plural: string; color: string; bg: string; border: string; grad: string }> = {
  chaud: { emoji: "🔥", label: "Chaud", plural: "Chauds", color: "#c2410c", bg: "#fff1ea", border: "#f8c8b0", grad: "linear-gradient(135deg,#fff3ec 0%,#ffe1d1 100%)" },
  tiede: { emoji: "🌤", label: "Tiède", plural: "Tièdes", color: "#b45309", bg: "#fff8e6", border: "#f6dca0", grad: "linear-gradient(135deg,#fffaf0 0%,#fff0c9 100%)" },
  froid: { emoji: "❄️", label: "Froid", plural: "Froids", color: "#1d4ed8", bg: "#eef4ff", border: "#c9dafb", grad: "linear-gradient(135deg,#f5f8ff 0%,#e3ecff 100%)" },
};

export const normTemp = (t: unknown): Temperature | null => {
  const s = String(t ?? "").toLowerCase();
  return s.startsWith("ch") ? "chaud" : s.startsWith("ti") ? "tiede" : s.startsWith("fr") ? "froid" : null;
};
export const tempInfo = (t: unknown) => { const k = normTemp(t); return k ? { key: k, ...TEMPS[k] } : null; };

/** Règles du calcul, en clair (même barème que la fonction SQL). */
export const TEMP_RULES = [
  "Messages du client (WhatsApp avec Hana, SMS, e-mail) : 1 → +1, 2–3 → +2, 4–7 → +3, 8 et plus → +4.",
  "Dernier message : moins de 3 j → +3, moins de 7 j → +2, moins de 21 j → +1.",
  "Questions d'achat : prix, délai / livraison, disponibilité, couleur, adresse / code postal, essai → +1 chacune ; réserver / acheter, financement / crédit, paiement (comptant, virement) → +2 (plafond +6).",
  "Avis de Hana : chaud +3, tiède +1, froid −2. Rappel demandé (moins de 21 j) +3. Statut Chaud +2, Réfléchit +1. Fiche arrivée il y a moins de 3 j +2.",
  "Objections dans les 4 derniers messages : trop cher −2, plus tard −2, erreur / méfiance −4, pas intéressé −5, déjà acheté −8, STOP −10.",
  "Résultat : 8 points et plus = 🔥 chaud, 3 à 7 = 🌤 tiède, sinon ❄️ froid. Pas de 🔥 sans signe de vie depuis 10 jours.",
  "Toujours ❄️ : STOP / désinscrit, fiche Perdue, « Pas intéressé », « Déjà acheté ailleurs », mauvais numéro, déjà client. Toujours 🔥 : réservation en cours.",
] as const;

/** Raisons de priorité dans la file « 🎯 À appeler maintenant », dans l'ordre. */
export const QUEUE_KINDS = {
  rappel: { rank: 0, emoji: "📞", label: "Rappel demandé / appel manqué" },
  recue: { rank: 1, emoji: "📥", label: "Reçue d'un collègue" },
  nouveau: { rank: 2, emoji: "🆕", label: "Arrivé il y a moins d'1 h" },
  chaud: { rank: 3, emoji: "🔥", label: "Chaud, pas encore appelé aujourd'hui" },
  du: { rank: 4, emoji: "⏰", label: "Rappel prévu" },
  tiede: { rank: 5, emoji: "🌤", label: "Tiède" },
} as const;
export type QueueKind = keyof typeof QUEUE_KINDS;

/** Sources des fiches créées par un appel reçu / manqué (lib/callback-request, /api/rappel, missed-now). */
export const isPhoneSource = (s: unknown) => /appel|t[ée]l[ée]phone/i.test(String(s || ""));
