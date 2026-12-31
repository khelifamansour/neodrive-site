/**
 * Organisation de l'équipe validée par le fondateur (15/12) : circuits particuliers et pros, mission par rôle,
 * passations (« ➡️ Passer à… ») et agenda conseillé de « Ma journée ». Données pures : utilisable côté client et serveur.
 * Prestataires indépendants : l'agenda est une organisation conseillée, jamais des horaires imposés.
 *
 * Circuit particuliers : nouveau client → Adam (attribution automatique) → réservation au comptant ;
 *   hésite / attend son crédit / a réservé → Sandra (suivi jusqu'à la livraison, avis Google, ambassadeurs) ;
 *   Sandra : publicité (Leboncoin, presse, analyse Meta hebdomadaire), livraisons avec Djina.
 *   Jusqu'à l'arrivée de Sandra (1er janvier 2027) : Adam confirme lui-même ses réservations, Djina publie les annonces Leboncoin.
 * Circuit pros : Djina cherche et qualifie (/prospection) → Chakib ouvre les comptes revendeurs (catalogue pro, offre, acompte 30 %)
 *   et suit les réassorts ; Djina organise l'enlèvement / la livraison des lots.
 * Tout le monde : une fois le travail du jour fait, ses anciens contacts.
 */

/** Raisons d'une passation de fiche client, et rôle proposé par défaut comme destinataire. */
export const TRANSFER_REASONS = {
  hesite: { label: "Hésite / attend son crédit", role: "support" },
  reserve: { label: "A réservé : suivi jusqu'à la livraison", role: "support" },
  achat: { label: "Veut acheter", role: "closer" },
  autre: { label: "Autre", role: null },
} as const;
export type TransferReason = keyof typeof TRANSFER_REASONS;
export const isTransferReason = (r: unknown): r is TransferReason => typeof r === "string" && r in TRANSFER_REASONS;

export type AgendaItem = { h: string; t: string; d: string };
export type RoleDay = { title: string; mission: string[]; receive: string[]; give: string[]; agenda: AgendaItem[]; oldContacts: string; note?: string };
/** supportFrom : date d'arrivée du service client si elle est dans le futur (AAAA-MM-JJ), sinon null. prosWeek1 : première semaine du commercial pros. */
export type RoleOpts = { supportFrom: string | null; prosWeek1: boolean; learnWeek?: boolean };

const CR: AgendaItem = { h: "17 h 30 – 18 h", t: "📝 Compte rendu de prestation", d: "5 minutes dans « 💬 Messages et rapports » : ce que vous avez fait, vos objectifs pour demain, ce que vous voulez améliorer." };
const dfr = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** Semaine d'apprentissage (5 premiers jours ouvrés, règle fondateur 15/12) : le matin une petite formation, l'après-midi des appels pour s'entraîner. */
const LEARN_AGENDA: AgendaItem[] = [
  { h: "9 h – 12 h 30", t: "🎓 Formation du matin", d: "Le premier jour, commencez par « 🎯 Exercices guidés dans l'outil » (environ 20 minutes) : des extraits de votre espace où vous cliquez et où le système vous corrige. Ensuite les modules du jour sur la NeoDrive Academy, un exercice « ✍️ Mon script » et une simulation d'appel avec l'IA." },
  { h: "14 h – 14 h 30", t: "🆕 Nouveaux et reçus", d: "Filtres « 🎯 À appeler maintenant », « 🆕 Arrivés » et « 📥 Reçues » : un client qui vient d'appeler ou de demander ne doit pas attendre." },
  { h: "14 h 30 – 17 h 30", t: "📞 Appels pour s'entraîner", d: "Vos anciens contacts (ordre « Les plus anciens d'abord ») : appliquez ce que vous avez appris le matin. Un commentaire après chaque appel. Les particuliers : jamais entre 13 h et 14 h." },
  CR,
];
/** Conseiller particuliers (mardi au samedi, 10 h – 13 h et 14 h – 19 h, décision 15/12 : une vraie heure de pause, rattrapée le soir) : la pause tombe pendant l'heure sans appel (13 h – 14 h), le soir sert aux rappels. */
const CR_CLOSER: AgendaItem = { h: "18 h 30 – 19 h", t: CR.t, d: CR.d };
const PAUSE_CLOSER: AgendaItem = { h: "13 h – 14 h", t: "🍽 Pause", d: "Une heure : cuisiner, manger, se changer les idées (et pas d'appel aux particuliers entre 13 h et 14 h)." };
const LEARN_AGENDA_CLOSER: AgendaItem[] = [
  { h: "10 h – 13 h", t: "🎓 Formation du matin", d: LEARN_AGENDA[0].d },
  PAUSE_CLOSER,
  { h: "14 h – 14 h 30", t: LEARN_AGENDA[1].t, d: LEARN_AGENDA[1].d },
  { h: "14 h 30 – 18 h 30", t: LEARN_AGENDA[2].t, d: LEARN_AGENDA[2].d },
  CR_CLOSER,
];
const SATURDAY_NOTE = "Le samedi : uniquement les clients qui ont demandé à être appelés (nouveaux, reçus, rappels demandés) ; pas d'anciens contacts.";
const LEARN_NOTE = "Cette semaine, l'objectif est d'apprendre : formation le matin, appels pour s'entraîner l'après-midi. Même organisation chaque jour de la semaine.";

