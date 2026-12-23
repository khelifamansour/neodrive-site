/**
 * NeoDrive Academy : « Parcours 10 jours » des nouveaux commerciaux particuliers (parcours closer), affiché en haut de /academy.
 * Jour 1 : le module « Démarrage express » le matin, les premiers appels l’après-midi.
 * Jours 2 à 10 (10 jours ouvrés en tout) : 1 à 2 h chaque matin AVANT les appels ; un thème par jour, dans l’ordre du parcours
 * (il est verrouillé : un module s’ouvre quand le précédent est validé). Répétition espacée : le script du Démarrage express et
 * les techniques des jours précédents reviennent à J+1, J+2, J+4, J+7, J+9 (relecture, réécoute, QCM refait, exercices IA).
 * Semaines 3 et 4 : 30 à 60 minutes de révision par jour.
 * Les identifiants de scénario et de profil sont ceux de lib/academy-exercises.ts (vérifiés au chargement de la page) ;
 * les clés de modules sont celles de PARCOURS_TRACKS.closer (lib/academy.ts).
 * Ce fichier n’importe rien : `programmeDay` peut être utilisée côté serveur ou dans n’importe quelle page (espace équipe, « Ma journée »).
 * L’objectif d’appels est indicatif (à ajuster par le fondateur dans CALLS_TARGET).
 */
export type ProgrammeDay = {
  day: number;
  title: string;
  /** Techniques travaillées ce jour-là (elles reviennent d’un jour à l’autre). */
  focus: string[];
  /** Modules du parcours à lire ou écouter puis valider (clés), dans l’ordre. */
  modules: string[];
  /** Module(s) déjà vu(s) à réécouter en mode écoute (répétition espacée). */
  reecouter?: string[];
  /** Révision du jour : ce qu’on reprend des jours précédents. */
  revision: string[];
  /** Scénario du script corrigé par l’IA (SCRIPT_SCENARIOS). */
  script: string;
  /** Profil du jeu de rôle IA (ROLEPLAY_PROFILES). */
  roleplay: string;
  /** Exercices « ✍️ Mon script » du jour : le commercial écrit ses propres phrases (MON_SCRIPT_EXERCISES, lib/academy-mon-script.ts). */
  monScript?: string[];
  /** Objectif d’appels du jour, indicatif. */
  callsTarget: number;
  /** Conseil du jour. */
  tip: string;
};

/** Titres courts des modules cités dans le parcours (pour `programmeDay`, sans importer tout le contenu de l’Academy). */
export const PROGRAMME_MODULE_LABELS: Record<string, string> = {
  demarrage: "Démarrage express",
  bases: "Les bases de la vente",
  psychologie: "Psychologie du client",
  "commun-psychologie-vente": "Psychologie de la vente",
  ecoute: "Écoute active et émotions",
  closing: "Techniques de closing",
  "atelier-closing": "Atelier closing",
  mental: "Mental du closer",
  "commun-client-mecontent": "Client mécontent",
  "commun-savoir-etre": "Savoir-être et règlement",
  "commun-espace-equipe": "Où trouver, où noter",
  fondateur: "Enlever la peur (fondateur)",
  "commun-systeme": "Comment fonctionne NeoDrive",
  "commun-site": "Visite du site",
  "commun-marche": "Le marché",
  "commun-marche-vsp": "Le marché : histoire, concurrents, location",
  "commun-livraison-essentiel": "La livraison pour tous",
  "commun-confiance-droit": "Confiance, paiement et droit du client",
  decouvrir: "Découvrir NeoDrive",
  "parcours-client": "Le parcours du client",
  gamme: "La gamme et les prix",
  "commun-produit": "Le produit",
  loi: "Ce que dit la loi",
  "fondateur-valeur": "Prix, livraison, mensualités",
  paiement: "Paiement, financement et livraison",
  "commun-objections": "Objections (commun)",
  objections: "Répondre aux objections",
  appel: "Premier appel et confirmation ferme",
  securiser: "Sécuriser la vente",
};

const SCRIPT_LABELS: Record<string, string> = { senior: "retraitée prudente", parent: "père pressé", reflechir: "« je vais réfléchir »", arnaque: "client méfiant", confirmation: "confirmation ferme" };
const MON_SCRIPT_LABELS: Record<string, string> = { accroche: "mon accroche", leboncoin: "« Vous êtes où ? » (Leboncoin)", "moins-cher": "« Pourquoi moins cher ? »", reflechir: "« Je vais réfléchir »", closing: "mon closing" };
const ROLEPLAY_LABELS: Record<string, string> = { senior: "senior prudente", parent: "parent pressé", jeune: "jeune enthousiaste", mefiant: "client méfiant", comparateur: "comparateur rationnel" };

