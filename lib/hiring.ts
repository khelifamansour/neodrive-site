/** Recrutement standardisé des postes freelance à Alger : questions, mises en situation et grille d'évaluation IA. */
export type PosteKey = "closer" | "coordinateur" | "social" | "marketing";
/** Ordre d'affichage des postes (filtres, tableaux, formulaires). */
export const POSTE_KEYS: PosteKey[] = ["closer", "coordinateur", "social", "marketing"];

export type Question = { id: string; label: string; type: "text" | "long" | "choice"; options?: string[]; required?: boolean };

export const COMMON: Question[] = [
  { id: "presentation", label: "Présentez-vous en 6 à 10 lignes, avec vos propres mots : votre parcours, vos 3 principales qualités, un vrai défaut, et pourquoi ce poste vous correspond.", type: "long", required: true },
  { id: "freelance_ok", label: "La mission est en prestataire freelance (vous facturez NeoDrive chaque mois, ce n'est pas un contrat salarié). Acceptez-vous ce statut ?", type: "choice", options: ["Oui", "Oui, mais j'ai besoin d'aide pour le statut", "Non"], required: true },
  { id: "billing_structure", label: "Avez-vous déjà une structure pour facturer ?", type: "choice", options: ["Oui, auto-entrepreneur", "Oui, registre de commerce / société", "Pas encore, mais je peux la créer", "Non"], required: true },
  { id: "availability", label: "Êtes-vous disponible du lundi au samedi aux horaires français, en sachant que le planning peut varier et inclure ponctuellement le dimanche selon les besoins de l'entreprise ?", type: "choice", options: ["Oui", "Oui, sauf certains jours", "Non"], required: true },
  { id: "onsite", label: "La mission se fait à distance, depuis chez vous (connexion internet stable et endroit calme). Est-ce possible pour vous ?", type: "choice", options: ["Oui", "Oui, mais ma connexion est parfois instable", "Non"], required: true },
  { id: "salary_expectation", label: "Votre rémunération mensuelle souhaitée (fixe, en DA)", type: "text", required: true },
  { id: "start", label: "Quand pouvez-vous commencer ?", type: "choice", options: ["Immédiatement", "Sous 2 semaines", "Sous 1 mois", "Plus tard"], required: true },
];