/** Autres rôles (lundi au vendredi, 9 h – 12 h 30 et 13 h 30 – 18 h, décision 15/12) : une heure de pause, puis une demi-heure calme avant l'après-midi. */
function dayHours(agenda: AgendaItem[]): AgendaItem[] {
  const out = [...agenda];
  const i = out.findIndex(a => Number(a.h.match(/^(\d+)/)?.[1]) >= 13);
  out.splice(i < 0 ? out.length : i, 0, { h: "12 h 30 – 13 h 30", t: "🍽 Pause", d: "Une heure : cuisiner, manger, se changer les idées." }, { h: "13 h 30 – 14 h", t: "🎓 Academy ou préparation", d: "Un module de la NeoDrive Academy, ou relire les dossiers de l'après-midi." });
  return out;
}

export function roleDay(role: string, o: RoleOpts): RoleDay | null {
  const d0 = roleDayBase(role, o);
  const d = d0 && role !== "closer" ? { ...d0, agenda: dayHours(d0.agenda) } : d0;
  if (!d || !o.learnWeek || role === "pros") return d;
  return { ...d, title: `Semaine d'apprentissage · ${d.title}`, agenda: role === "closer" ? LEARN_AGENDA_CLOSER : dayHours(LEARN_AGENDA), note: d.note ? `${LEARN_NOTE} ${d.note}` : LEARN_NOTE };
}

