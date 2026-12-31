/**
 * Conversation WhatsApp depuis l'espace équipe (numéro NeoDrive, celui de l'agent IA) : règles d'écriture du texte libre.
 * Sans dépendance serveur : l'écran prévient le membre pendant qu'il écrit, le serveur refait exactement le même contrôle avant l'envoi.
 * Règles du fondateur : jamais importation / usine / fabriquée en France / occasion / entrepôt / pardon / comme convenu,
 * pas de paiement en espèces, chèque ou carte bancaire, pas d'acompte pour les particuliers, aucun prix de voiture sous 3 990 €.
 */
export const WA_CHAT_MAX = 1000;

type Rule = { re: RegExp; word: string; hint: string };
const RULES: Rule[] = [
  { re: /\bimport(?!an)[\wéèêàç]*/i, word: "importation", hint: "parlez de vente directe de la marque, sans intermédiaire" },
  { re: /\busines?\b/i, word: "usine", hint: "ne parlez pas de la fabrication" },
  { re: /fabriqu[\wéèê]*\s+en\s+france/i, word: "fabriquée en France", hint: "ne parlez pas de la fabrication" },
  { re: /\boccasions?\b/i, word: "occasion", hint: "nos voitures sont neuves, en première main" },
  { re: /\bentrep[ôo]ts?\b/i, word: "entrepôt", hint: "dites « dépôt »" },
  { re: /\bpardon\b/i, word: "pardon", hint: "dites-le autrement" },
  { re: /comme\s+convenu/i, word: "comme convenu", hint: "dites-le autrement" },
  { re: /\besp[èe]ces?\b/i, word: "espèces", hint: "le paiement se fait par virement instantané, le jour de la livraison" },
  { re: /\bch[èe]ques?\b/i, word: "chèque", hint: "le paiement se fait par virement instantané, le jour de la livraison" },
  { re: /\bcartes?\s+(bancaires?|bleues?|de\s+cr[ée]dit)\b/i, word: "carte bancaire", hint: "le paiement se fait par virement instantané, le jour de la livraison" },
];
const ACOMPTE: Rule = { re: /\bacomptes?\b/i, word: "acompte", hint: "ne parlez pas d'acompte à un particulier" };

/**
 * Montants de voiture sous 3 990 € (« 2 990 € », « 3500 euros », « 2990e ») : de 1 000 à 3 989 €.
 * Les petits montants (carte grise 150 €, livraison et préparation 350 €) restent permis.
 */
function lowPrice(text: string): string | null {
  const re = /(\d{1,2}[\s.  ]?\d{3}|\d{4})(?:[,.]\d{1,2})?\s*(?:€|euros?\b|eur\b|e\b|k€)/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1].replace(/\D/g, ""));
    if (n >= 1000 && n < 3990) return m[0].trim();
  }
  return null;
}

/** null si le texte peut partir, sinon un message aimable qui dit quoi changer. `pro` : client revendeur (l'acompte est permis). */
export function waChatProblem(raw: string, pro = false): string | null {
  const text = String(raw || "");
  if (text.trim().length < 2) return "Écrivez votre message (2 caractères au moins).";
  if (text.length > WA_CHAT_MAX) return `Message trop long (${text.length} caractères) : ${WA_CHAT_MAX} au maximum. Coupez-le en deux messages.`;
  for (const r of [...RULES, ...(pro ? [] : [ACOMPTE])]) {
    const m = text.match(r.re);
    if (m) return `Petit souci : « ${m[0]} » fait partie des mots que NeoDrive n'utilise pas avec les clients (${r.word}). Reformulez : ${r.hint}.`;
  }
  const p = lowPrice(text);
  if (p) return `Petit souci : « ${p} ». Aucun prix sous 3 990 € : nos voitures sont proposées dès 3 990 €.`;
  return null;
}
