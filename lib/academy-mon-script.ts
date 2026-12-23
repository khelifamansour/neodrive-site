/**
 * NeoDrive Academy : « ✍️ Mon script ». Le commercial écrit SES propres phrases, avec ses mots, pour chaque moment clé de l’appel.
 * Chaque texte est enregistré côté serveur (tables team_scripts et team_script_versions, supabase/sql/2026-12-15-academy-mon-script.sql),
 * il peut le rouvrir, le modifier et l’améliorer, et le faire corriger par l’IA (app/api/academy/scripts/route.ts).
 * Ce fichier n’importe rien : il est partagé par la page /academy et l’API.
 * Aucune donnée client : ce sont des textes d’entraînement.
 */

export type MonScriptExercise = {
  key: string;
  title: string;
  /** Ce qu’il faut écrire. */
  consigne: string;
  /** Ce que le texte doit contenir (repères, pas un texte à recopier). */
  reperes: string[];
  placeholder: string;
  /** Jour du Parcours 10 jours (ou des premiers jours du parcours) où l’exercice est proposé. */
  day: number;
  /** Parcours qui voient l’exercice (commercial particuliers « closer » par défaut). */
  tracks?: ("closer" | "pros" | "support" | "logistique")[];
};

/** true si l’exercice est proposé à ce parcours (closer par défaut). */
export const monScriptForTrack = (e: MonScriptExercise, track: string) => (e.tracks || ["closer"]).includes(track as "closer");

export const MON_SCRIPT_MIN_CHARS = 40;
export const MON_SCRIPT_MAX_CHARS = 4000;
/** Versions gardées dans l’historique d’un texte (les plus récentes). */
export const MON_SCRIPT_HISTORY = 20;

export const MON_SCRIPT_EXERCISES: MonScriptExercise[] = [
  {
    key: "accroche",
    title: "Mon accroche : les 30 premières secondes de l’appel",
    consigne: "Écrivez, avec vos mots, comment vous ouvrez l’appel : vous vous présentez, vous rappelez pourquoi vous appelez, vous demandez si le client a deux minutes, puis vous annoncez vos questions.",
    reperes: ["Bonjour + le nom du client + votre prénom + NeoDrive", "Pourquoi vous appelez (sa demande, son annonce Leboncoin, le site)", "« Vous avez deux minutes ? »", "Annoncer les questions et le prix exact livré chez lui", "Ton chaleureux, vouvoiement, phrases courtes"],
    placeholder: "« Bonjour Madame …, je suis [votre prénom], conseiller chez NeoDrive… »",
    day: 1,
    tracks: ["closer", "pros", "support", "logistique"],
  },
  {
    key: "leboncoin",
    title: "« Vous êtes où ? La voiture est à [ville] sur Leboncoin ? »",
    consigne: "Le client a vu une de nos annonces Leboncoin dans sa ville et croit que la voiture s’y trouve, ou il demande pourquoi il y a autant d’annonces. Écrivez votre réponse, puis la question qui relance l’appel.",
    reperes: ["Accueillir la question calmement (« Bonne question », « Je comprends »)", "Nous publions une annonce dans chaque ville parce que nous livrons à domicile, partout en France", "NeoDrive est une marque toulousaine, nationale", "La voiture arrive sur une remorque jusqu’à sa porte, le prix est le même partout en France métropolitaine", "Paiement par virement instantané à la livraison, après l’avoir vue et essayée", "Une question pour continuer (département, total exact, trajets)"],
    placeholder: "« Bonne question, beaucoup de clients me la posent… »",
    day: 1,
    tracks: ["closer", "pros", "support", "logistique"],
  },
  {
    key: "moins-cher",
    title: "« Pourquoi vous êtes moins chers ? »",
    consigne: "Le client se méfie d’un prix aussi bas. Écrivez une réponse calme et sûre de vous : pourquoi notre prix est juste, sans jamais donner l’impression que c’est « bas de gamme ».",
    reperes: ["Pas d’intermédiaire, pas de concession ni de garage entre la marque et lui", "Vente directe de la marque au particulier, première main", "Tout est optimisé, nous travaillons sur le volume plutôt que sur la marge", "La voiture est neuve, garantie 2 ans, dès 3 990 €", "Ton rassurant et fier, jamais « pas cher » ou « bas de gamme »", "Une question de closing pour finir"],
    placeholder: "« C’est une très bonne question, et la réponse est simple… »",
    day: 2,
    tracks: ["closer", "pros", "support", "logistique"],
  },
  {
    key: "reflechir",
    title: "« Je vais réfléchir »",
    consigne: "Écrivez comment vous trouvez le vrai frein derrière « je vais réfléchir », puis comment vous terminez l’appel : une réservation ou un rappel daté.",
    reperes: ["Respecter la décision (« Bien sûr, c’est une décision importante »)", "Une question pour trouver le vrai frein (prix, paiement, délai, confiance)", "Traiter ce frein avec un fait", "Proposer la réservation gratuite, ou un rappel avec un jour et une heure"],
    placeholder: "« Bien sûr, c’est une décision importante… »",
    day: 3,
    tracks: ["closer", "pros", "support", "logistique"],
  },
  {
    key: "closing",
    title: "Mon closing : la prise de réservation",
    consigne: "Écrivez la fin de votre appel : la question test, le récapitulatif (modèle, usage, total livré, paiement à la livraison), la demande claire de réservation, puis ce que vous dites après le « oui ».",
    reperes: ["Question test : « À ce stade, qu’est-ce que vous en pensez ? »", "Récapitulatif : la Confort, ses trajets, le total livré carte grise comprise, livrée en 1 à 4 semaines", "Virement instantané à la livraison, aucun acompte", "La demande : « On vous réserve la Confort ? », puis silence", "Après le oui : réservation gratuite, lien envoyé, il signe lui-même"],
    placeholder: "« À ce stade, qu’est-ce que vous en pensez ? … »",
    day: 3,
    tracks: ["closer", "pros", "support", "logistique"],
  },
  {
    key: "strategie-pros",
    title: "✍️ Ma stratégie pros : catégories, critères, régions, méthode",
    consigne: "Texte INTERNE (pas un discours au client) pour le commercial pros et revendeurs. Écrivez votre propre stratégie d’ouverture de comptes revendeurs : quelles catégories de prospects vous appelez en premier et pourquoi, vos critères de choix, vos régions prioritaires, et votre méthode de la semaine (appels, e-mails, relances, suivi dans /prospection). Ajoutez vos arguments pour le gérant : fiabilité et simplicité, pièces détachées disponibles et achetables par lots, enlèvement gratuit au dépôt ou livraison par notre transporteur, marge confortable, formation à la méthode Leboncoin, besoin de mobilité du quotidien. Chez les professionnels, l’acompte de 30 % à la commande est normal ; il ne s’applique jamais aux particuliers.",
    reperes: ["Les catégories : magasins de mobilité électrique en priorité, garages multimarques au cas par cas, revendeurs spécialisés en voitures sans permis (surtout thermiques) avec prudence ; jamais les revendeurs liés à Aixam, Ligier, Microcar, Chatenet, Voltango…",
      "Les arguments revendeur : fiabilité et simplicité, pièces disponibles par lots, livraisons par lot (enlèvement gratuit au dépôt ou notre transporteur), marge confortable, formation Leboncoin, vrai besoin de mobilité", "Les critères : bons avis Google, entreprise solide et ancienne, gérant motivé pour développer la voiture sans permis", "Les régions : Bretagne (Brest), Alsace (Strasbourg), Occitanie et Nouvelle-Aquitaine, PACA (Toulon, Marseille), Normandie", "La méthode : environ 50 appels par jour, e-mails et relances depuis /prospection, suivi sur plusieurs semaines, devis validé par le fondateur", "Le repère : environ 3 comptes ouverts par mois (repère, pas quota)", "Jamais de prix revendeur à un particulier ; vocabulaire : « marque toulousaine », jamais importation ni usine"],
    placeholder: "« Cette semaine, je commence par les magasins de mobilité électrique en Bretagne… »",
    day: 6,
    tracks: ["pros"],
  },
];

