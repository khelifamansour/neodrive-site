/** Règles communes aux textes publics des réseaux sociaux (Fabrique TikTok, publications automatiques Facebook / Instagram) :
 * mots interdits, écriture des prix, familles d'accroches (dont les accroches « débat ») et thèmes d'accroche pour l'anti-répétition. */

/** Prix public : toujours écrit « dès 3 990 € ». */
export const PRICE_FROM = "dès 3 990 €";

/** Angle « prix total » (chiffres donnés par le fondateur) : NeoDrive neuve livrée et immatriculée, à comparer au prix d'une
 * voiture sans permis neuve en concession (souvent plus de 8 000 €, hors frais de mise à la route). */
export const TOTAL_PRICE = { vehicle: 3990, registration: 349, deliveryMin: 450, deliveryMax: 890, market: 8000 } as const;
/** Total le plus bas : véhicule + carte grise et mise à la route + livraison de la zone la moins chère. Toujours écrit « dès 4 789 € ». */
export const TOTAL_FROM = TOTAL_PRICE.vehicle + TOTAL_PRICE.registration + TOTAL_PRICE.deliveryMin;
const fr = (n: number) => n.toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " ");
export const TOTAL_FACT = `Prix total NeoDrive, neuve, livrée et immatriculée : véhicule ${PRICE_FROM} + carte grise et mise à la route ${TOTAL_PRICE.registration} € + livraison ${TOTAL_PRICE.deliveryMin} à ${TOTAL_PRICE.deliveryMax} € selon la zone, soit dès ${fr(TOTAL_FROM)} € tout compris. En concession, une voiture sans permis électrique neuve est souvent à plus de ${fr(TOTAL_PRICE.market)} € hors frais de mise à la route (jamais de marque citée).`;

/** Comparaisons de prix « surprenantes » : chiffres génériques, toujours nuancés (« souvent », « environ », « plus de »). */
export const COMPARISONS = [
  "Permis B : souvent plus de 1 500 € d'auto-école, et plusieurs mois d'attente pour une place à l'examen.",
  "Scooter 50 cm³ neuf : souvent environ 2 000 €, plus l'assurance chaque année, et on roule sous la pluie et dans le froid.",
  "Trottinette électrique : souvent 300 à 800 €, une seule personne, ni toit, ni chauffage, ni coffre.",
  "Smartphone haut de gamme : souvent plus de 1 000 €.",
  "Voiture d'occasion : carburant, assurance, contrôle technique et réparations, souvent plus de 1 000 € par an, en plus de l'achat.",
  "Abonnement de transport en commun : quand il y a un bus, il faut quand même payer chaque mois et suivre ses horaires.",
  `Voiture sans permis neuve en concession : souvent plus de ${fr(TOTAL_PRICE.market)} € hors frais de mise à la route.`,
];
/** Montants autorisés seulement nuancés (« souvent », « environ », « plus de ») : comparaisons ci-dessus. */
const MARKET_AMOUNTS = new Set([TOTAL_PRICE.market, 1500, 2000, 300, 800, 1000]);
/** Frais réels NeoDrive (angle prix total). */
const FEE_AMOUNTS = new Set<number>([TOTAL_PRICE.registration, TOTAL_PRICE.deliveryMin, TOTAL_PRICE.deliveryMax]);
/** Chiffres de l'angle prix total et des comparaisons (pour les contrôles de chiffres des textes). */
export const PRICE_FIGURES = [TOTAL_FROM, ...FEE_AMOUNTS, ...MARKET_AMOUNTS];

/** Sujets de société auxquels la voiture sans permis répond (ton respectueux, sans prise de position politique ni peur). */
export const SOCIETY_TOPICS = [
  "le coût du permis B et les mois d'attente pour passer l'examen",
  "la mobilité des ados dès 14 ans (permis AM) : le lycée, l'apprentissage, le premier job",
  "les seniors qui veulent garder leur autonomie",
  "la campagne sans bus ni train",
  "le prix du carburant (100 % électrique, recharge sur une prise 220 V)",
  "les ZFE et l'accès aux centres-villes (véhicule 100 % électrique)",
  "les parents qui font le taxi tous les jours",
  "les budgets serrés",
];

