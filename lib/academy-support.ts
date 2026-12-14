/**
 * NeoDrive Academy — modules propres au parcours « support » (chargée marketing et support commercial, team_members.role = 'support').
 * Les modules partagés (entreprise, produit, paiement, objections, SAV, logistique…) sont dans lib/academy.ts et lib/academy-fondateur.ts.
 * Sources : fiche de poste du 14/12/2026 (strategie_journal), règles du fondateur (AGENTS.md, prompts de Hana, hana_knowledge),
 * docs/marketing/MODELE-REPONSE-LEBONCOIN.txt et MODELE-REPONSE-TIKTOK.txt. Aucune donnée client.
 */
import type { Audience, Lesson, Module } from "./academy";

/** Modèles de réponse du fondateur, recopiés mot pour mot (lignes non vides ; une ligne vide sépare chaque paragraphe). */
const MODELE_LEBONCOIN = [
  "06 89 78 17 10",
  "Bonjour et merci pour votre intérêt pour NeoDrive ! Le plus simple est de nous appeler au 06 89 78 17 10, nous nous ferons un plaisir de répondre à toutes vos questions.",
  "Nous recevons énormément de messages, nous préférons donc échanger par téléphone, si cela ne vous dérange pas.",
  "Vous pouvez aussi retrouver nos vidéos et toutes nos informations en tapant sur Google : NeoDrive voiture sans permis.",
  "Merci de nous rappeler, à très vite !",
  "Mansour – NeoDrive",
];
const MODELE_TIKTOK = [
  "06 89 78 17 10",
  "Bonjour et merci pour votre intérêt pour NeoDrive ! Le plus simple est de nous appeler au 06 89 78 17 10, nous nous ferons un plaisir de répondre à toutes vos questions.",
  "Nous recevons énormément de messages, nous préférons donc échanger par téléphone, si cela ne vous dérange pas.",
  "Nos vidéos et toutes nos informations sont sur notre site : https://www.easydrive-auto.fr",
  "Merci de nous rappeler, à très vite !",
  "L'équipe NeoDrive",
];

/* ───────────────────────────── S1 : le rôle */
const ROLE_LESSONS: Lesson[] = [
  {
    title: "Votre mission en une phrase",
    text: [
      "Aucun client ne passe à travers. Vous préparez le terrain pour le commercial, vous prenez soin des clients livrés, et vous faites tourner le système marketing et logistique pour faire grandir NeoDrive.",
      "Vous connaissez l’entreprise et le produit aussi bien que le commercial : c’est pour cela que votre parcours reprend les modules sur l’entreprise, la gamme, le paiement, la loi, les objections, le SAV et la logistique.",
    ],
  },
  {
    title: "Ce que vous faites",
    list: [
      "Leboncoin : répondre vite aux messages avec le modèle validé, importer les contacts dans le CRM, analyser les annonces et les villes, proposer des villes au fondateur.",
      "Réseaux sociaux : répondre aux messages TikTok, Instagram et Facebook avec le modèle validé, et quelques publications.",
      "Support du commercial : préparer chaque matin sa liste d’appels (priorités, notes), les listes de garages et les premiers e-mails aux professionnels.",
      "Après la livraison : l’appel de satisfaction et la demande d’avis Google ; le suivi des demandes SAV avec l’entreprise.",
      "Logistique : suivi des conteneurs, des documents usine et des transporteurs ; vous transmettez les dates au commercial.",
      "Marketing : suivi des campagnes SMS et e-mail, tableau de bord, analyse de la semaine, alertes quand un outil ne tourne plus.",
      "Recrutement (en Algérie) et administratif : dossiers RH, factures, suivi des paiements, dossiers carte grise préparés.",
      "Une réunion chaque semaine avec le fondateur.",
    ],
  },
  {
    title: "Ce que vous ne faites pas",
    list: [
      "Pas d’appel à froid : vous ne démarchez pas des particuliers qui ne nous ont rien demandé.",
      "Pas de vente : vous ne concluez pas et vous ne créez pas de réservation. Un client chaud est transmis tout de suite au commercial, avec une note claire.",
      "Chaque client a un seul responsable dans le CRM : jamais deux personnes qui appellent le même client. Si le commercial est absent, vous notez le client et c’est lui qui rappelle.",
      "Aucun nouveau message envoyé à des clients sans la validation du fondateur : vous utilisez les modèles validés, et vous proposez les nouveaux textes au fondateur.",
      "Vous ne signez et ne validez jamais rien à la place d’un client.",
      "Vous ne promettez rien (date, remboursement, prise en charge SAV, remise) sans l’accord écrit de Mansour.",
    ],
  },
  {
    title: "Le client chaud : le transmettre, tout de suite",
    text: ["Un client est chaud quand il veut réserver, demande à être rappelé, a son budget prêt ou veut la voiture dans le mois. Vous le transmettez au commercial le jour même, avec une note qui lui évite de tout redemander :"],
    list: [
      "Source (Leboncoin, TikTok, site…), pour qui et pour quel usage, ville ou département, modèle qui l’intéresse.",
      "Sa vraie question ou son frein (crédit, délai, peur, avis d’un proche…).",
      "Le moment où il préfère être rappelé.",
      "Exemple : « Source Leboncoin. Pour sa mère, courses et médecin. Département 81. Confort. Frein : veut payer en plusieurs fois. Préfère être rappelé le soir. »",
    ],
  },
  {
    title: "Les données des clients restent dans les outils NeoDrive",
    list: [
      "Vous travaillez uniquement dans les outils NeoDrive (CRM, espace équipe, messageries de l’entreprise).",
      "Aucun fichier client téléchargé ni gardé sur votre ordinateur ou votre téléphone, aucune capture d’écran, aucun export envoyé à quelqu’un.",
      "Votre code d’accès est personnel. Clause de confidentialité et RGPD : les informations des clients ne sortent jamais de NeoDrive.",
    ],
  },
  {
    title: "Vos priorités du premier mois",
    list: ["1. Leboncoin et réseaux sociaux.", "2. La liste d’appels du commercial.", "3. La satisfaction et les avis des clients livrés.", "4. La logistique."],
  },
];