export const PARCOURS_10_JOURS: ProgrammeDay[] = [
  {
    day: 1,
    title: "Démarrage express, puis premiers appels l’après-midi",
    focus: ["Le script d’appel", "Les 3 objections", "Les 10 choses à ne jamais dire"],
    modules: ["demarrage"],
    revision: ["Relire à voix haute « Le discours qui fait 70 % de vos appels » juste avant le premier appel."],
    script: "senior",
    roleplay: "senior",
    monScript: ["accroche", "leboncoin"],
    callsTarget: 15,
    tip: "Le matin : le module et son QCM (30 à 40 min), puis un jeu de rôle, et écrivez dans « ✍️ Mon script » votre accroche et votre réponse à « Vous êtes où ? ». L’après-midi : appelez avec le script ouvert. Ce que vous ne savez pas : « je vérifie et je vous rappelle ».",
  },
  {
    day: 2,
    title: "La découverte : poser les questions et écouter",
    focus: ["Découverte en 3 questions", "Reformulation", "« Je vais réfléchir »"],
    modules: ["bases", "psychologie", "commun-psychologie-vente", "ecoute"],
    revision: ["Relire le script du Démarrage express (J+1).", "Révision du jour (bouton « Commencer ma révision »)."],
    script: "parent",
    roleplay: "parent",
    monScript: ["moins-cher"],
    callsTarget: 25,
    tip: "Aujourd’hui, à chaque appel : une question, puis vous vous taisez. Reformulez avant de présenter la Confort.",
  },
  {
    day: 3,
    title: "Le closing : amener le client à décider",
    focus: ["Closing", "Objection de prix", "« Je vais réfléchir »", "Client à crédit"],
    modules: ["closing", "atelier-closing"],
    reecouter: ["demarrage"],
    revision: ["Réécouter le Démarrage express (J+2).", "Révision du jour."],
    script: "reflechir",
    roleplay: "comparateur",
    monScript: ["reflechir", "closing"],
    callsTarget: 30,
    tip: "Dites les phrases de l’atelier à voix haute, plusieurs fois. À chaque appel, posez la question : « On vous réserve la Confort ? », puis silence.",
  },
  {
    day: 4,
    title: "Le mental, le client mécontent et le savoir-être",
    focus: ["Garder son calme", "« Je vais réfléchir »", "Closing"],
    modules: ["mental", "commun-client-mecontent", "commun-savoir-etre"],
    reecouter: ["atelier-closing"],
    revision: ["Réécouter l’Atelier closing (J+1).", "Révision du jour."],
    script: "reflechir",
    roleplay: "jeune",
    callsTarget: 30,
    tip: "Un « non » aujourd’hui est souvent un « pas encore » : chaque fiche finit par un résultat et une date de rappel.",
  },
  {
    day: 5,
    title: "Enlever la peur : l’entreprise et le système NeoDrive",
    focus: ["Peur de l’achat à distance", "Vente directe", "Closing"],
    modules: ["fondateur", "commun-systeme", "commun-site", "commun-confiance-droit"],
    revision: ["Refaire le QCM du Démarrage express (J+4).", "Révision du jour."],
    script: "arnaque",
    roleplay: "mefiant",
    monScript: ["leboncoin", "moins-cher"],
    callsTarget: 35,
    tip: "Face à la méfiance, on ne se vexe pas : on rassure avec un fait. « Vous ne payez qu’à la livraison, après l’avoir essayée. »",
  },
  {
    day: 6,
    title: "Le marché, la concurrence et le parcours du client",
    focus: ["Comparaison avec la concurrence", "Objection de prix", "Peur de l’achat à distance"],
    modules: ["commun-marche", "commun-marche-vsp", "commun-livraison-essentiel", "decouvrir", "parcours-client"],
    reecouter: ["closing"],
    revision: ["Réécouter Techniques de closing (J+3).", "Révision du jour."],
    script: "parent",
    roleplay: "comparateur",
    callsTarget: 35,
    tip: "Quand le client cite une autre marque : des faits, jamais de critique, puis retour à notre total livré.",
  },
  {
    day: 7,
    title: "La gamme, le produit et la loi",
    focus: ["Orienter vers la Confort", "Le total livré", "Objection de prix"],
    modules: ["gamme", "commun-produit", "loi"],
    revision: ["Relire le script du Démarrage express (J+6).", "Révision du jour."],
    script: "senior",
    roleplay: "jeune",
    callsTarget: 40,
    tip: "Connaissez le total de la Confort par cœur : 6 490 € partout en France métropolitaine (5 990 € + 350 € + 150 €). Un total donné tôt rassure.",
  },
  {
    day: 8,
    title: "Le prix, le paiement et le financement",
    focus: ["Client à crédit", "Objection de prix", "Paiement à la livraison"],
    modules: ["fondateur-valeur", "paiement"],
    reecouter: ["atelier-closing"],
    revision: ["Réécouter l’Atelier closing (J+4).", "Révision du jour."],
    script: "reflechir",
    roleplay: "parent",
    callsTarget: 40,
    tip: "Le client à crédit : demander tôt « comptant ou financement ? ». Il fait lui-même sa demande à la Macif via la page Financement ; on ne promet jamais l’accord ; sans accord, pas de livraison.",
  },
  {
    day: 9,
    title: "Toutes les objections",
    focus: ["Objection de prix", "« Je vais réfléchir »", "Peur de l’achat à distance", "Client à crédit"],
    modules: ["commun-objections", "objections"],
    reecouter: ["fondateur"],
    revision: ["Réécouter Enlever la peur (J+4).", "Révision du jour."],
    script: "arnaque",
    roleplay: "comparateur",
    monScript: ["accroche", "leboncoin", "moins-cher", "reflechir", "closing"],
    callsTarget: 40,
    tip: "Gardez l’Argumentaire ouvert pendant vos appels. Après chaque objection traitée : une question de closing.",
  },
  {
    day: 10,
    title: "Le premier appel complet, la confirmation ferme et sécuriser la vente",
    focus: ["Confirmation ferme", "Closing", "Le script complet"],
    modules: ["appel", "securiser"],
    reecouter: ["demarrage"],
    revision: ["Réécouter le Démarrage express et refaire son QCM (J+9).", "Révision du jour."],
    script: "confirmation",
    roleplay: "senior",
    callsTarget: 40,
    tip: "Trois « oui » clairs avant toute livraison : le modèle et le total, la présence et le paiement, le virement instantané prêt. Une hésitation = un rappel daté.",
  },
];