/** Thématiques de société (choix du fondateur) : chacune avec ses règles et 3 à 5 accroches ambiguës d'exemple. Ton empathique,
 * jamais moqueur, jamais alarmiste ; la réponse donnée dans la vidéo est toujours vraie. Elles tournent comme les familles d'accroche. */
export type Thematique = { id: string; label: string; rule: string; hooks: string[] };
export const THEMATIQUES: Thematique[] = [
  { id: "pouvoir_achat", label: "Pouvoir d'achat", rule: "budget serré, prix total réel (frais compris), réservation sans acompte, paiement à la livraison ; aucun chiffre hors faits et comparaisons", hooks: [
    "Tout augmente. Alors on a refait le calcul.",
    "Et si le problème, ce n'était pas votre budget ?",
    "Ce que coûte vraiment une voiture, frais compris…",
    "Pourquoi personne ne vous dit le vrai prix ?",
  ] },
  { id: "carburant", label: "Prix de l'essence", rule: "100 % électrique : pas de carburant, recharge sur une prise 220 V (environ 6 heures) ; aucun coût d'énergie ni économie chiffrés", hooks: [
    "Le prix du plein, vous l'avez vu ce matin ?",
    "Elle ne passera jamais à la pompe.",
    "Ma station-service ? Une prise dans le garage.",
    "Le carburant augmente encore… et elle s'en fiche.",
  ] },
  { id: "alcool_points", label: "Alcool, points et retrait de permis", rule: "la voiture se conduit sans permis B (permis AM pour les personnes nées après 1988) ; rappelle TOUJOURS qu'il est interdit de conduire une voiturette après avoir bu : les règles d'alcoolémie sont les mêmes ; jamais d'incitation, jamais d'humour sur l'alcool ; permis suspendu ou annulé : « vérifie ta décision de justice » (le juge peut interdire tout véhicule à moteur)", hooks: [
    "Voiture sans permis et alcool : ce que beaucoup ignorent…",
    "Plus de points ? Lisez ça avant de faire quoi que ce soit.",
    "Une voiturette, ça change quoi au contrôle d'alcoolémie ? Rien.",
    "Permis retiré : la question que tout le monde se pose.",
  ] },
  { id: "insecurite_transports", label: "Insécurité dans les transports", rule: "rentrer tard, attendre seul sur un quai ou à un arrêt : la voiture permet de rentrer à son rythme, au chaud ; aucune statistique, aucun fait divers, aucun dénigrement des transports en commun, pas de peur", hooks: [
    "Le dernier bus est passé. Et maintenant ?",
    "Votre ado rentre comment, après l'entraînement ?",
    "Rentrer le soir sans attendre sur un quai…",
    "Et si rentrer tard n'était plus une source de stress ?",
  ] },
  { id: "securite_ado", label: "Parents inquiets (ado en deux-roues)", rule: "parents qui ont peur pour leur ado en scooter : habitacle fermé, ceintures, 45 km/h maximum, au sec et au chaud, carrosserie en acier ; strictement factuel : aucune promesse de sécurité, aucun crash-test, aucune statistique d'accident, ne dénigre pas les deux-roues", hooks: [
    "T'as peur pour ton ado en scooter ?",
    "Scooter ou voiturette à 14 ans : vous choisiriez quoi ?",
    "Quand il pleut, il rentre comment ?",
    "La question que tous les parents d'ados se posent…",
  ] },
  { id: "seniors", label: "Seniors : garder son autonomie", rule: "personnes âgées isolées, vieillesse, garder son autonomie pour les courses, le médecin, la famille ; respectueux, jamais condescendant, n'invente aucune personne", hooks: [
    "Garder sa liberté, à tout âge.",
    "Ne plus attendre qu'on vienne vous chercher…",
    "Quand le permis devient compliqué, la vie ne s'arrête pas.",
    "Le marché du mardi, sans demander à personne.",
  ] },
];
export const THEME_IDS = THEMATIQUES.map(t => t.id);

/** Termes jamais publiés (consignes du fondateur) : Noël, Google, région parisienne, entrepôt, prix revendeur ou usine,
 * « la moins chère de France », numéro de téléphone, « STOP » ; vocabulaire de revendeur qui reçoit du stock (arrivage, conteneur,
 * « on reçoit les voitures ») ; fausse qualité de fabricant (« notre usine », « nous fabriquons »).
 * Positionnement : vente directe usine, en direct de l'usine, sans intermédiaire, sans concession. Renvoie la raison, ou null. */