const ROLE_MODULE: Module = {
  key: "support-role",
  audience: "support",
  icon: "🧩",
  title: "Votre rôle : chargée marketing et support commercial",
  summary: "Votre mission, ce que vous faites, ce que vous ne faites pas (pas d’appel à froid, pas de vente), les clients chauds et la confidentialité.",
  lessons: ROLE_LESSONS,
  say: [
    "« Je transmets votre demande à notre conseiller, qui vous rappelle. Vous préférez plutôt le matin ou le soir ? »",
    "Note au commercial : « Source TikTok. Pour son fils de 15 ans, lycée à 9 km. Département 69. Confort. Frein : délai. À rappeler aujourd’hui en fin de journée. »",
  ],
  never: [
    "Appeler à froid des particuliers qui ne nous ont rien demandé.",
    "Conclure une vente, créer une réservation ou garder un client chaud pour soi.",
    "Envoyer un nouveau message type à des clients sans la validation du fondateur.",
    "Télécharger un fichier client sur son ordinateur, faire une capture d’une fiche ou transmettre des données.",
    "Promettre une date, un remboursement, une remise ou une prise en charge.",
  ],
  quiz: [
    { q: "Quel est l’objectif principal de votre poste ?", options: ["Qu’aucun client ne passe à travers, et préparer le terrain du commercial", "Conclure le plus de ventes possible", "Appeler des particuliers au hasard", "Remplacer le commercial"], answer: 0, why: "Vous préparez, vous suivez, vous transmettez : la vente est au commercial." },
    { q: "Un client vous écrit qu’il veut réserver tout de suite. Que faites-vous ?", options: ["Je le transmets au commercial le jour même, avec une note complète", "Je crée la réservation moi-même", "Je lui dis de revenir plus tard", "Je l’appelle pour conclure"], answer: 0, why: "Vous ne créez pas de réservation : les clients chauds vont au commercial." },
    { q: "Faites-vous des appels à froid ?", options: ["Non, jamais", "Oui, tous les matins", "Oui, si le commercial est absent", "Oui, le week-end"], answer: 0, why: "Votre poste ne comprend pas d’appel à froid." },
    { q: "Le commercial est absent et un client chaud appelle. Vous…", options: ["Notez le client et sa demande ; c’est le commercial qui le rappelle", "Concluez la vente à sa place", "Laissez le client sans réponse", "Lui donnez une date de livraison"], answer: 0, why: "Un seul responsable par client, jamais deux personnes sur le même client." },
    { q: "Vous avez une idée de nouveau SMS pour les prospects. Que faites-vous ?", options: ["Je le propose au fondateur, et rien n’est envoyé sans sa validation", "Je l’envoie à tout le fichier", "Je l’envoie à quelques clients pour tester", "Je le publie sur TikTok"], answer: 0, why: "Aucun nouveau message client sans la validation du fondateur." },
    { q: "Que doit contenir la note qui transmet un client chaud ?", options: ["Source, pour qui et usage, ville, modèle, frein, moment préféré pour le rappel", "Seulement le prénom", "Une capture d’écran de la fiche", "Rien, le commercial verra"], answer: 0, why: "Le commercial ne doit rien redemander au client." },
    { q: "Pouvez-vous garder un export des clients sur votre ordinateur pour travailler plus vite ?", options: ["Non : les données restent dans les outils NeoDrive", "Oui, s’il est protégé", "Oui, pour une semaine", "Oui, sur une clé USB"], answer: 0, why: "Aucun fichier client sur un ordinateur personnel." },
    { q: "Un client vous demande de signer le formulaire à sa place. Vous…", options: ["Refusez gentiment : c’est toujours le client qui signe et valide", "Signez pour lui rendre service", "Demandez au commercial de signer", "Signez et le prévenez après"], answer: 0, why: "Personne ne signe ni ne valide à la place d’un client." },
    { q: "Quelles sont vos priorités du premier mois ?", options: ["Leboncoin et réseaux, liste d’appels du commercial, satisfaction et avis, logistique", "La prospection des particuliers par téléphone", "La création de nouveaux produits", "Les remises de fin d’année"], answer: 0, why: "Ce sont les priorités fixées par le fondateur." },
    { q: "Un client demande si sa réparation sera gratuite. Vous…", options: ["Ne promettez rien : c’est Mansour qui décide", "Dites oui pour le rassurer", "Dites non", "Lui demandez de payer d’avance"], answer: 0, why: "Aucune promesse sans l’accord écrit de Mansour." },
  ],
};