export const monScriptExercise = (key: unknown) => MON_SCRIPT_EXERCISES.find(e => e.key === key) || null;

/**
 * Mots et tournures interdits avec le client (règles du fondateur). Vérification simple, faite sur la page (en direct)
 * et par l’API (ajoutée à la correction de l’IA). L’IA, elle, vérifie aussi le sens (acompte demandé, chiffre inventé…).
 */
export const MON_SCRIPT_FORBIDDEN: { re: RegExp; label: string; fix: string }[] = [
  { re: /\bimport(ation|ations|é|ée|és|ées|er|ons|e|ateur|ateurs)?\b/i, label: "« importation » / « import »", fix: "Dites « marque toulousaine » ; jamais d’origine ni d’importation." },
  { re: /\bchin(e|ois|oise|oises)\b/i, label: "« Chine »", fix: "Aucun pays : « NeoDrive est une marque toulousaine »." },
  { re: /\busines?\b/i, label: "« usine »", fix: "Dites « vente directe de la marque au particulier, sans intermédiaire »." },
  { re: /\bentrep[oô]ts?\b/i, label: "« entrepôt »", fix: "Dites « votre voiture est en préparation »." },
  { re: /\boccasions?\b/i, label: "« occasion »", fix: "Nos voitures sont neuves : « vous êtes le premier propriétaire »." },
  { re: /fabriqu\w*\s+en\s+france/i, label: "« fabriquée en France »", fix: "Dites « marque toulousaine », et c’est tout." },
  { re: /\bfabricant\b|\bnous\s+fabriquons\b|\bon\s+fabrique\b|\bnous\s+produisons\b/i, label: "NeoDrive présentée comme fabricant", fix: "Dites « vente directe de la marque au particulier, sans intermédiaire, première main »." },
  { re: /tout\s+se\s+fait\s+[àa]\s+distance/i, label: "« tout se fait à distance »", fix: "Dites plutôt : « nous livrons jusqu’à votre porte, vous la voyez et l’essayez avant de payer »." },
  { re: /comme\s+convenu/i, label: "« comme convenu »", fix: "Reformulez simplement, sans cette formule." },
  { re: /\bpardon\b/i, label: "« pardon »", fix: "Dites « excusez-moi » ou reformulez." },
  { re: /\b50\s?km\b/i, label: "« 50 km »", fix: "L’autonomie se dit « jusqu’à 70 km »." },
];

export function forbiddenWords(text: string): { label: string; fix: string }[] {
  return MON_SCRIPT_FORBIDDEN.filter(f => f.re.test(text)).map(({ label, fix }) => ({ label, fix }));
}