export function bannedPublic(text: string): string | null {
  const t = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’ʼ]/g, "'").toLowerCase();
  if (/\bnoel\b/.test(t)) return "mention de Noël";
  if (/\bgoogle\b/.test(t)) return "mention de Google";
  if (/region parisienne|ile[- ]de[- ]france/.test(t)) return "mention de la région parisienne";
  if (/entrepot/.test(t)) return "mention d'un entrepôt";
  if (/\bstop\b/.test(t)) return "« STOP » interdit";
  if (/prix (revendeur|usine|fabricant|d'usine|sortie d'usine|pro\b|grossiste|d'achat)|tarif (revendeur|usine|d'usine|pro\b)/.test(t)) return "prix revendeur ou usine";
  if (/moins chere? de france|les? moins chers?\b/.test(t)) return "« le moins cher » non vérifiable";
  if (/(?:\+33|0033|\b0)\s*[1-9](?:[\s.-]*\d{2}){4}\b/.test(t)) return "numéro de téléphone";
  if (/arrivages?\b|conteneurs?\b|containers?\b|d[e]charg(e|es|er|ent|eons|ement|ements)\b|nouveaux? (lots?|stocks?)\b/.test(t)) return "vocabulaire de revendeur (arrivage, conteneur, déchargement) : dire « en direct de l'usine »";
  if (/\b(on|nous) (recoit|recevons|a recu|avons recu|vient de recevoir|venons de recevoir)\b[^.!?\n]{0,50}\b(voitures?|vehicules?|neodrive|stocks?|lots?|modeles?|camions?)\b/.test(t)
    || /\b(voitures?|vehicules?|neodrive)\b[^.!?\n]{0,25}\b(arrivent|sont arrivees|debarquent|recues)\b[^.!?\n]{0,25}\bpretes?\b/.test(t)
    || /\b(nos|les|des) (voitures|vehicules|neodrive) (arrivent|sont arrivees|debarquent)\b/.test(t)) return "« on reçoit les voitures » : dire « en direct de l'usine, sans intermédiaire »";
  if (/\b(nous sommes|on est|en tant que?)\s+(un |une |le |l')?(revendeur|distributeur|importateur|concessionnaire|grossiste)s?\b|\b(on|nous) import(e|ons)\b|\bimport direct\b|\bimportees?\b/.test(t)) return "vocabulaire d'importateur ou de revendeur : dire « vente directe usine »";
  if (/\bnos? (propres? )?usines?\b|\bnotre usine\b|\b(nous|on) (fabriqu|produi|construi|assembl)\w*|\b(nous sommes|on est) (le |les |un )?(fabricant|constructeur)s?\b|\bfabriquees? (par nous|chez nous)\b/.test(t)) return "NeoDrive n'est pas le fabricant : dire « en direct de l'usine », jamais « notre usine »";
  return null;
}

/** Montants en euros : « dès 3 990 € » (et « dès 4 789 € » pour le total), les frais réels NeoDrive (349 €, 450 à 890 €) et
 * les chiffres de comparaison nuancés (« souvent plus de 8 000 € »…). Pas de prix de modèle, pas de mensualité, rien d'autre. */
export function priceRule(text: string): string | null {
  const re = /(\S+\s+)?(\d[\d\s\u202f\u00a0.]*\d|\d)\s*(?:€|euros?\b)/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[2].replace(/[\s\u202f\u00a0.]/g, ""));
    const before = (m[1] || "").trim().toLowerCase();
    const at = m.index || 0;
    if (/€\s*\/\s*mois|par mois/i.test(text.slice(at, at + m[0].length + 10))) return "mensualité (financement) dans un texte public";
    if (n === 0) continue; // « 0 € d'acompte »
    if (n === 3990 || n === TOTAL_FROM) { if (before === "dès") continue; return `prix à écrire « dès ${fr(n)} € » (trouvé : ${m[0].trim()})`; }
    if (FEE_AMOUNTS.has(n)) continue;
    if (MARKET_AMOUNTS.has(n) && /(souvent|environ|plus de|autour de|en moyenne|au-dela de)/i.test(text.slice(Math.max(0, at - 40), at + (m[1] || "").length + 1).normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) continue;
    return `prix à écrire « ${PRICE_FROM} » (trouvé : ${m[0].trim()})`;
  }
  return null;
}