/* ───────────────────────────── S2 : Leboncoin et réseaux sociaux */
const LEBONCOIN_LESSONS: Lesson[] = [
  {
    title: "Répondre aux messages Leboncoin : le modèle, mot pour mot",
    text: [
      "Quand un client écrit sur Leboncoin, on répond vite, avec le modèle du fondateur, sans rien changer : le numéro en premier, et l’invitation à nous appeler. Nous recevons beaucoup de messages et nous préférons le téléphone : on n’écrit jamais « écrivez-nous ».",
      "Le modèle (une ligne vide entre chaque paragraphe) :",
      ...MODELE_LEBONCOIN.map(l => `« ${l} »`),
      "Ensuite, le contact est importé dans le CRM (source « leboncoin ») : il est rappelé par le commercial, en priorité s’il a écrit il y a moins de 2 jours.",
    ],
  },
  {
    title: "Répondre aux messages TikTok, Instagram et Facebook",
    text: [
      "Même principe, avec le modèle TikTok du fondateur, mot pour mot :",
      ...MODELE_TIKTOK.map(l => `« ${l} »`),
      "Des clients ont cru, après une vidéo, que « tout était gratuit » : on ne promet jamais rien de gratuit, c’est le commercial qui donne le total exact au téléphone.",
    ],
  },
  {
    title: "Les annonces Leboncoin",
    list: [
      "Chaque annonce utilise le modèle du fondateur mot pour mot : on ne remplace que la ville, les communes voisines et le département. On ne réécrit jamais le texte sans sa demande.",
      "Avant de proposer une ville, on vérifie le registre des villes déjà publiées : pas de doublon. Publier la même annonce dans des villes déjà couvertes peut faire bloquer le compte.",
      "On propose les villes au fondateur, avec des chiffres : contacts reçus par annonce, vues, ventes réelles dans la région. Les meilleures villes sont souvent proches des ventes déjà faites.",
      "On surveille les annonces expirées et l’état du compte (blocage, crédit restant) : c’est notre premier canal de clients.",
    ],
  },
  {
    title: "Analyser ce qui marche",
    list: [
      "Chaque semaine : nombre de contacts par annonce et par ville, d’où viennent les réservations, quelles annonces ne donnent rien.",
      "On compte uniquement les vraies ventes (signé, livré, payé), pas les simples demandes ni les réservations annulées.",
      "On présente l’analyse au fondateur à la réunion de la semaine, avec une proposition claire (villes à ajouter, annonces à arrêter). C’est lui qui décide.",
    ],
  },
  {
    title: "Publier sur les réseaux : les règles",
    image: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "De vraies livraisons : le meilleur contenu", width: 1152, height: 1536 },
    list: [
      "De vraies photos et vidéos : livraisons, la voiture en détail. Jamais une photo d’une autre marque.",
      "« Dès 3 990 € », « marque toulousaine », « livrée chez vous », « vous ne payez qu’à la livraison ».",
      "Jamais de pays ou de lieu de fabrication, d’importation, de marge, de liste de marques concurrentes, ni les mots « entrepôt », « occasion ».",
      "Crédit ou mensualités : jamais sans exemple représentatif (montant, durée, taux, coût total) et la mention « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »",
      "Aucune photo de client sans son accord. Un nouveau texte de publication est validé par le fondateur.",
    ],
  },
];

