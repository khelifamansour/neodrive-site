/**
 * NeoDrive Academy : « Programme de la semaine » des nouveaux commerciaux particuliers (parcours closer), affiché en haut de /academy.
 * Jours 1 à 5 : 1 à 2 h chaque matin AVANT les appels. Les mêmes techniques reviennent volontairement plusieurs jours de suite
 * (objections de prix, « je vais réfléchir », closing, client à crédit, peur de l’arnaque) pour qu’elles s’ancrent.
 * Les modules suivent l’ordre du parcours (il est verrouillé : un module s’ouvre quand le précédent est validé).
 * Les exercices IA (script corrigé, jeu de rôle) ne sont pas verrouillés : ils servent à répéter chaque jour.
 * Les identifiants de scénario et de profil sont ceux de lib/academy-exercises.ts (vérifiés au chargement de la page).
 */
export type ProgrammeDay = {
  day: number;
  title: string;
  /** Techniques travaillées ce jour-là (répétées d’un jour à l’autre). */
  focus: string[];
  /** Modules du parcours à lire ou écouter (clés), dans l’ordre. */
  modules: string[];
  /** Module(s) déjà vu(s) à réécouter en mode écoute pour la répétition. */
  reecouter?: string[];
  /** Scénario du script corrigé par l’IA (SCRIPT_SCENARIOS). */
  script: string;
  /** Profil du jeu de rôle IA (ROLEPLAY_PROFILES). */
  roleplay: string;
  /** Conseil du jour. */
  tip: string;
};

export const PROGRAMME_WEEK: ProgrammeDay[] = [
  {
    day: 1,
    title: "Les bases de la vente et l’écoute",
    focus: ["Objection de prix", "« Je vais réfléchir »"],
    modules: ["bases", "psychologie", "commun-psychologie-vente", "ecoute"],
    script: "reflechir",
    roleplay: "comparateur",
    tip: "Aujourd’hui, apprenez à écouter : posez une question, puis taisez-vous. Gardez l’Argumentaire ouvert pendant vos appels.",
  },
  {
    day: 2,
    title: "Le closing et l’atelier voiture sans permis",
    focus: ["Closing", "Objection de prix", "Client à crédit", "« Je vais réfléchir »"],
    modules: ["closing", "atelier-closing", "mental"],
    script: "parent",
    roleplay: "parent",
    tip: "Dites les phrases de l’atelier à voix haute, plusieurs fois. Le jour où le client les entend, elles doivent sortir toutes seules.",
  },
  {
    day: 3,
    title: "Le client mécontent, le savoir-être et le système NeoDrive",
    focus: ["Peur de l’arnaque", "Closing", "« Je vais réfléchir »"],
    modules: ["commun-client-mecontent", "commun-savoir-etre", "fondateur", "commun-systeme", "commun-site"],
    reecouter: ["atelier-closing"],
    script: "arnaque",
    roleplay: "mefiant",
    tip: "Face à la méfiance : on ne se vexe pas, on rassure avec un fait. « Vous ne payez qu’à la livraison, après l’avoir essayée. »",
  },
  {
    day: 4,
    title: "Le marché, le client, la gamme et la loi",
    focus: ["Objection de prix", "Peur de l’arnaque", "Client à crédit"],
    modules: ["commun-marche", "decouvrir", "parcours-client", "gamme", "commun-produit", "loi"],
    reecouter: ["atelier-closing"],
    script: "senior",
    roleplay: "senior",
    tip: "Connaissez les totaux par cœur : 5 789 €, 6 029 €, 6 129 €, 6 229 € selon la zone. Un total donné tôt rassure.",
  },
  {
    day: 5,
    title: "Prix, paiement, financement et objections",
    focus: ["Client à crédit", "Objection de prix", "« Je vais réfléchir »", "Closing", "Peur de l’arnaque"],
    modules: ["fondateur-valeur", "paiement", "commun-objections", "objections"],
    reecouter: ["closing", "atelier-closing"],
    script: "confirmation",
    roleplay: "comparateur",
    tip: "Le client à crédit : demander tôt « comptant ou financement ? », il fait sa demande à la Macif via /financement, on ne promet jamais l’accord, sans accord pas de livraison.",
  },
];

/** La routine du matin, répétée chaque jour. */
export const MORNING_ROUTINE: string[] = [
  "Révision du jour : les questions qui reviennent aujourd’hui (bouton « Commencer ma révision »), puis le QCM du module du jour.",
  "Un exercice : le script corrigé par l’IA ou le jeu de rôle du jour (10 à 15 minutes).",
  "Puis les appels : dans l’espace équipe, copiez le numéro du client, appelez-le sur QuickTalk, et écrivez le compte-rendu sur sa fiche juste après l’appel.",
];

/** Semaines 2 à 4. */
export const LATER_WEEKS: string[] = [
  "30 à 60 minutes par jour, toujours le matin avant les appels.",
  "La révision du jour, tous les jours, jusqu’à ce que la file soit vide.",
  "Un jeu de rôle ou un script corrigé par l’IA chaque jour, en changeant de profil client.",
  "Les modules restants du parcours (le premier appel, sécuriser la vente, le suivi, l’écrit, les sources, le CRM, les outils, le SAV…).",
  "Une fois par semaine : réécouter « Techniques de closing » et « Atelier closing » en mode écoute.",
];