/** La routine du matin, répétée chaque jour (jours 2 à 10). */
export const MORNING_ROUTINE: string[] = [
  "Révision du jour : les questions qui reviennent aujourd’hui (bouton « Commencer ma révision »), puis la relecture ou la réécoute prévue.",
  "Le thème du jour : lire ou écouter les modules, puis valider leur QCM.",
  "Un exercice : le script corrigé par l’IA ou le jeu de rôle du jour (10 à 15 minutes), et « ✍️ Mon script » quand il est prévu : vous écrivez vos propres phrases, puis vous les améliorez après vos appels.",
  "Puis les appels : dans l’espace équipe, copiez le numéro du client, appelez-le depuis QuickTalk, et faites le compte-rendu sur sa fiche juste après l’appel.",
];

/** Semaines 3 et 4 (après les 10 premiers jours ouvrés). */
export const LATER_WEEKS: string[] = [
  "30 à 60 minutes de révision par jour, toujours le matin avant les appels.",
  "La révision du jour, tous les jours, jusqu’à ce que la file soit vide.",
  "Un jeu de rôle ou un script corrigé par l’IA chaque jour, en changeant de profil client.",
  "Les modules restants du parcours : le suivi des clients, l’écrit, d’où viennent nos clients, le CRM pas à pas, les outils, le SAV, l’administratif.",
  "Une fois par semaine : réécouter le Démarrage express, Techniques de closing et l’Atelier closing en mode écoute.",
];

/** Objectif d’appels indicatif après le jour 10. */
const LATER_CALLS_TARGET = 40;

/**
 * Le programme d’un jour de formation, pour l’affichage court (« Ma journée » dans l’espace équipe).
 * `n` = numéro du jour ouvré depuis l’arrivée (1 = premier jour). Moins de 1 ou invalide → jour 1 ; au-delà de 10 → révision quotidienne.
 * Fonction pure : aucune lecture de stockage, aucune date.
 */
export function programmeDay(n: number): { day: number; title: string; training: string[]; callsTarget: number } {
  const day = Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1;
  const d = PARCOURS_10_JOURS.find(x => x.day === day);
  if (d) {
    const mods = d.modules.map(k => PROGRAMME_MODULE_LABELS[k] || k).join(", ");
    return {
      day,
      title: `Jour ${day} · ${d.title}`,
      training: [
        `${day === 1 ? "Ce matin" : "Lire ou écouter"} : ${mods} (puis le QCM)`,
        ...d.revision,
        ...(d.reecouter?.length && !d.revision.some(r => r.startsWith("Réécouter")) ? [`Réécouter : ${d.reecouter.map(k => PROGRAMME_MODULE_LABELS[k] || k).join(", ")}`] : []),
        ...(day === 1 ? ["Cet après-midi : premiers appels, le script du Démarrage express ouvert à côté de vous"] : []),
        ...(d.monScript?.length ? [`✍️ Mon script, à écrire avec vos mots : ${d.monScript.map(k => MON_SCRIPT_LABELS[k] || k).join(", ")}`] : []),
        `Script IA : ${SCRIPT_LABELS[d.script] || d.script} · Jeu de rôle IA : ${ROLEPLAY_LABELS[d.roleplay] || d.roleplay}`,
      ],
      callsTarget: d.callsTarget,
    };
  }
  return {
    day,
    title: day <= 20 ? `Jour ${day} · Semaines 3 et 4 : révision quotidienne` : `Jour ${day} · Révision quotidienne`,
    training: [
      "Révision du jour (30 à 60 minutes, avant les appels)",
      "Un jeu de rôle ou un script corrigé par l’IA, en changeant de profil client",
      "Le module suivant du parcours, s’il en reste",
    ],
    callsTarget: LATER_CALLS_TARGET,
  };
}