const LEBONCOIN_MODULE: Module = {
  key: "support-leboncoin",
  audience: "support",
  icon: "📲",
  title: "Leboncoin et réseaux sociaux",
  summary: "Répondre avec les modèles du fondateur mot pour mot, importer les contacts, analyser les annonces et les villes, publier sans faute.",
  lessons: LEBONCOIN_LESSONS,
  say: [
    "Réponse Leboncoin : le modèle du fondateur, recopié sans rien changer (le numéro en premier).",
    "Réponse TikTok : le modèle TikTok, recopié sans rien changer, signé « L’équipe NeoDrive ».",
    "« Cette semaine, les annonces de [ville] et [ville] ont donné le plus de contacts ; je propose [ville] près de nos dernières ventes. »",
  ],
  never: [
    "Modifier un modèle de réponse ou une annonce sans la demande du fondateur.",
    "Écrire « écrivez-nous » : nous préférons le téléphone.",
    "Proposer une ville sans vérifier le registre des villes déjà publiées.",
    "Publier un prix mensuel sans exemple représentatif de crédit.",
    "Promettre quelque chose de gratuit, ou parler de pays de fabrication, d’importation ou de marge.",
  ],
  quiz: [
    { q: "Un client écrit sur Leboncoin. Comment répondez-vous ?", options: ["Avec le modèle du fondateur, mot pour mot : le numéro en premier, « Le plus simple est de nous appeler… »", "Avec un long message qui répond à tout", "« Écrivez-nous sur WhatsApp »", "Avec le prix et le RIB"], answer: 0, why: "Le modèle est fixe : nous préférons le téléphone." },
    { q: "Que peut-on changer dans une annonce Leboncoin ?", options: ["Seulement la ville, les communes voisines et le département", "Le prix", "Tout le texte, pour le rendre plus vendeur", "Les photos d’autres marques"], answer: 0, why: "Le modèle d’annonce est utilisé mot pour mot." },
    { q: "Avant de proposer une nouvelle ville, que vérifiez-vous ?", options: ["Le registre des villes déjà publiées, pour éviter les doublons", "La météo", "Rien", "Le prix des concurrents"], answer: 0, why: "Les doublons peuvent faire bloquer le compte." },
    { q: "Après avoir répondu à un message Leboncoin, que faites-vous du contact ?", options: ["Je l’importe dans le CRM (source « leboncoin ») pour que le commercial le rappelle", "Rien", "Je le garde dans mon téléphone", "Je l’appelle pour conclure"], answer: 0, why: "Le commercial rappelle, en priorité les contacts de moins de 2 jours." },
    { q: "Un client a vu sur TikTok que « tout était gratuit ». Vous…", options: ["Ne promettez rien de gratuit : le commercial lui donne le total exact", "Confirmez que la livraison est gratuite", "Ignorez le message", "Lui proposez une remise"], answer: 0, why: "On ne promet jamais rien de gratuit." },
    { q: "Comment est signé le modèle de réponse TikTok ?", options: ["« L’équipe NeoDrive »", "Avec votre prénom et votre numéro", "« Le fabricant »", "Sans signature"], answer: 0, why: "Signature des messages automatiques et modèles : « L’équipe NeoDrive »." },
    { q: "Vous voulez publier « dès 89 €/mois ». Est-ce possible ?", options: ["Seulement avec un exemple représentatif de crédit et la mention légale, validé par le fondateur", "Oui, tel quel", "Oui, si c’est sur TikTok", "Oui, en petit"], answer: 0, why: "Une publicité sur le crédit doit contenir un exemple représentatif." },
    { q: "Dans l’analyse de la semaine, qu’est-ce qu’une vente ?", options: ["Un client qui a signé, une voiture livrée et payée", "Une demande de rappel", "Une simulation de crédit", "Une réservation annulée"], answer: 0, why: "On ne compte que les vraies ventes." },
    { q: "Quelle phrase peut-on écrire dans une publication ?", options: ["« Marque toulousaine, dès 3 990 €, livrée chez vous »", "« Fabriquée en France »", "« Nous importons nos voitures »", "« Moins chère que [liste de marques] »"], answer: 0, why: "Origine : « marque toulousaine » ; pas de liste de marques concurrentes." },
    { q: "Qui décide des villes où publier ?", options: ["Le fondateur, à partir de vos propositions chiffrées", "Vous seule", "Le commercial", "Le client"], answer: 0, why: "Vous analysez et proposez ; le fondateur décide." },
  ],
};