function roleDayBase(role: string, o: RoleOpts): RoleDay | null {
  const before = Boolean(o.supportFrom);
  const arrive = o.supportFrom ? `Le service client arrive le ${dfr(o.supportFrom)}` : "";

  if (role === "closer") return {
    title: "Conseiller particuliers : rappeler vite et conclure",
    mission: [
      "Rappeler très vite chaque nouveau client : les demandes vous sont attribuées automatiquement, c'est dans les premières heures que la vente se joue.",
      "Conclure une réservation au comptant, puis faire la confirmation ferme (les 3 questions sur la fiche).",
      before ? `${arrive} : d'ici là, vous faites vous-même la confirmation ferme et le suivi de vos réservations.` : "Passer au service client les clients qui hésitent, attendent leur crédit ou ont réservé : il les suit jusqu'à la livraison.",
      "Reprendre en priorité les fiches « 📥 Reçues » : clients Leboncoin ou contacts de l'équipe qui veulent acheter.",
    ],
    receive: [
      before ? "La logistique (annonces Leboncoin) : les clients qui veulent acheter → filtre « 📥 Reçues »." : "Le service client (annonces Leboncoin) : les clients qui veulent acheter → filtre « 📥 Reçues ».",
      "Le commercial pros ou la logistique : un particulier rencontré pendant leurs appels.",
    ],
    give: before
      ? [`Au service client, à partir de son arrivée (${dfr(o.supportFrom!)}) : « hésite / attend son crédit » et « a réservé ». D'ici là, gardez la fiche.`]
      : ["Au service client (➡️ Passer à…) : « hésite / attend son crédit » et « a réservé : suivi jusqu'à la livraison », avec une note claire."],
    agenda: [
      { h: "10 h – 10 h 30", t: "🆕 Nouveaux et reçus d'abord", d: "Filtres « 🆕 Arrivés » puis « 📥 Reçues » : rappelez vite ceux qui viennent de demander." },
      { h: "10 h 30 – 13 h", t: "📞 Appels", d: "Ordre « 🔀 Mélange récents + anciens »." },
      PAUSE_CLOSER,
      { h: "14 h – 14 h 30", t: "🎓 Formation", d: "Le module du jour sur la NeoDrive Academy, puis un exercice « ✍️ Mon script »." },
      { h: "14 h 30 – 18 h 30", t: before ? "📞 Rappels, confirmations et appels" : "📞 Rappels et appels", d: before ? "« ⏰ À rappeler », puis la confirmation ferme de vos réservations du jour, puis reprise du mélange." : "« ⏰ À rappeler », puis reprise du mélange. Les réservés et les hésitants : ➡️ au service client." },
      CR_CLOSER,
    ],
    oldContacts: "Nouveaux, reçus et rappels du jour faits ? Vos anciens contacts : filtre « Tous », ordre « Les plus anciens d'abord ».",
    note: SATURDAY_NOTE,
  };

  if (role === "pros") return o.prosWeek1 ? {
    title: "Commercial pros · semaine 1 : formation et pratique sur les particuliers",
    mission: [
      "Suivre le parcours de formation sur la NeoDrive Academy (produit, vente, puis « Ce qui compte pour un revendeur »).",
      "Pratiquer la vente aux particuliers sur vos anciens contacts (onglet « Mes clients ») : c'est la meilleure façon de connaître le produit et les objections.",
      "Préparer la suite : lire votre liste /prospection et les prospects « qualifié par la logistique ».",
      "Un particulier qui veut acheter : ➡️ Passer au conseiller vente (« veut acheter »), ou réservez vous-même si vous êtes à l'aise.",
    ],
    receive: ["La logistique : les prospects pros qualifiés (avis Google, ancienneté, décideur, intérêt), en tête de votre liste /prospection."],
    give: ["Au conseiller vente : un particulier qui veut acheter (➡️ Passer à… « veut acheter »)."],
    agenda: [
      { h: "9 h – 10 h 30", t: "🎓 Formation", d: "Le module du jour sur la NeoDrive Academy." },
      { h: "10 h 30 – 12 h 30", t: "📞 Pratique : anciens contacts particuliers", d: "Onglet « Mes clients », ordre « Les plus anciens d'abord ». Un commentaire après chaque appel." },
      { h: "14 h – 15 h", t: "🎓 Formation pros", d: "Offre revendeur, catalogue pro, script du premier appel revendeur." },
      { h: "15 h – 17 h 30", t: "📞 Pratique et premiers prospects", d: "Anciens contacts, puis lecture des prospects qualifiés par la logistique dans /prospection." },
      CR,
    ],
    oldContacts: "Votre journée de pratique est faite ? Continuez vos anciens contacts particuliers : chaque appel compte pour la formation.",
  } : {
    title: "Commercial pros : ouvrir et suivre les comptes revendeurs",
    mission: [
      "Appeler d'abord les prospects « qualifié par la logistique » en tête de votre liste /prospection, puis les autres.",
      "Ouvrir des comptes revendeurs : catalogue pro, offre par lot, acompte de 30 % à la commande.",
      "Suivre les revendeurs déjà clients : réassort, nouvelles commandes, questions SAV.",
      "Dès qu'une commande est signée (acompte reçu) : prévenir la logistique pour l'enlèvement ou la livraison du lot.",
    ],
    receive: ["La logistique : les prospects pros qualifiés (avis Google, ancienneté, décideur, intérêt) → tag « qualifié par la logistique » dans /prospection."],
    give: ["À la logistique : l'enlèvement / la livraison de chaque lot commandé.", "Au conseiller vente : un particulier qui veut acheter (➡️ Passer à… « veut acheter »)."],
    agenda: [
      { h: "9 h – 9 h 30", t: "🗂 Préparation", d: "Liste de la semaine /prospection : prospects qualifiés et rappels du jour." },
      { h: "9 h 30 – 12 h 30", t: "📞 Appels revendeurs", d: "Les qualifiés par la logistique d'abord, puis les nouveaux. Résultat et note après chaque appel." },
      { h: "14 h – 15 h 30", t: "🤝 Revendeurs clients", d: "Réassort, devis, acomptes, point avec la logistique sur les lots à livrer." },
      { h: "15 h 30 – 17 h 30", t: "✉️ Relances et e-mails", d: "Présentations et relances (une seule, 5 jours après)." },
      CR,
    ],
    oldContacts: "Liste du jour terminée ? Vos anciens contacts (onglet « Mes clients ») : un particulier intéressé → réservez ou passez-le au conseiller vente.",
  };

  if (role === "support") return {
    title: "Coordinatrice générale — relation client de A à Z",
    note: "Votre parcours (décision du fondateur, 16/12) : le premier mois, votre travail est surtout la relation client, de la vente jusqu'à l'après-livraison. Ensuite viennent la relation avec l'équipe et les RH : objectifs de chacun, suivi de ce qui a été fait, recrutements, imprévus. Point chaque semaine avec Mansour.",
    mission: [
      "Reprendre chaque client dès que le conseiller vente ou le commercial pros a conclu la vente : appel pour confirmer l'adresse et expliquer la livraison (contrôle de sécurité), lien carte grise (pièce d'identité, justificatif de domicile), RIB pour le virement à la livraison.",
      "Dossier complet : confier la livraison à la logistique et suivre jusqu'à la remise des clés (rappel la veille pour éviter les annulations). Carte grise lancée uniquement après validation du paiement par Mansour.",
      "SAV et litiges : vous êtes la seule à parler au client ; la logistique cherche la solution en coulisses et l'écrit dans le système.",
      "Après la livraison : demander un avis Google et présenter le programme ambassadeurs.",
      "Publicité : publier les annonces Leboncoin (modèle fixe : seules la ville, les communes voisines et le département changent) et répondre aux clients Leboncoin.",
      "Relations presse et analyse hebdomadaire des publicités Meta.",
      "Pour chaque livraison : voir avec la logistique, qui choisit le meilleur transport.",
    ],
    receive: ["Le conseiller vente : les clients qui hésitent, attendent leur crédit ou ont réservé → filtre « 📥 Reçues »."],
    give: ["Au conseiller vente : les clients Leboncoin qui veulent acheter (sauf s'ils ont déjà réservé) → ➡️ Passer à… « veut acheter ».", "À la logistique : chaque livraison à organiser (date, adresse, contraintes)."],
    agenda: [
      { h: "9 h – 9 h 30", t: "📥 Reçues et veilles de livraison", d: "Les fiches reçues du conseiller vente, puis l'appel de la veille aux clients livrés demain." },
      { h: "9 h 30 – 11 h", t: "✅ Confirmations et dossiers", d: "Confirmation ferme, page de livraison, RIB, suivi des crédits." },
      { h: "11 h – 12 h 30", t: "📣 Leboncoin", d: "Publication des annonces et réponses aux clients ; ceux qui veulent acheter → le conseiller vente." },
      { h: "14 h – 15 h", t: "🚚 Point livraisons avec la logistique", d: "Dates, transport, horaires." },
      { h: "15 h – 17 h 30", t: "⭐ Après-livraison et publicité", d: "Avis Google, programme ambassadeurs ; le vendredi : analyse Meta de la semaine et relations presse." },
      CR,
    ],
    oldContacts: "Suivis du jour faits ? Vos anciens contacts (onglet « Mes clients ») : un client qui veut acheter → ➡️ au conseiller vente ou réservez.",
  };

  if (role === "logistique") return {
    title: "Logistique & support des professionnels",
    mission: [
      "Matin : optimiser la logistique par flux (port → hub → client) et organiser les livraisons du jour (meilleur transport pour chaque client).",
      "Trouver de nouveaux partenaires logistiques selon les flux et comparer les tarifs (onglet 🚚 Logistique, carte).",
      "Après-midi : chercher et qualifier de nouveaux professionnels dans /prospection (avis Google, ancienneté, décideur, intérêt), puis ➡️ les passer au commercial pros.",
      "Organiser l'enlèvement ou la livraison des lots revendeurs commandés par le commercial pros.",
      "SAV en coulisses : pièces avec la marque et solution technique, écrites dans le système pour le service client (c'est lui qui parle au client).",
      "Quand le service client est surchargé ou absent : les tâches qu'il vous confie.",
      ...(before ? [`${arrive} : d'ici là, vous publiez les annonces Leboncoin (modèle fixe) et répondez aux clients Leboncoin ; ceux qui veulent acheter → ➡️ au conseiller vente.`] : []),
    ],
    receive: [before ? "Le conseiller vente : ses réservations à livrer (jusqu'à l'arrivée du service client), puis le service client." : "Le service client : chaque livraison particulier à organiser.", "Le commercial pros : les lots revendeurs commandés (acompte reçu) à enlever ou livrer."],
    give: ["Au commercial pros : les prospects pros qualifiés (/prospection → ➡️ Passer au commercial pros).", ...(before ? ["Au conseiller vente : les clients Leboncoin qui veulent acheter (➡️ Passer à… « veut acheter »)."] : [])],
    agenda: [
      { h: "9 h – 9 h 30", t: "🧭 Point des flux", d: "Conteneurs au port, stock au hub, livraisons à venir." },
      { h: "9 h 30 – 11 h", t: "🚚 Livraisons du jour", d: "Transport, horaires, partenaires, confirmation avec le client ou le service client." },
      { h: "11 h – 12 h 30", t: "🔎 Partenaires et tarifs", d: "Nouveaux partenaires selon les flux, demandes de devis, comparaison des tarifs." },
      ...(before ? [{ h: "14 h – 15 h", t: "📣 Annonces Leboncoin", d: "Publication (modèle fixe) et réponses : ceux qui veulent acheter → le conseiller vente." }] : []),
      { h: before ? "15 h – 16 h 30" : "14 h – 16 h 30", t: "🤝 Sourcing pros", d: "Chercher et qualifier de nouveaux professionnels dans /prospection, puis les passer au commercial pros." },
      { h: "16 h 30 – 17 h 30", t: "📞 Anciens contacts", d: "Vos anciens contacts (onglet « Mes clients »)." },
      CR,
    ],
    oldContacts: "Logistique et sourcing du jour faits ? Vos anciens contacts (onglet « Mes clients ») : un client qui veut acheter → ➡️ au conseiller vente.",
  };

  return null;
}
