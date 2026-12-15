/**
 * NeoDrive Academy : parcours verrouillé, révisions espacées et exercices IA (données partagées page + API).
 * Aucune donnée client ici : les scénarios et profils sont fictifs.
 */
import { MODULES, type Module, type Question } from "./academy";

/* ───────────── Parcours verrouillé ───────────── */

/** Dans un parcours (liste ordonnée de modules), un module est ouvert si c'est le premier, s'il est déjà validé, ou si le module précédent est validé. */
export function isUnlocked(list: Module[], index: number, passed: (key: string) => boolean) {
  if (index <= 0) return true;
  if (index >= list.length) return false;
  return passed(list[index].key) || passed(list[index - 1].key);
}

/* ───────────── Révisions espacées ───────────── */

/** Intervalles en jours par « boîte » : J+1, J+3, J+7, J+14, puis J+30 (méthode Leitner / Pimsleur). */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30];
/** Nombre de questions par séance de révision. */
export const REVIEW_SESSION = 10;
/** Modules prioritaires dans les révisions (le closing d'abord ; pour le support, son rôle et les règles de la maison). */
export const REVIEW_PRIORITY = ["closing", "atelier-closing", "objections", "commun-objections", "demarrage", "fondateur", "support-role", "pros-offre", "logistique-securite", "gamme", "paiement", "commun-systeme", "securiser", "decouvrir", "fondateur-valeur", "support-terrain", "psychologie", "ecoute"];

export const questionId = (moduleKey: string, index: number) => `${moduleKey}#${index}`;
/**
 * Questions variantes : en révision, l'identifiant envoyé à la page peut porter un suffixe « ~v » (v ≥ 1 : la v-ième variante
 * de la question, 0 ou absent : la question d'origine). Le suivi (table academy_review) reste sur l'identifiant de base
 * `${moduleKey}#${index}` : la progression déjà enregistrée ne change pas.
 */
export const baseQuestionId = (id: string) => id.split("~")[0];
export function findQuestion(id: string): { mod: Module; q: Question; index: number; variant: number } | null {
  const [base, vs] = id.split("~");
  const [key, n] = base.split("#"); const mod = MODULES.find(m => m.key === key); const index = Number(n);
  const orig = mod?.quiz[index];
  if (!mod || !orig) return null;
  const variant = vs == null ? 0 : Number(vs);
  if (!Number.isInteger(variant) || variant < 0) return null;
  if (variant === 0) return { mod, q: orig, index, variant };
  const alt = orig.variants?.[variant - 1];
  return alt ? { mod, q: alt, index, variant } : null;
}
/**
 * Formulation à poser en révision : à tour de rôle, d'abord les variantes (la question d'origine a déjà été vue dans le QCM
 * du module), puis la question d'origine, et ainsi de suite. `seen` = nombre de réponses déjà données à cette notion.
 * Renvoie l'identifiant à envoyer à la page (avec « ~v » si c'est une variante).
 */
export function pickVariant(id: string, seen: number): string {
  const f = findQuestion(baseQuestionId(id));
  const n = f?.q.variants?.length || 0;
  if (!f || !n) return baseQuestionId(id);
  const v = (Math.max(0, seen) + 1) % (n + 1);
  return v ? `${baseQuestionId(id)}~${v}` : baseQuestionId(id);
}
/** Prochaine échéance après une réponse : bonne → boîte suivante ; mauvaise → boîte 0 (demain). */
export function nextReview(box: number, ok: boolean, now = Date.now()) {
  const nb = ok ? Math.min(box + 1, REVIEW_INTERVALS.length - 1) : 0;
  const days = ok ? REVIEW_INTERVALS[nb] : REVIEW_INTERVALS[0];
  return { box: nb, due: new Date(now + days * 86400e3).toISOString() };
}

/* ───────────── Exercices IA ───────────── */

/** Appels IA par jour et par personne (un script corrigé = 1 ; chaque réplique du jeu de rôle = 1 ; le bilan = 1). */
export const AI_DAILY_LIMIT = { member: 30, owner: 60 };
/** Répliques maximum de la commerciale dans un jeu de rôle. */
export const ROLEPLAY_MAX_TURNS = 8;
export const SCRIPT_MAX_CHARS = 4000;
export const REPLY_MAX_CHARS = 800;