/* ───────────────────────────── S3 : préparer le commercial, satisfaction et SAV */
const TERRAIN_LESSONS: Lesson[] = [
  {
    title: "La liste d’appels du commercial, chaque matin",
    text: ["Le commercial doit pouvoir appeler dès le début de la journée, sans chercher. Vous lui préparez une liste triée, avec une note par client :"],
    list: [
      "1. Les appels manqués sur la ligne NeoDrive (les clients qui ont essayé de nous joindre).",
      "2. Les réservations à confirmer (confirmation ferme).",
      "3. Les clients chauds : « être rappelé » sur le site, alertes de Hana, messages Leboncoin ou réseaux.",
      "4. Les contacts Leboncoin récents (moins de 2 jours).",
      "5. Les autres contacts récents, puis les relances.",
      "Pour chacun : la source, ce que le client a déjà demandé (conversation avec Hana, message Leboncoin), son frein, le moment où il veut être rappelé.",
      "Vous ne rappelez pas ces clients vous-même : la liste est pour le commercial.",
    ],
  },
  {
    title: "Les professionnels : garages et premiers e-mails",
    list: [
      "Vous préparez des listes de garages et de professionnels dans les villes prioritaires. Une recherche par l’IA est toujours vérifiée à la main (le garage existe, l’adresse et l’e-mail sont les bons).",
      "Le premier contact se fait par e-mail, avec un texte validé par le fondateur. Pas d’appel à froid.",
      "Toute réponse intéressée est transmise au commercial, qui appelle. On ne donne jamais de prix professionnel, de prix d’achat ni de marge par écrit.",
    ],
  },
  {
    title: "L’appel de satisfaction après la livraison",
    image: { src: "/neodrive-switch/photos/confort-exterieur-avant.jpg", alt: "Vue avant réelle de la NeoDrive SWITCH Confort", caption: "Un client content est notre meilleure publicité", width: 1536, height: 1152 },
    list: [
      "Quelques jours après la livraison, vous appelez le client : « Comment ça se passe avec votre voiture ? »",
      "Vous écoutez : questions sur la recharge, l’autonomie, la carte grise, un petit souci. Vous notez tout dans le CRM.",
      "S’il y a un problème, on le règle d’abord (voir le module SAV), sans rien promettre.",
      "Puis vous demandez un avis Google à TOUS les clients livrés : Google interdit de ne le demander qu’aux clients contents. Un client mécontent : on règle d’abord son problème, puis on lui demande son avis.",
      "Jamais de note demandée (« 5 étoiles »), jamais rien offert en échange d’un avis.",
    ],
  },
  {
    title: "Le SAV, avec l’entreprise",
    list: [
      "Vous répondez et rappelez les clients déjà livrés qui ont un problème (appel entrant ou demande SAV) : ce n’est pas de la prospection.",
      "Vous rassemblez les informations (nom, numéro de série sur la carte grise case E, description, photos ou vidéo) et vous vérifiez que la demande est ouverte sur la page /sav.",
      "Vous suivez la demande avec l’entreprise jusqu’à la solution, et vous tenez le client informé.",
      "Sécurité d’abord : fumée, odeur de brûlé, freins, batterie abîmée → arrêt immédiat, pas de recharge, demande ouverte.",
      "Les décisions (pièce, réparation, prise en charge, remboursement, litige) appartiennent à Mansour : vous ne promettez rien.",
      "Un client livré n’est plus suivi commercialement par Hana : c’est l’équipe qui lui répond.",
    ],
  },
];