export const publicCheck = (...texts: string[]) => { const t = texts.join("\n"); return bannedPublic(t) || priceRule(t); };

/** Structure d'ouverture d'une accroche (3 premiers mots normalisés) : deux vidéos qui se suivent ne commencent pas pareil. */
const normWords = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
export const openingKey = (hook: string) => normWords(hook).slice(0, 3).join(" ");
/** Similarité de deux accroches (0 à 1, mots de plus de 3 lettres). */
export function hookSimilarity(a: string, b: string) {
  const A = new Set(normWords(a).filter(w => w.length > 3)), B = new Set(normWords(b).filter(w => w.length > 3));
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
/** Même ouverture (3 premiers mots) ou accroche trop proche. */
export const sameOpening = (a: string, b: string) => !!a && !!b && (openingKey(a) === openingKey(b) || hookSimilarity(a, b) > 0.5);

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
  { id: "curiosite", label: "Curiosité / phrase ambiguë", debate: false, how: "1re phrase ambiguë qui crée un manque et oblige à regarder la suite (ex. « Pourquoi personne ne vous dit le vrai prix ? », « Il y a un chiffre que les vendeurs oublient souvent… »), la réponse arrive plus loin dans la vidéo et elle est VRAIE : pas de piège, pas de promesse non tenue" },
  { id: "comparaison_choc", label: "Comparaison de prix surprenante", debate: true, how: "compare le prix à quelque chose d'inattendu (permis B, scooter + assurance, trottinette, smartphone haut de gamme, voiture d'occasion avec ses réparations, abonnement de transport) avec UNIQUEMENT les chiffres nuancés de la liste « Comparaisons » (« souvent », « environ », « plus de »), puis donne le prix « dès 3 990 € »" },
  { id: "prix_total", label: "Prix total vs marché", debate: false, how: "pour les acheteurs sérieux qui comparent : le prix TOTAL d'une NeoDrive neuve livrée et immatriculée (véhicule dès 3 990 € + carte grise et mise à la route 349 € + livraison 450 à 890 € selon la zone, soit dès 4 789 €) face à « en concession, souvent plus de 8 000 € hors frais de mise à la route » ; ton posé, factuel, vérifiable, aucune marque citée" },
  { id: "societe", label: "Sujet de société", debate: true, how: "part d'un sujet du quotidien (coût et attente du permis, ados dès 14 ans, seniors, campagne sans bus, prix du carburant, ZFE, parents taxis, budget serré) et montre en quoi la voiture sans permis répond ; respectueux, sans politique ni peur" },
];
export const FAMILY_IDS = HOOK_FAMILIES.map(f => f.id);
export const familyOf = (id: string | null | undefined) => HOOK_FAMILIES.find(f => f.id === id) || null;

/** Thèmes d'accroche (pour ne pas reprendre la même idée : prix, acompte, recharge, comparaison avec les concessions…). */
const THEMES: [string, RegExp][] = [
  ["prix", /€|\bprix\b|tarif|co[uû]te?\b|pas cher/i],
  ["acompte", /acompte|pa(y|i)e[rz]? (a|à) la livraison/i],
  ["recharge", /recharg|\bprise\b|220|borne|station/i],
  ["concession", /concession|interm[eé]diaire|vente directe|direct de l.usine/i],
  ["permis", /permis|14 ans|ados?\b|lyc[eé]e/i],
  ["livraison", /livr[eé]e?s?\b|livraison|chez (vous|toi)/i],
];
export const themesOf = (text: string) => THEMES.filter(([, re]) => re.test(text)).map(([k]) => k);

/** Phrases d'accroche « débat » autorisées entre guillemets (ce ne sont pas des citations de clients). */
export const DEBATE_QUOTE = /^(on m a dit|ils disent|tout le monde pense|tout le monde dit|c est un jouet|unpopular opinion|vous en pensez quoi|on me demande|on nous demande)/;