export type Scenario = { id: string; title: string; brief: string };
export const SCRIPT_SCENARIOS: Scenario[] = [
  { id: "senior", title: "Premier appel : une retraitée prudente", brief: "Mme Bernard, 72 ans, vit seule à la campagne, près de Cahors (46). Elle a laissé ses coordonnées sur le site. Elle veut aller seule au marché et chez le médecin, mais elle a peur d’acheter à distance. Écrivez votre appel, de « bonjour » jusqu’à la demande de réservation." },
  { id: "parent", title: "Un père pour son fils de 15 ans", brief: "M. Lopez, 45 ans, près de Lyon (69), cherche une voiture pour son fils de 15 ans qui va au lycée à 9 km. Il est pressé et pense surtout à la sécurité. Il a vu une annonce Leboncoin. Écrivez votre appel jusqu’au closing." },
  { id: "reflechir", title: "Relance : « je vais réfléchir »", brief: "Mme Petit, 58 ans, a perdu son permis. Au premier appel, elle a dit « je vais réfléchir ». Vous la rappelez comme prévu. Écrivez votre appel : trouver le vrai frein, le traiter, proposer la réservation." },
  { id: "arnaque", title: "Un client méfiant : « c’est une arnaque ? »", brief: "M. Moreau, 63 ans, près de Brest (29), a vu l’annonce dans sa région puis découvert que NeoDrive est à Toulouse. Il soupçonne une arnaque. Écrivez votre réponse et votre closing." },
  { id: "confirmation", title: "La confirmation ferme avant livraison", brief: "Mme Garcia a réservé une Confort, elle habite dans le 31. Vous l’appelez pour confirmer avant de planifier la livraison. Écrivez l’appel complet : vérifications et les 3 questions de la confirmation ferme." },
];

export type Profile = { id: string; label: string; persona: string; objections: string[] };
export const ROLEPLAY_PROFILES: Profile[] = [
  { id: "senior", label: "Senior prudente", persona: "Tu es Monique, 74 ans, veuve, tu vis dans un village. Tu parles lentement, tu es polie mais très prudente, tu as peur de te faire avoir.", objections: ["J’ai peur que ce soit une arnaque, vous n’avez pas de magasin.", "Je veux la voir et l’essayer avant.", "70 km, ça suffira pour aller chez ma sœur ?", "Je peux payer en espèces le jour de la livraison ?", "Je dois en parler à mon fils."] },
  { id: "parent", label: "Parent pressé", persona: "Tu es Karim, 46 ans, père d’un ado de 15 ans. Tu es pressé, direct, tu veux des réponses courtes et précises.", objections: ["C’est sûr pour un ado ? C’est du plastique ?", "Il me la faut pour la rentrée, vous livrez quand ?", "Je ne peux pas tout payer d’un coup, j’ai 1 500 € d’apport.", "Et l’assurance, ça coûte combien ?"] },
  { id: "jeune", label: "Jeune enthousiaste", persona: "Tu es Lucas, 16 ans, tu adores la voiture que tu as vue sur TikTok, mais c’est ta mère qui paiera. Tu parles de façon familière mais polie.", objections: ["Elle a le Bluetooth ? La caméra ?", "Ma mère dit que c’est chinois.", "On peut payer en plusieurs fois ?"] },
  { id: "mefiant", label: "Client méfiant", persona: "Tu es Gérard, 61 ans, ancien artisan. Tu es méfiant, un peu sec, tu as déjà eu une mauvaise expérience avec un achat en ligne.", objections: ["L’annonce était chez moi et vous êtes à Toulouse, c’est louche.", "Et s’il y a une panne, il n’y a pas de garage chez moi.", "Pourquoi c’est si peu cher ?", "La livraison est chère, je peux venir la chercher avec une remorque ?"] },
  { id: "comparateur", label: "Comparateur rationnel", persona: "Tu es Sophie, 52 ans, cadre. Tu compares tout, tu veux des chiffres, tu as regardé la Citroën Ami.", objections: ["Pourquoi pas une Citroën Ami ?", "Une occasion me coûterait moins cher.", "Elle vient de Chine ?", "La batterie dure combien d’années ?", "La carte grise, c’est en plus ?"] },
];