const TERRAIN_MODULE: Module = {
  key: "support-terrain",
  audience: "support",
  icon: "🤲",
  title: "Préparer le commercial et prendre soin des clients livrés",
  summary: "La liste d’appels du matin, les listes de garages et les e-mails aux pros, l’appel de satisfaction, l’avis Google et le suivi SAV.",
  lessons: TERRAIN_LESSONS,
  say: [
    "« Bonjour, c’est [prénom] de NeoDrive. Je vous appelle pour savoir comment ça se passe avec votre voiture. »",
    "« Si vous avez 30 secondes, un petit avis Google nous aiderait énormément. Merci beaucoup ! »",
    "« Je comprends, c’est pénible. Je note tout et je suis votre demande avec l’équipe jusqu’à la solution. »",
  ],
  never: [
    "Rappeler soi-même les clients de la liste du commercial, ou les démarcher.",
    "Demander un avis seulement aux clients contents, demander une note précise ou offrir quelque chose en échange.",
    "Demander un avis à un client mécontent avant d’avoir réglé son problème.",
    "Promettre une réparation, une date de passage, un remboursement ou une prise en charge.",
    "Envoyer un e-mail aux professionnels avec un texte non validé, ou y mettre un prix professionnel ou une marge.",
  ],
  quiz: [
    { q: "Quelle est la première priorité de la liste d’appels du commercial ?", options: ["Les appels manqués sur la ligne NeoDrive", "Les vieux contacts", "Les garages", "Les clients livrés contents"], answer: 0, why: "Ordre : appels manqués, réservations à confirmer, chauds, Leboncoin récents, autres." },
    { q: "Que met-on dans la note de chaque client de la liste ?", options: ["Source, ce qu’il a déjà demandé, son frein, quand le rappeler", "Rien", "Son numéro de carte bancaire", "Une capture d’écran"], answer: 0, why: "Le commercial ne doit rien redemander." },
    { q: "L’IA vous propose une liste de 30 garages. Que faites-vous ?", options: ["Je vérifie chaque garage à la main avant tout e-mail", "J’écris aux 30 tout de suite", "Je les appelle à froid", "Je la transmets au commercial sans vérifier"], answer: 0, why: "Une recherche IA est toujours vérifiée à la main." },
    { q: "Un garage répond qu’il est intéressé. Vous…", options: ["Transmettez au commercial, qui l’appelle", "Lui envoyez le prix d’achat", "Négociez vous-même", "Ne répondez pas"], answer: 0, why: "La vente est au commercial ; jamais de prix pro ni de marge par écrit." },
    { q: "À qui demande-t-on un avis Google ?", options: ["À tous les clients livrés ; un mécontent après avoir réglé son problème", "Seulement aux clients très contents", "À personne", "Aux prospects"], answer: 0, why: "Google interdit de ne solliciter que les clients satisfaits." },
    { q: "Peut-on offrir un accessoire en échange d’un avis ?", options: ["Non, jamais", "Oui", "Oui, pour 5 étoiles", "Oui, si le client le demande"], answer: 0, why: "Rien en échange d’un avis, et aucune note demandée." },
    { q: "Lors de l’appel de satisfaction, le client signale un souci de recharge. Que faites-vous ?", options: ["Je règle d’abord le problème (diagnostic, demande SAV), sans promettre ; l’avis viendra après", "Je demande l’avis Google tout de suite", "Je raccroche", "Je promets un technicien demain"], answer: 0, why: "On règle d’abord, on demande l’avis ensuite." },
    { q: "Où trouver le numéro de série pour une demande SAV ?", options: ["Sur la carte grise, case E", "Sur le pneu", "Sur la facture d’électricité", "Sur la clé"], answer: 0, why: "Le VIN est en case E de la carte grise (et sur le COC)." },
    { q: "Un client livré sent une odeur de brûlé. Vous lui dites…", options: ["D’arrêter d’utiliser la voiture, de ne pas la recharger, et on ouvre une demande", "De continuer à rouler", "De démonter la batterie", "D’attendre une semaine"], answer: 0, why: "Sécurité d’abord." },
    { q: "Qui décide d’une prise en charge ou d’un remboursement ?", options: ["Mansour", "Vous", "Le client", "Hana"], answer: 0, why: "Vous suivez et informez ; Mansour décide." },
  ],
};