export const POSTES: Record<PosteKey, { title: string; short: string; summary: string; questions: Question[]; rubric: string }> = {
  closer: {
    title: "Commercial(e) closer & gestion administrative",
    short: "Commercial closer",
    summary: "Rappeler les clients français, conseiller, conclure les ventes, relancer, et gérer l'administratif client (devis, carte grise, livraisons, SAV).",
    questions: [
      { id: "exp_phone", label: "Décrivez votre expérience de vente par téléphone (entreprise, produit, durée, résultats chiffrés).", type: "long", required: true },
      { id: "case_price", label: "Mise en situation : un client vous dit « 5 900 € livrée, c'est trop cher, je vais prendre une occasion ». Écrivez exactement ce que vous lui répondez.", type: "long", required: true },
      { id: "case_scam", label: "Mise en situation : un client dit « Vous êtes une arnaque ? Je ne vous connais pas ». Que répondez-vous ?", type: "long", required: true },
      { id: "case_close", label: "Le client est intéressé mais dit « je vais réfléchir ». Comment obtenez-vous un engagement (réservation) sans être insistant ?", type: "long", required: true },
      { id: "case_sav", label: "Un client livré appelle : sa voiture ne démarre plus. Quelles questions lui posez-vous et que faites-vous ?", type: "long", required: true },
      { id: "volume", label: "Combien d'appels sortants pouvez-vous passer par jour en restant efficace ?", type: "text", required: true },
    ],
    rubric: "Français parfait (écrit sans fautes, ton naturel), réelle expérience de vente téléphonique avec chiffres, capacité à traiter les objections (prix, peur d'arnaque) avec des arguments et une question de relance, sens de la conclusion (proposer une réservation, une question fermée), empathie et méthode en SAV, fiabilité.",
  },
  coordinateur: {
    title: "Assistant(e) administratif & relation client (suivi des clients, rappels, messages)",
    short: "Administratif",
    summary: "Suivre les clients du premier contact à la livraison : les rappeler, répondre aux messages WhatsApp et e-mails, relancer les réservations, tenir les dossiers à jour (documents, carte grise, factures) et caler les livraisons avec les clients.",
    questions: [
      { id: "exp_client", label: "Décrivez votre expérience en relation client, service client, centre d'appels, secrétariat ou assistanat (entreprise, missions, durée).", type: "long", required: true },
      { id: "case_relance", label: "Mise en situation : un client a réservé une voiture sur le site il y a 3 jours et ne répond plus. Que faites-vous, et que lui écrivez-vous sur WhatsApp ?", type: "long", required: true },
      { id: "case_angry", label: "Mise en situation : un client écrit, énervé : « Ma voiture devait arriver hier et personne ne me répond ! ». Rédigez votre réponse.", type: "long", required: true },
      { id: "case_day", label: "Le matin, vous avez 25 messages WhatsApp non lus, 6 clients à rappeler et 2 dossiers de carte grise incomplets. Comment organisez-vous votre journée, dans quel ordre ?", type: "long", required: true },
      { id: "tools", label: "Quels outils maîtrisez-vous (WhatsApp Business, e-mail, Excel/Google Sheets, CRM) ? Êtes-vous à l'aise au téléphone avec des clients français ?", type: "long", required: true },
    ],
    rubric: "Sens du client et bon ton (poli, rassurant, sans promettre l'impossible), qualité du français écrit et aisance au téléphone, réactivité et priorisation (rappels et messages d'abord), capacité à relancer et faire avancer un client jusqu'à la réservation et la livraison, rigueur administrative (dossiers, documents, suivi), outils. L'import et la douane ne sont PAS demandés.",
  },
  social: {
    title: "Social media manager vidéo (TikTok / Reels) – acquisition clients",
    short: "Social media",
    summary: "Construire la stratégie vidéo, écrire les scénarios, monter une vidéo par jour, publier, gérer les commentaires et analyser les statistiques pour générer des contacts.",
    questions: [
      { id: "portfolio", label: "Liens vers vos comptes et vidéos (TikTok, Instagram, YouTube, Drive). Indiquez pour chaque compte le nombre d'abonnés et votre rôle.", type: "long", required: true },
      { id: "results", label: "Votre meilleur résultat chiffré (vues, abonnés gagnés, contacts ou ventes générés). Expliquez pourquoi ça a marché.", type: "long", required: true },
      { id: "hooks", label: "Proposez 3 accroches (texte des 2 premières secondes) pour une vidéo de livraison d'une voiture sans permis neuve, dès 3 990 €.", type: "long", required: true },
      { id: "ideas", label: "Proposez 3 idées de vidéos pour NeoDrive avec, pour chacune, la liste des plans à filmer.", type: "long", required: true },
      { id: "stats", label: "Une vidéo fait 50 000 vues mais aucun message client. Qu'analysez-vous et que changez-vous ?", type: "long", required: true },
      { id: "tools", label: "Logiciels de montage maîtrisés, et combien de vidéos courtes pouvez-vous livrer par semaine ?", type: "text", required: true },
    ],
    rubric: "Résultats prouvés et vérifiables (liens, chiffres), compréhension des algorithmes (accroche, rétention, tendances), créativité et pertinence des accroches et idées pour la cible (parents d'ados, seniors, ruraux), capacité à relier les vues aux contacts/ventes (appel à l'action, WhatsApp, pub), cadence de production, français écrit correct.",
  },
  marketing: {
    title: "Responsable marketing digital & publicité",
    short: "Marketing digital",
    summary: "Piloter la publicité payante (Facebook, Instagram, TikTok) pour une marque toulousaine de voitures sans permis électriques vendues en direct aux particuliers français, dès 3 990 € : lancer et optimiser les campagnes, écrire les accroches, mesurer le coût par contact et par vente, et faire grandir les ventes avec un budget maîtrisé.",
    questions: [
      { id: "campaign", label: "Décrivez une campagne publicitaire que vous avez gérée vous-même, avec les vrais chiffres : plateforme, budget dépensé, nombre de contacts obtenus, coût par contact, ventes réalisées. Qu'est-ce qui a marché, qu'est-ce qui n'a pas marché ?", type: "long", required: true },
      { id: "launch_plan", label: "Mise en situation : vous disposez de 1 000 € par mois sur Facebook + TikTok pour vendre une voiture sans permis électrique à 3 990 €, vendue en ligne à des particuliers français par une marque toulousaine en vente directe. Comment lancez-vous le premier mois (répartition du budget, cibles, formats, nombre de publicités testées, quand couper ou augmenter) ?", type: "long", required: true },
      { id: "measure", label: "Comment mesurez-vous ce qui marche vraiment ? Quels chiffres suivez-vous chaque semaine (coût par contact, taux de réponse, coût par vente…), avec quels outils, et comment reliez-vous une publicité à une vente réelle ?", type: "long", required: true },
      { id: "ad_hooks", label: "Exercice d'écriture : rédigez en français 3 accroches publicitaires courtes (une phrase chacune) et un texte de publicité Facebook de 3 à 5 lignes pour une voiture sans permis électrique neuve, dès 3 990 €, livrée partout en France.", type: "long", required: true },
      { id: "tools", label: "Quels outils maîtrisez-vous réellement (Meta Ads Manager / Gestionnaire de publicités, TikTok Ads Manager, Google Analytics 4, pixel / API de conversion, Canva, CapCut…) ? Pour chacun, dites depuis quand et ce que vous en faites.", type: "long", required: true },
    ],
    rubric: "Français écrit excellent (zéro faute, style publicitaire clair et naturel), chiffres réels et cohérents de campagnes passées (budget, coût par contact, ventes : un candidat sans chiffres précis est faible), esprit de rentabilité (raisonne en coût par vente et retour sur investissement, pas en vues ou en likes), plan de lancement concret et prudent pour 1 000 €/mois (tests, critères pour couper ou augmenter), mesure rigoureuse (pixel, suivi des contacts jusqu'à la vente), qualité et pertinence des accroches pour la cible (parents d'ados, seniors, ruraux), maîtrise réelle de Meta Ads Manager, TikTok Ads, GA4, Canva / CapCut.",
  },
};

export const isPoste = (v: unknown): v is PosteKey => typeof v === "string" && (POSTE_KEYS as string[]).includes(v);

/** Les tests (français, logique, énigmes, sujet de rédaction) sont tirés par candidat côté serveur : lib/recruit-test.ts. */
export const BAC_SUBJECTS = [["bac_maths", "Mathématiques"], ["bac_francais", "Français"], ["bac_arabe", "Arabe"], ["bac_anglais", "Anglais"]] as const;
/** Matières facultatives (selon la filière). */
export const BAC_OPTIONAL = [["bac_physique", "Physique"], ["bac_philo", "Philosophie"]] as const;
