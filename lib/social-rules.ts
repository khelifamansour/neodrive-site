/** Règles communes aux textes publics des réseaux sociaux (Fabrique TikTok, publications automatiques Facebook / Instagram) :
 * mots interdits, écriture des prix, familles d'accroches (dont les accroches « débat ») et thèmes d'accroche pour l'anti-répétition. */

/** Prix public : toujours écrit « dès 3 990 € ». */
export const PRICE_FROM = "dès 3 990 €";

/** Termes jamais publiés (consignes du fondateur) : Noël, Google, région parisienne, entrepôt, prix revendeur ou usine,
 * « la moins chère de France », numéro de téléphone. Renvoie la raison, ou null si le texte passe. */
export function bannedPublic(text: string): string | null {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (/\bnoel\b/.test(t)) return "mention de Noël";
  if (/\bgoogle\b/.test(t)) return "mention de Google";
  if (/region parisienne|ile[- ]de[- ]france/.test(t)) return "mention de la région parisienne";
  if (/entrepot/.test(t)) return "mention d'un entrepôt";
  if (/prix (revendeur|usine|fabricant|d'usine|pro\b|grossiste|d'achat)|tarif (revendeur|usine|pro\b)/.test(t)) return "prix revendeur ou usine";
  if (/moins chere? de france|les? moins chers?\b/.test(t)) return "« le moins cher » non vérifiable";
  if (/(?:\+33|0033|\b0)\s*[1-9](?:[\s.-]*\d{2}){4}\b/.test(t)) return "numéro de téléphone";
  return null;
}

/** Montants en euros : seul « dès 3 990 € » est accepté (pas de prix de modèle, pas de frais chiffrés, pas de prix d'autres vendeurs). */
export function priceRule(text: string): string | null {
  const re = /(\S+\s+)?(\d[\d\s  .]*\d|\d)\s*(?:€|euros?\b)/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[2].replace(/[\s  .]/g, ""));
    const before = (m[1] || "").trim().toLowerCase();
    if (/€\s*\/\s*mois|par mois/i.test(text.slice((m.index || 0), (m.index || 0) + m[0].length + 10))) return "mensualité (financement) dans un texte public";
    if (n === 0) continue; // « 0 € d'acompte »
    if (n !== 3990 || before !== "dès") return `prix à écrire « ${PRICE_FROM} » (trouvé : ${m[0].trim()})`;
  }
  return null;
}

export const publicCheck = (...texts: string[]) => { const t = texts.join("\n"); return bannedPublic(t) || priceRule(t); };

/** Familles d'accroches. Les familles « débat » doivent rester vraies et jamais insultantes. */
export type HookFamily = { id: string; label: string; debate: boolean; how: string };
export const HOOK_FAMILIES: HookFamily[] = [
  { id: "idee_recue", label: "Idée reçue renversée", debate: true, how: "commence par « Tout le monde pense que… mais » puis rétablis le fait vrai" },
  { id: "unpopular", label: "Unpopular opinion", debate: true, how: "commence par « Unpopular opinion : » puis une opinion assumée mais vraie, argumentée par un fait" },
  { id: "contradiction", label: "Contradiction", debate: true, how: "commence par une objection entendue, ex. « On m'a dit que c'était impossible à ce prix… », puis montre la réalité" },
  { id: "jouet", label: "Objection « jouet »", debate: true, how: "commence par « Ils disent que c'est un jouet. » puis réponds avec des faits (2 places, 45 km/h, chauffage, caméra de recul, garantie 2 ans)" },
  { id: "question_debat", label: "Question qui fait débattre", debate: true, how: "pose une question qui divise (ex. « Une voiture à 14 ans : liberté ou folie ? »), donne un fait, termine par « Vous en pensez quoi ? »" },
  { id: "reponse_commentaire", label: "Réponse à un commentaire type", debate: true, how: "réponds à une question qu'on lit souvent en commentaire (sans citer de pseudo ni inventer un commentaire précis)" },
  { id: "avant_apres", label: "Avant / après", debate: false, how: "structure « Avant : … / Après : … » à partir de ce que montre la vidéo" },
  { id: "question", label: "Question directe", debate: false, how: "commence par une question directe au lecteur" },
  { id: "fait", label: "Fait concret", debate: false, how: "commence par un fait concret tiré de la vidéo" },
  { id: "histoire", label: "Mini-histoire", debate: false, how: "mini-histoire en 3 phrases (avant / pendant / après)" },
  { id: "liste", label: "Liste", debate: false, how: "liste courte de 3 points avec des tirets" },
  { id: "fondateur", label: "Message du fondateur", debate: false, how: "ton conversationnel, comme un message du fondateur" },
];
export const FAMILY_IDS = HOOK_FAMILIES.map(f => f.id);
export const familyOf = (id: string | null | undefined) => HOOK_FAMILIES.find(f => f.id === id) || null;

/** Thèmes d'accroche (pour ne pas reprendre la même idée : prix, acompte, recharge, comparaison avec les concessions…). */
const THEMES: [string, RegExp][] = [
  ["prix", /€|\bprix\b|tarif|co[uû]te?\b|pas cher/i],
  ["acompte", /acompte|pa(y|i)e[rz]? (a|à) la livraison/i],
  ["recharge", /recharg|\bprise\b|220|borne|station/i],
  ["concession", /concession|interm[eé]diaire|vente directe/i],
  ["permis", /permis|14 ans|ados?\b|lyc[eé]e/i],
  ["livraison", /livr[eé]e?s?\b|livraison|chez (vous|toi)/i],
];
export const themesOf = (text: string) => THEMES.filter(([, re]) => re.test(text)).map(([k]) => k);

/** Phrases d'accroche « débat » autorisées entre guillemets (ce ne sont pas des citations de clients). */
export const DEBATE_QUOTE = /^(on m a dit|ils disent|tout le monde pense|tout le monde dit|c est un jouet|unpopular opinion|vous en pensez quoi|on me demande|on nous demande)/;