/* ───────────────────────────── S4 : logistique, marketing et administratif */
const PILOTAGE_LESSONS: Lesson[] = [
  {
    title: "La logistique : en coulisses, les dates au commercial",
    list: [
      "Vous suivez les conteneurs (étapes, documents de l’usine, date d’arrivée prévue), les transporteurs et les prestataires.",
      "Les dates de livraison passent toujours par le commercial : c’est lui, l’interlocuteur unique, qui les annonce au client. Vous ne contactez un client que pour du pratique (créneau du jour J, papiers), si on vous le demande.",
      "Chaque information reçue (prestataire, tarif, devis, facture, document) est rangée dans le système, rattachée au bon prestataire ou au bon conteneur, et tout échange avec un partenaire est noté dans le journal. On signale au fondateur une facture plus chère que le tarif enregistré.",
      "Aucun document usine ou facture n’est transmis à l’extérieur sans l’accord de Mansour. Au client, on ne parle jamais de conteneur, de bateau, d’origine ni d’« entrepôt ».",
    ],
  },
  {
    title: "Le marketing : suivre, mesurer, alerter",
    list: [
      "Campagnes SMS et e-mail : vous suivez les envois et les retours (réponses, appels, réservations). Aucune campagne n’est lancée sans la validation du fondateur.",
      "Tableau de bord : demandes par source, appels manqués, SMS et e-mails envoyés, ventes réelles.",
      "Analyse de la semaine, présentée au fondateur : ce qui marche, ce qui ne marche pas, une proposition.",
      "Crédit dans une publicité : toujours un exemple représentatif et la mention légale.",
    ],
  },
  {
    title: "La santé des outils : donner l’alerte tout de suite",
    text: ["Quand un outil s’arrête, les clients passent à travers sans que personne ne le voie. Vous vérifiez chaque jour, et vous prévenez le fondateur dès qu’un de ces signaux apparaît :"],
    list: [
      "Crédits SMS ou e-mail (Brevo) bientôt épuisés, ou envois en échec.",
      "Annonces Leboncoin expirées, compte bloqué ou crédit épuisé.",
      "Appels manqués qui s’accumulent sur la ligne NeoDrive sans être rappelés.",
      "Relances automatiques à l’arrêt, ou Hana qui ne répond plus.",
    ],
  },
  {
    title: "Recrutement et administratif",
    list: [
      "Recrutement en Algérie : tri des candidatures, tests, entretiens, intégration des nouveaux, avec le fondateur.",
      "Dossiers RH de l’équipe, factures de l’équipe et des prestataires, suivi des paiements.",
      "Dossiers carte grise : vous les préparez avec les documents du dossier (l’adresse est toujours celle de la facture ou du bon de livraison), mais vous ne les envoyez jamais au partenaire carte grise sans l’accord du fondateur.",
      "Aucune signature, aucune validation à la place d’un client ou du fondateur.",
    ],
  },
];

const PILOTAGE_MODULE: Module = {
  key: "support-pilotage",
  audience: "support",
  icon: "📊",
  title: "Logistique, marketing et administratif",
  summary: "Suivre les conteneurs et les transporteurs, transmettre les dates au commercial, piloter les campagnes, surveiller les outils, aider au recrutement et à l’administratif.",
  lessons: PILOTAGE_LESSONS,
  say: [
    "Au commercial : « Le transporteur confirme la livraison de Mme D. jeudi après-midi : tu peux l’appeler pour fixer l’heure. »",
    "Au fondateur : « Alerte : il reste peu de crédits SMS, les envois de demain risquent d’échouer. »",
    "Au fondateur : « Le dossier carte grise de M. L. est prêt : je l’envoie au partenaire ? »",
  ],
  never: [
    "Annoncer une date de livraison directement au client à la place du commercial.",
    "Envoyer un dossier carte grise au partenaire sans l’accord du fondateur.",
    "Transmettre un document usine ou une facture à l’extérieur sans l’accord de Mansour.",
    "Lancer une campagne SMS ou e-mail sans validation du fondateur.",
    "Laisser un outil en panne sans prévenir (crédits épuisés, annonces expirées, appels manqués).",
  ],
  quiz: [
    { q: "Le transporteur vous donne la date de livraison d’un client. Que faites-vous ?", options: ["Je la transmets au commercial, qui l’annonce au client", "J’appelle le client pour la lui annoncer", "Je l’écris sur les réseaux", "Je ne fais rien"], answer: 0, why: "Le commercial est l’interlocuteur unique du client." },
    { q: "Un dossier carte grise est prêt. Quand l’envoyer au partenaire ?", options: ["Seulement avec l’accord du fondateur", "Tout de suite", "Quand le client le demande", "Jamais"], answer: 0, why: "Préparé par vous, envoyé avec l’accord du fondateur." },
    { q: "Quelle adresse utiliser pour un dossier carte grise ?", options: ["Celle de la facture ou du bon de livraison", "Celle que le client donne au téléphone ce jour-là", "Celle de NeoDrive", "N’importe laquelle"], answer: 0, why: "Règle du fondateur : on travaille avec les documents du dossier." },
    { q: "Les crédits SMS sont presque épuisés. Vous…", options: ["Prévenez le fondateur tout de suite", "Attendez que les envois échouent", "Achetez des crédits avec votre carte", "Arrêtez les SMS sans rien dire"], answer: 0, why: "Une alerte rapide évite que des clients passent à travers." },
    { q: "Des appels manqués s’accumulent sur la ligne NeoDrive. Vous…", options: ["Donnez l’alerte et les mettez en tête de la liste d’appels du commercial", "Les ignorez", "Les supprimez", "Rappelez-les pour vendre"], answer: 0, why: "Les appels manqués sont la priorité n° 1." },
    { q: "Un prestataire vous envoie une facture plus chère que le tarif enregistré. Vous…", options: ["La rangez avec le bon dossier et signalez l’écart au fondateur", "La payez sans rien dire", "La jetez", "La transmettez au client"], answer: 0, why: "Tout est rangé, et les écarts sont signalés." },
    { q: "Un client demande quand arrive le conteneur. Vous…", options: ["Ne parlez pas de conteneur : « votre voiture est en cours de préparation », et le commercial le rappelle", "Donnez le numéro du conteneur", "Parlez du port d’arrivée", "Dites qu’elle est à l’entrepôt"], answer: 0, why: "Les conteneurs sont un suivi interne." },
    { q: "Vous voulez lancer une campagne SMS qui marche bien. Que faut-il ?", options: ["La validation du fondateur", "Rien, il suffit de l’envoyer", "L’accord d’un client", "Un acompte"], answer: 0, why: "Aucune campagne sans validation." },
    { q: "Que contient le tableau de bord marketing ?", options: ["Demandes par source, appels manqués, SMS et e-mails, ventes réelles", "Les numéros des clients en clair", "Les marges", "Les mots de passe"], answer: 0, why: "Des chiffres pour décider, sans données personnelles exposées." },
    { q: "Un contact extérieur demande une copie d’une facture de l’usine. Vous…", options: ["Ne l’envoyez pas sans l’accord de Mansour", "L’envoyez tout de suite", "La publiez", "La modifiez avant de l’envoyer"], answer: 0, why: "Ces documents sont confidentiels." },
  ],
};

/** Modules propres au parcours support, dans l’ordre où ils sont définis (l’ordre du parcours est dans PARCOURS_TRACKS). */
export const SUPPORT_MODULES: Module[] = [ROLE_MODULE, LEBONCOIN_MODULE, TERRAIN_MODULE, PILOTAGE_MODULE];

/** Récapitulatif du parcours support. */
export const SUPPORT_CHECKLISTS: { title: string; items: string[]; audience?: Audience }[] = [
  {
    title: "Chaque matin (support)",
    audience: "support",
    items: [
      "Messages Leboncoin et réseaux : réponse avec le modèle validé, mot pour mot ; contacts importés dans le CRM.",
      "Liste d’appels du commercial prête : appels manqués, réservations à confirmer, chauds, Leboncoin récents, avec une note par client.",
      "Clients chauds transmis au commercial, jamais gardés.",
      "Outils vérifiés : crédits SMS et e-mail, annonces, appels manqués, relances.",
      "Clients livrés à appeler (satisfaction, avis Google) et demandes SAV en cours suivies.",
      "Dates de livraison reçues transmises au commercial.",
    ],
  },
];
