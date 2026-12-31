/**
 * NeoDrive Academy : modules propres au parcours « logistique » (coordinatrice logistique, team_members.role = 'logistique').
 * Les modules communs (vente, client mécontent, marché, système, produit, objections) sont dans lib/academy-commun.ts.
 * Sources : tarifs enregistrés (logistics_tariffs / logistics_partners, relevés le 14/12/2026), règles du fondateur (AGENTS.md),
 * lib/neodrive-pricing.ts. Tous les tarifs ci-dessous sont HT et INTERNES : jamais montrés à un client.
 */
import type { Audience, Lesson, Module, Question } from "./academy";

/* ───────────────────────────── L1 : le réseau et les tarifs */
const RESEAU_LESSONS: Lesson[] = [
  {
    title: "Votre mission en une phrase",
    text: [
      "Chaque voiture arrive chez le bon client, au bon moment, au meilleur coût, sans risque. Vous trouvez la solution de transport la plus rapide et la moins chère pour chaque client, vous sécurisez chaque livraison et vous contrôlez chaque facture.",
      "Votre travail a un impact direct sur les ventes : une date tenue rassure le client et l’entreprise ; une date ratée crée un client mécontent. C’est pour cela que vous suivez aussi les modules de vente : vous parlez aux clients, aux transporteurs et aux partenaires.",
    ],
  },
  {
    title: "Le réseau : trois points de départ",
    list: [
      "Gennevilliers (près de Paris) : le plus grand centre logistique. Les voitures arrivées au Havre y sont stockées et préparées par nos partenaires DLS et Transports Ansquer (dépotage, stockage, préparation). Point de départ pour le Nord, l’Ouest, l’Est et l’Île-de-France.",
      "Fos-sur-Mer (près de Marseille) : centre logistique du Sud, avec notre partenaire CMS Logistique (stockage et préparation). Point de départ pour le Sud-Est et, en lots, vers Toulouse.",
      "Toulouse : le siège de l’entreprise (les lots y arrivent à Muret, au sud de Toulouse). Point de départ pour le Sud-Ouest, et livraisons avec la remorque de l’entreprise.",
      "Vocabulaire : en interne, on parle de « centre logistique ». Avec un client, jamais « entrepôt », jamais de port, jamais de conteneur : « votre voiture est en préparation ».",
    ],
  },
  {
    title: "Les arrivées de conteneurs (interne)",
    list: [
      "Les voitures arrivent par conteneurs. Chaque arrivée suit des étapes : documents complets, en mer, avis d’arrivée, dédouanement, livraison au centre, dépotage, en stock (voir le module « Administratif et suivi des conteneurs » et l’outil Conteneurs).",
      "Au dépotage, chaque voiture est relevée (VIN, couleur, état) : c’est la base du stock et de l’attribution aux clients.",
      "Vous anticipez : dès qu’une arrivée est annoncée, vous savez quels clients pourront être livrés et depuis quel centre.",
      "Ces informations ne sont jamais racontées aux clients : ni conteneur, ni port, ni importation.",
    ],
  },
  {
    title: "La remorque de l’entreprise",
    list: [
      "Au maximum 2 voitures par trajet.",
      "Idéale pour les livraisons proches d’un centre, ou deux clients sur le même trajet.",
      "Pas de nuit avec une remorque chargée près de Paris : risque de vol et de dégradation. On organise le trajet pour charger et livrer sans stationner la nuit avec les voitures dessus.",
      "Les temps de repos du conducteur sont respectés : pauses régulières, pas de trajet de nuit à rallonge, pas de journée de conduite interminable. La sécurité passe avant la date.",
      "Le coût réel d’un trajet en remorque compte aussi : carburant, péages, temps du conducteur, éventuellement hôtel. On compare avec un transporteur.",
    ],
  },
  {
    title: "Les transporteurs partenaires : Rabouin",
    text: [
      "Rabouin est aujourd’hui notre principal transporteur partenaire (camions porte-voitures). Il transporte à la voiture, en lot ou en camion complet. Ses prix comprennent en général une indexation carburant (TGO) qui varie chaque semaine.",
      "Tarifs réels enregistrés (HT, INTERNES, jamais montrés à un client) :",
    ],
    list: [
      "Livraison client à Compiègne : 250 € HT par livraison.",
      "Gennevilliers → Guingamp (22) : 466,66 € HT par voiture.",
      "Gennevilliers → Le Conquet (29) : 466,66 € HT par voiture.",
      "Gennevilliers → Carentan (50) : 667,03 € HT par voiture (demande urgente avant Noël : l’urgence coûte cher).",
      "Gennevilliers → La Monnerie-le-Montel (63) : 420,28 € HT par voiture (délai 10 à 15 jours).",
      "Gennevilliers → La Coquille (24) : 545,39 € HT par voiture.",
      "Camion complet Gennevilliers → Muret (13 à 14 voitures) : 2 416,54 € HT, soit environ 175 à 185 € par voiture. Le camion porte-voitures a besoin d’un accès poids lourd.",
      "Fos-sur-Mer → Muret, lot de 5 voitures : 1 294,10 € HT, soit environ 260 € par voiture.",
      "Les autres tarifs (stockage, préparation, dépotage, relevé VIN chez nos partenaires de Gennevilliers et de Fos) sont dans la table des tarifs logistiques : consultez-la avant toute décision.",
    ],
  },
  {
    title: "Lire ces chiffres : la leçon principale",
    list: [
      "Une voiture seule sur une longue distance coûte cher : 420 à 670 € HT.",
      "La même voiture dans un camion complet coûte environ 175 à 185 € HT : 2 à 3 fois moins.",
      "Un lot de 5 sur une distance moyenne revient à environ 260 € HT par voiture.",
      "L’urgence se paie : la livraison pressée avant Noël était la plus chère de la liste.",
      "Conclusion : on regroupe dès qu’on peut, on anticipe, et on compare toujours le coût par voiture.",
      "Le client, lui, paie un forfait : 350 € de livraison et préparation pour une Confort ou une Confort Plus, partout en France métropolitaine (450 à 890 € selon la zone pour une Essentielle ou une commande passée avant le 24 décembre 2026). Si le transport réel coûte plus que ce forfait, l’entreprise perd de l’argent sur la livraison : c’est vous qui protégez la marge.",
    ],
  },
  {
    title: "Où trouver l’information dans les outils",
    list: [
      "Partenaires et contacts : la fiche partenaire (partenaires, contacts, rôle, téléphone, e-mail, absences).",
      "Tarifs : la table des tarifs logistiques (service, unité, prix, HT ou TTC, conditions, source, date).",
      "Factures : rangées par partenaire et par dossier, avec le type de coût ; la vue des coûts par dossier montre ce que chaque livraison a vraiment coûté.",
      "Journal logistique : chaque échange, chaque décision, chaque mail envoyé à un partenaire y est noté avec le partenaire concerné.",
      "Chaque livraison confiée à un partenaire est rattachée à la réservation (partenaire de livraison et coût HT).",
    ],
  },
];

const RESEAU_QUIZ: Question[] = [
  { q: "Quel est le plus grand centre logistique ?", options: ["Gennevilliers", "Fos-sur-Mer", "Toulouse", "Compiègne"], answer: 0, why: "Gennevilliers est le plus grand ; Fos pour le Sud ; Toulouse est le siège." },
  { q: "Combien de voitures la remorque de l’entreprise peut-elle porter au maximum ?", options: ["2", "4", "13", "1"], answer: 0, why: "Au-delà, on passe par un transporteur." },
  { q: "Peut-on passer la nuit avec une remorque chargée près de Paris ?", options: ["Non : risque de vol et de dégradation", "Oui, sur n’importe quel parking", "Oui, si on ferme la voiture", "Oui, devant un hôtel"], answer: 0, why: "On organise le trajet pour ne pas stationner la nuit avec les voitures." },
  { q: "Combien coûte le camion complet Gennevilliers → Muret (13 à 14 voitures) ?", options: ["2 416,54 € HT, soit environ 175 à 185 € par voiture", "250 € HT", "667,03 € HT par voiture", "Gratuit"], answer: 0, why: "Le camion complet divise le coût par voiture." },
  { q: "Combien coûte Gennevilliers → Guingamp (22) pour une voiture ?", options: ["466,66 € HT", "250 € HT", "2 416,54 € HT", "1 294,10 € HT"], answer: 0, why: "Tarif Rabouin enregistré, TGO incluse." },
  { q: "Combien coûte le lot de 5 Fos-sur-Mer → Muret ?", options: ["1 294,10 € HT, soit environ 260 € par voiture", "466,66 € HT", "2 416,54 € HT", "5 000 € HT"], answer: 0, why: "Un lot réduit fortement le coût par voiture." },
  { q: "Pourquoi Gennevilliers → Carentan (50) était-il le tarif le plus cher ?", options: ["Parce que c’était une demande urgente avant Noël : l’urgence se paie", "Parce que Carentan est à l’étranger", "Parce que la voiture était plus lourde", "C’est une erreur"], answer: 0, why: "Anticiper coûte moins cher." },
  { q: "Ces tarifs transporteurs peuvent-ils être montrés à un client ?", options: ["Non, jamais : ils sont internes", "Oui, pour justifier le prix", "Oui, s’il le demande", "Oui, sur le site"], answer: 0, why: "Le client paie un forfait, pas le tarif du transporteur." },
  { q: "Un client demande où est sa voiture. Que répondez-vous ?", options: ["« Votre voiture est en préparation ; on vous appelle pour fixer le jour »", "« Au port de Fos »", "« Dans un conteneur »", "« À l’entrepôt de Gennevilliers »"], answer: 0, why: "Jamais entrepôt, port, conteneur ni importation avec un client." },
  { q: "Le transport réel d’une voiture coûte plus que le forfait payé par le client. Que se passe-t-il ?", options: ["L’entreprise perd de l’argent sur la livraison : il faut regrouper ou trouver mieux", "Rien, ce n’est pas grave", "On facture la différence au client", "On annule la vente"], answer: 0, why: "C’est vous qui protégez la marge logistique." },
  { q: "Qu’est-ce que la TGO dans les tarifs Rabouin ?", options: ["L’indexation carburant, qui varie chaque semaine", "Une taxe de garage", "Le prix de la voiture", "Une remise"], answer: 0, why: "Un tarif peut donc varier légèrement d’une semaine à l’autre." },
  { q: "Où note-t-on chaque échange avec un partenaire ?", options: ["Dans le journal logistique, avec le partenaire concerné", "Nulle part", "Dans un carnet personnel", "Sur WhatsApp seulement"], answer: 0, why: "Règle du fondateur : chaque échange est tracé." },
];

const RESEAU_MODULE: Module = {
  key: "logistique-reseau",
  audience: "logistique",
  icon: "🗺️",
  title: "Le réseau logistique, la remorque et les transporteurs",
  summary: "Votre mission, les trois points de départ (Gennevilliers, Fos-sur-Mer, Toulouse), les arrivées de conteneurs, la remorque (2 voitures maximum), Rabouin et ses tarifs réels (internes), et la leçon du coût par voiture.",
  lessons: RESEAU_LESSONS,
  say: [
    "Au client : « Votre voiture est en préparation. Dès que le transporteur confirme, nous vous appelons pour fixer le jour. »",
    "Au transporteur : « Pour ce lot, quel est votre prix par voiture HT, TGO comprise, et la date de chargement ? »",
    "En interne : « Camion complet Gennevilliers → Muret : environ 180 € par voiture, contre 420 à 670 € pour une voiture seule. On regroupe. »",
  ],
  never: [
    "Dire « entrepôt », citer un port, parler de conteneur ou d’importation à un client.",
    "Montrer un tarif transporteur à un client.",
    "Charger plus de 2 voitures sur la remorque, ou passer la nuit avec une remorque chargée près de Paris.",
    "Faire rouler un conducteur sans respecter ses temps de repos.",
    "Valider un transport sans comparer le coût par voiture.",
  ],
  quiz: RESEAU_QUIZ,
};

/* ───────────────────────────── L2 : les missions (devis, comparer, regrouper, partenaires, factures) */
const MISSIONS_LESSONS: Lesson[] = [
  {
    title: "Pour chaque client : la meilleure solution",
    list: [
      "1. Où est le client ? Département, accès (une rue étroite empêche parfois un camion porte-voitures : il faut le savoir avant).",
      "2. Quel centre a une voiture disponible pour lui (modèle, couleur) ?",
      "3. Quelles solutions ? Remorque de l’entreprise, transporteur à la voiture, ajout à un lot ou à un camion complet déjà prévu.",
      "4. Combien par voiture, et dans quel délai ?",
      "5. On choisit la solution la plus rapide au coût raisonnable, et on informe le commercial, qui fixe la date avec le client.",
    ],
  },
  {
    title: "Demander un devis correctement",
    list: [
      "Toujours par écrit (e-mail), avec : point de départ exact, adresse de livraison ou ville, nombre de voitures, dimensions et poids si demandés, contraintes d’accès, date souhaitée.",
      "Demander le prix HT par voiture, TGO comprise ou non, les frais annexes (attente, deuxième passage, hayon), le délai de chargement et de livraison.",
      "Demander au moins deux devis pour un nouveau trajet : on ne garde pas un transporteur par habitude.",
      "Chaque devis reçu est rangé dans les tarifs logistiques (partenaire, service, unité, prix, HT, conditions, source, date), même s’il n’est pas retenu : il sert de référence.",
    ],
  },
  {
    title: "Comparer : camion complet ou voiture seule",
    list: [
      "Le bon indicateur : le coût par voiture livrée, pas le prix total du devis.",
      "Exemple : 5 clients en Bretagne. Option A : 5 voitures seules à environ 466 € HT = environ 2 330 € HT. Option B : un lot de 5 sur un même camion, avec un prix par voiture nettement plus bas, plus un ou deux jours d’attente. On calcule les deux, on présente le choix au fondateur si l’écart de délai est important.",
      "Camion complet Gennevilliers → Muret : 2 416,54 € HT pour 13 à 14 voitures, soit environ 175 à 185 € par voiture. Une voiture seule sur une distance comparable coûterait 2 à 3 fois plus.",
      "Attention au faux bon plan : un camion complet qui attend trois semaines d’être rempli peut faire perdre des ventes. Le délai a aussi une valeur.",
    ],
  },
  {
    title: "Regrouper les livraisons par région",
    list: [
      "Chaque semaine, regardez les réservations confirmées par région et par centre de départ.",
      "Deux clients proches ? Une seule tournée, ou un lot chez le transporteur.",
      "Un client isolé ? On cherche s’il peut rejoindre un lot existant, ou on prévoit la remorque sur un trajet déjà prévu.",
      "On prévient le commercial dès qu’une tournée se prépare dans une région : il peut proposer une date proche à d’autres prospects de cette région, ce qui aide à vendre.",
    ],
  },
  {
    title: "Trouver de nouveaux partenaires",
    list: [
      "Transporteurs : porte-voitures, dépanneurs avec plateau, convoyeurs. Objectif : couvrir chaque région avec au moins deux solutions.",
      "Partenaires logistiques : stockage, préparation, centres plus proches de nos clients.",
      "Partenaire de financement : un organisme qui pourrait proposer des mensualités aux clients ou financer le stock. Vous préparez les contacts et les informations ; le fondateur décide.",
      "Chaque contact est rangé tout de suite dans la fiche partenaire (nom, rôle, e-mail, téléphone, périmètre, absences), jamais seulement dans une note.",
      "Premier contact par téléphone ou e-mail, présentation simple : « NeoDrive, marque toulousaine de voitures sans permis, nous livrons partout en France et cherchons un partenaire de transport dans votre région. »",
    ],
  },
  {
    title: "Contrôler chaque facture",
    list: [
      "Chaque facture reçue est rangée tout de suite : rattachée au partenaire, au dossier (expédition ou livraison) et au type de coût.",
      "On la compare au tarif enregistré ou au devis accepté : même service, même unité, HT ou TTC, TGO comprise ou non.",
      "Si la facture est plus chère que le tarif enregistré : on le signale au fondateur avec l’écart chiffré (« facture 545 € HT, tarif enregistré 466,66 € HT, écart 78,34 € »), avant tout paiement.",
      "On vérifie aussi les doublons (même livraison facturée deux fois), les créneaux payés mais annulés (ils peuvent donner un avoir à réutiliser, noté dans la fiche du partenaire) et les frais non prévus.",
      "On ne paie jamais une facture soi-même et on n’accepte jamais un nouveau tarif sans accord du fondateur.",
    ],
  },
  {
    title: "Exemple d’échange avec un transporteur",
    list: [
      "Vous : « Bonjour, c’est [votre prénom] de NeoDrive. J’ai trois voitures à livrer en Bretagne la semaine prochaine depuis Gennevilliers : Guingamp, Lannion et Morlaix. Vous pouvez me faire un prix par voiture HT, TGO comprise, si on les charge ensemble ? »",
      "Transporteur : « Pour trois, je peux faire un meilleur prix qu’à l’unité, chargement mardi, livraison jeudi ou vendredi. »",
      "Vous : « Parfait. Vous me l’envoyez par écrit, avec les conditions d’accès ? Je vous confirme aujourd’hui avant 16 h. »",
      "Puis : devis rangé dans les tarifs, comparaison avec le tarif unitaire connu (466,66 € HT pour Guingamp), échange noté dans le journal logistique, et information au commercial pour fixer les dates avec les clients.",
    ],
  },
];

const MISSIONS_QUIZ: Question[] = [
  { q: "Quel est le bon indicateur pour comparer deux solutions de transport ?", options: ["Le coût par voiture livrée, avec le délai", "Le prix total du devis seul", "Le nom du transporteur", "La couleur du camion"], answer: 0, why: "On compare à unité égale, sans oublier le délai." },
  { q: "Comment demande-t-on un devis ?", options: ["Par écrit, avec départ, arrivée, nombre de voitures, accès et date ; prix HT par voiture, TGO et frais annexes", "Par téléphone, sans trace", "On ne demande jamais de devis", "Par SMS au client"], answer: 0, why: "Un devis écrit sert de référence pour contrôler la facture." },
  { q: "Un devis n’est pas retenu. Que faites-vous ?", options: ["Je le range quand même dans les tarifs logistiques : il sert de référence", "Je le jette", "Je l’envoie au client", "Je l’oublie"], answer: 0, why: "Tout prix reçu est rangé." },
  { q: "Une facture est plus chère que le tarif enregistré. Que faites-vous ?", options: ["Je signale l’écart chiffré au fondateur avant tout paiement", "Je la paie sans rien dire", "Je la jette", "Je demande au client de payer la différence"], answer: 0, why: "Règle du fondateur : signaler l’écart avec les tarifs connus." },
  { q: "Un créneau de livraison a été payé puis annulé. Que vérifiez-vous ?", options: ["Qu’il donne un avoir à réutiliser, noté dans la fiche du partenaire", "Rien", "Qu’il est remboursé au client", "Qu’on peut le facturer deux fois"], answer: 0, why: "Les avoirs se notent dans la fiche du partenaire." },
  { q: "Un nouveau transporteur vous donne ses coordonnées. Où les rangez-vous ?", options: ["Dans la fiche partenaire (contacts), tout de suite", "Dans mon téléphone personnel seulement", "Dans une note perdue", "Nulle part"], answer: 0, why: "Jamais seulement dans une note." },
  { q: "Pourquoi prévenir le commercial quand une tournée se prépare dans une région ?", options: ["Il peut proposer une date proche à d’autres prospects de la région", "Pour qu’il conduise le camion", "Pour annuler les ventes", "Ce n’est pas utile"], answer: 0, why: "La logistique aide à vendre." },
  { q: "Un camion complet est très bon marché mais ne partira que dans trois semaines. Vous…", options: ["Comparez avec le coût du retard (ventes perdues, clients mécontents) et présentez le choix au fondateur si besoin", "Le prenez toujours", "Le refusez toujours", "Ne dites rien au commercial"], answer: 0, why: "Le délai a aussi une valeur." },
  { q: "Qui décide d’un partenaire de financement ?", options: ["Le fondateur ; vous préparez les contacts et les informations", "Vous seule", "Le transporteur", "Le client"], answer: 0, why: "Vous préparez, le fondateur décide." },
  { q: "Avant de choisir un camion porte-voitures, que vérifier chez le client ?", options: ["L’accès (rue étroite, accès poids lourd)", "Sa couleur préférée", "Son signe astrologique", "Rien"], answer: 0, why: "Un camion qui ne peut pas passer, c’est une livraison ratée." },
  { q: "Combien de devis demander pour un nouveau trajet ?", options: ["Au moins deux", "Un seul, toujours le même transporteur", "Aucun", "Vingt"], answer: 0, why: "On ne garde pas un transporteur par habitude." },
];

const MISSIONS_MODULE: Module = {
  key: "logistique-missions",
  audience: "logistique",
  icon: "🚚",
  title: "Vos missions : devis, comparer, regrouper, partenaires, factures",
  summary: "Trouver la meilleure solution pour chaque client, demander et comparer les devis (coût par voiture), regrouper par région, trouver de nouveaux transporteurs et partenaires, contrôler chaque facture contre le tarif enregistré.",
  lessons: MISSIONS_LESSONS,
  say: [
    "« Vous pouvez me faire un prix par voiture HT, TGO comprise, si on les charge ensemble ? Vous me l’envoyez par écrit ? »",
    "« NeoDrive, marque toulousaine de voitures sans permis : nous livrons partout en France et cherchons un partenaire de transport dans votre région. »",
    "Au fondateur : « Facture 545 € HT, tarif enregistré 466,66 € HT : écart de 78,34 €. Je bloque le paiement en attendant ton accord ? »",
  ],
  never: [
    "Accepter un tarif ou un devis par téléphone sans écrit.",
    "Payer une facture ou accepter un nouveau tarif sans l’accord du fondateur.",
    "Laisser une facture ou un devis non rangé.",
    "Garder un contact partenaire seulement dans une note ou dans son téléphone.",
    "Choisir un transport sans comparer le coût par voiture et le délai.",
  ],
  quiz: MISSIONS_QUIZ,
};

/* ───────────────────────────── L3 : sécuriser chaque livraison */
const SECURITE_LESSONS: Lesson[] = [
  {
    title: "Le système sécurisé : 5 verrous",
    list: [
      "1. La bonne voiture au bon client : le VIN de la voiture chargée correspond au VIN attribué à la réservation (modèle, couleur). On vérifie au chargement, et encore à la livraison.",
      "2. Le paiement vérifié avant la remise des clés : le virement instantané est reçu et vérifié sur le compte de l’entreprise. Une capture d’écran envoyée par le client n’est pas une preuve suffisante.",
      "3. Les photos à la livraison : la voiture sous tous les angles, le compteur, le client avec la voiture si il est d’accord. Elles protègent contre les litiges (« elle était rayée »).",
      "4. Le bon de livraison signé par le client : date, VIN, état de la voiture, réserves éventuelles.",
      "5. Le dossier carte grise complet : sans lui, le client ne peut pas avoir sa carte grise définitive.",
    ],
  },
  {
    title: "Le jour de la livraison, dans l’ordre",
    list: [
      "Déchargement, vérification de la voiture avec le client (état, équipement).",
      "Prise en main : explication de la voiture, de la recharge (environ 6 heures sur une prise normale), des commandes.",
      "Essai par le client.",
      "Virement instantané à la livraison, vérifié comme reçu.",
      "Remise des clés, du certificat de conformité et des documents ; signature du bon de livraison ; photos.",
      "Information immédiate au commercial et au fondateur : livrée, payée, dossier complet ou pièces manquantes.",
    ],
  },
  {
    title: "Le dossier carte grise",
    list: [
      "Pièces à réunir : pièce d’identité du client, justificatif de domicile, documents signés (mandat, demande), certificat de conformité de la voiture, bon de livraison et facture.",
      "Le nom et l’adresse doivent être ceux de la facture et du bon de livraison.",
      "Un dossier incomplet bloque tout : vous le signalez le jour même et vous relancez jusqu’à ce qu’il soit complet.",
      "On ne promet jamais au client un délai pour la carte grise définitive : c’est l’administration qui l’envoie. Il roule avec le certificat provisoire.",
    ],
  },
  {
    title: "Le stock et les couleurs",
    list: [
      "Vous savez à tout moment combien de voitures sont disponibles, où (Gennevilliers, Fos-sur-Mer, Toulouse), en quelle couleur et dans quel état.",
      "Une voiture attribuée à un client n’est plus disponible pour un autre : on met à jour le stock dès l’attribution.",
      "Le commercial ne promet jamais une couleur sans votre confirmation. Vous lui dites ce qui est disponible, et où.",
      "Un écart entre le stock réel et le stock dans l’outil est signalé tout de suite au fondateur.",
    ],
  },
  {
    title: "La sensibilité commerciale : une date est une promesse",
    list: [
      "Une date de livraison annoncée au client est une promesse de l’entreprise. Si elle n’est pas tenue, le client perd confiance, et parfois annule.",
      "Vous ne donnez au commercial une date que lorsqu’elle est confirmée par le transporteur. Avant, vous parlez de fenêtre (« semaine prochaine, à confirmer »).",
      "Un retard ? Vous prévenez le commercial dès que vous le savez, pas la veille, avec une nouvelle proposition. C’est le commercial qui informe le client, en principe.",
      "Si vous parlez vous-même à un client : calme, écoute, et méthode du module « client mécontent ». Pas de « pardon » : « je suis désolée pour ce désagrément ». Pas de « entrepôt », pas de conteneur.",
      "Script : « Bonjour Madame Leroy, c’est [votre prénom] de NeoDrive, je m’occupe de votre livraison. Le transporteur a dû décaler son passage : je vous propose jeudi entre 9 h et 12 h, ou vendredi après-midi. Qu’est-ce qui vous arrange le mieux ? »",
    ],
  },
  {
    title: "Ce que vous rangez tout de suite",
    list: [
      "Chaque document reçu (facture, devis, photo, bon de livraison, message d’un partenaire) est lu, extrait et rangé sans attendre qu’on vous le demande.",
      "Une livraison confiée à un partenaire : partenaire de livraison et coût HT sur la réservation.",
      "Un échange avec un partenaire : dans le journal logistique.",
      "Une décision : dans le journal logistique, et on ne la note comme « faite » que si elle a été clairement décidée.",
      "Puis, en une ligne au fondateur : ce qui a été rangé, et l’écart éventuel avec les tarifs connus.",
    ],
  },
];

const SECURITE_QUIZ: Question[] = [
  { q: "Quand remet-on les clés au client ?", options: ["Une fois le virement instantané reçu et vérifié sur le compte", "Dès que le client montre une capture d’écran", "Avant l’essai", "Quand il promet de payer demain"], answer: 0, why: "Une capture d’écran n’est pas une preuve suffisante." },
  { q: "Comment s’assurer que la bonne voiture va au bon client ?", options: ["Vérifier le VIN attribué à la réservation au chargement et à la livraison", "Prendre la première voiture grise", "Demander au transporteur de choisir", "Ce n’est pas important"], answer: 0, why: "Le VIN est lié à la réservation et au dossier carte grise." },
  { q: "À quoi servent les photos à la livraison ?", options: ["À protéger contre les litiges sur l’état de la voiture", "À publier sans accord sur les réseaux", "À rien", "À décorer le CRM"], answer: 0, why: "Avec le bon de livraison signé, elles prouvent l’état à la remise." },
  { q: "Que contient le bon de livraison signé ?", options: ["La date, le VIN, l’état de la voiture et les réserves éventuelles", "Le prix d’achat de la voiture", "Les tarifs du transporteur", "Rien"], answer: 0, why: "Il est signé par le client." },
  { q: "Le dossier carte grise d’un client est incomplet. Vous…", options: ["Le signalez le jour même et relancez jusqu’à ce qu’il soit complet", "L’envoyez quand même", "Attendez que le client y pense", "Le complétez à sa place en signant"], answer: 0, why: "Personne ne signe à la place d’un client." },
  { q: "Le commercial veut promettre une voiture rouge à un client. Que faut-il ?", options: ["Votre confirmation de la couleur disponible dans le stock", "Rien, il peut promettre", "L’accord du transporteur", "Une remise"], answer: 0, why: "On ne promet jamais une couleur sans vérifier le stock." },
  { q: "Quand donnez-vous une date de livraison au commercial ?", options: ["Quand elle est confirmée par le transporteur", "Dès la réservation, au hasard", "Jamais", "Après la livraison"], answer: 0, why: "Une date annoncée est une promesse." },
  { q: "Vous apprenez un retard du transporteur. Quand prévenir le commercial ?", options: ["Tout de suite, avec une nouvelle proposition", "La veille de la livraison", "Après la date prévue", "Jamais"], answer: 0, why: "Plus on prévient tôt, plus le client reste confiant." },
  { q: "Vous parlez à un client de son retard. Quelle phrase est correcte ?", options: ["« Je suis désolée pour ce désagrément : je vous propose jeudi matin ou vendredi après-midi »", "« Pardon, votre voiture est encore à l’entrepôt »", "« Le conteneur est en retard au port »", "« Ce n’est pas ma faute »"], answer: 0, why: "Pas de « pardon », pas d’entrepôt, pas de conteneur." },
  { q: "Un transporteur vous envoie une facture. Que faites-vous ?", options: ["Je la range tout de suite (partenaire, dossier, type de coût) et je signale l’écart éventuel", "Je la garde dans mes e-mails", "Je la transmets au client", "Je l’ignore"], answer: 0, why: "Rangement automatique, puis une ligne au fondateur." },
  { q: "Que fait-on juste après une livraison réussie ?", options: ["On informe le commercial et le fondateur : livrée, payée, dossier complet ou pièces manquantes", "Rien", "On attend une semaine", "On envoie le RIB à nouveau"], answer: 0, why: "Tout le monde doit avoir la même information." },
];

const SECURITE_MODULE: Module = {
  key: "logistique-securite",
  audience: "logistique",
  icon: "🔐",
  title: "Sécuriser chaque livraison : VIN, paiement, photos, carte grise, stock",
  summary: "Les 5 verrous (bonne voiture, paiement vérifié avant les clés, photos, bon de livraison signé, dossier carte grise), le stock et les couleurs, et la sensibilité commerciale des dates promises.",
  lessons: SECURITE_LESSONS,
  say: [
    "Au client : « Je m’occupe de votre livraison. Je vous propose jeudi entre 9 h et 12 h, ou vendredi après-midi. Qu’est-ce qui vous arrange le mieux ? »",
    "Au commercial : « Date confirmée par le transporteur : mardi matin. Voiture grise, VIN vérifié. »",
    "Au fondateur : « Livrée, virement reçu et vérifié, bon de livraison signé, photos prises ; dossier carte grise : il manque le justificatif de domicile. »",
  ],
  never: [
    "Remettre les clés avant d’avoir vérifié le virement sur le compte.",
    "Charger une voiture sans vérifier son VIN contre la réservation.",
    "Donner une date ou une couleur au commercial avant confirmation.",
    "Envoyer un dossier carte grise incomplet, ou signer quoi que ce soit à la place d’un client.",
    "Dire « pardon », « entrepôt », ou parler de conteneur ou d’importation à un client.",
  ],
  quiz: SECURITE_QUIZ,
};

/* ───────────────────────────── L4 : le flux complet, l’arrivée des lots et l’inventaire (ajouté le 15/12/2026) */
const FLUX_LESSONS: Lesson[] = [
  {
    title: "⚠️ Règle absolue : ce qui est interne reste interne",
    text: [
      "Ce module parle de ports, de conteneurs, de dédouanement et de fournisseurs : c’est votre travail, et c’est INTERNE. Avec un client, au téléphone, par message ou le jour de la livraison, on ne dit jamais « importation », « import », « Chine », « usine », « entrepôt », « port » ni « conteneur ».",
    ],
    list: [
      "On dit : « centre logistique », « votre voiture est en préparation », « la voiture part de chez nous ».",
      "Origine : « NeoDrive est une marque toulousaine ». Jamais de pays ni de lieu de fabrication, jamais NeoDrive présentée comme fabricant.",
      "Modèle : « vente directe de la marque au particulier, sans intermédiaire, première main ».",
      "Délai : « 1 à 4 semaines » pour la Confort en stock ; pas de date ferme avant la confirmation du transporteur.",
      "Paiement : « virement instantané à la livraison », aucun acompte pour un particulier.",
    ],
  },
  {
    title: "Le flux complet d’une voiture",
    list: [
      "1. Commande au fournisseur par le fondateur, par lots (un conteneur de 40 pieds contient environ 9 voitures ; parfois aussi des pièces détachées).",
      "2. Transport maritime. La plupart des conteneurs arrivent au Havre ; certains arrivent à Fos-sur-Mer. Une grosse commande de 60 voitures est prévue sur un navire direct vers Le Havre (dossiers dans l’outil Conteneurs).",
      "3. Arrivée : avis d’arrivée de la compagnie, dédouanement par le transitaire, puis transport du conteneur jusqu’au centre logistique.",
      "4. Gennevilliers (arrivées du Havre) : dépotage, relevé des VIN, préparation et stockage chez nos partenaires DLS (J.-C. Barjot) et Transports Ansquer (Martin).",
      "5. Fos-sur-Mer : CMS Logistique récupère le conteneur au port, le dépote et stocke les voitures sous douane (90 jours pour dédouaner).",
      "6. Toulouse / Muret : petit dépôt au siège, approvisionné en lots par camion (depuis Gennevilliers ou Fos) ; départ des tournées en remorque du fondateur.",
      "7. Livraison au client : remorque de l’entreprise (2 voitures maximum) ou transporteur partenaire (Rabouin aujourd’hui ; d’autres à trouver).",
    ],
  },
  {
    title: "Ce que coûte une arrivée (tarifs enregistrés, HT, internes)",
    list: [
      "Transport d’un conteneur Le Havre → Gennevilliers : 1 700 € HT pour 2 conteneurs, plus une surcharge carburant de 12 % (facture Ansquer Fac-000383, 11/12/2026).",
      "Frais de dossier à l’arrivée (même facture) : dédouanement 230 €, frais de la compagnie 210 €, TID/TC 110 €, frais administratifs 150 € ; frais de manutention du terminal refacturés.",
      "Gennevilliers, Transports Ansquer : dépotage 400 € HT par conteneur (environ 44 € par voiture), relevé châssis/VIN 25 € HT, préparation 20 € HT par voiture, stockage 15 € HT par voiture et par mois.",
      "Fos-sur-Mer, CMS Logistique : traction port → site + dépotage 546 € HT par conteneur, préparation 20 € HT par voiture, stockage 1,50 € HT par voiture et par jour (négocié le 02/12, soit environ 45 € par mois).",
      "Estimation du fondateur (11/12) : environ 4 500 € HT de frais d’arrivée par conteneur, tout compris (port, douane, transport, prestataires).",
      "Lecture : le stockage à Fos coûte environ 3 fois plus cher par mois qu’à Gennevilliers. Une voiture qui dort longtemps à Fos coûte cher : on la livre ou on la regroupe vite.",
    ],
  },
  {
    title: "Planifier où vont les conteneurs à l’arrivée",
    text: ["Le fondateur décide ; vous préparez la proposition, chiffrée, une à deux semaines avant l’arrivée."],
    list: [
      "Regardez les réservations confirmées et les prospects chauds par région : où sont les clients qui attendent ?",
      "Comparez pour chaque lieu possible : coût d’arrivée (dépotage, transport depuis le port), coût de stockage par mois, place disponible, et coût du transport final vers les clients (par voiture).",
      "Exemple : des clients surtout dans le Sud-Ouest ? Un camion complet Gennevilliers → Muret coûte environ 180 € HT par voiture ; un lot de 5 Fos → Muret environ 260 € HT par voiture. Si le conteneur arrive à Fos, on prévoit le lot vers Muret dès le dépotage.",
      "Prévoyez le transport du port au centre avant l’arrivée : un conteneur qui attend au port génère des frais de stationnement.",
      "Envoyez la proposition au fondateur en une page : « Conteneur X (9 voitures, 3 rouges, 4 grises, 2 blanches), arrivée prévue le …, propose Gennevilliers chez Ansquer ; 5 clients réservés au nord de la Loire ; coût estimé … ».",
    ],
  },
  {
    title: "L’inventaire : savoir exactement ce qu’on a",
    list: [
      "Le fondateur donnait le 12/12 un stock de 30 voitures réparties sur plusieurs lieux, sans détail par lieu : votre premier travail est de tenir ce détail à jour.",
      "Pour chaque voiture : VIN, modèle, couleur, lieu (DLS, Ansquer, CMS, Muret), état (neuve, abîmée, chez le carrossier), statut (libre, attribuée à tel client, chargée, livrée). Tout est dans l’outil (suivi des voitures par conteneur).",
      "Une fois par semaine, demandez à chaque partenaire son état de stock par écrit et comparez-le à l’outil. Exemple réel : DLS annonçait le 04/12 9 voitures (3 rouges, 2 blanches, 4 grises, dont 3 grises libres) ; Ansquer annonçait le 08/12 5 voitures dont 1 grise abîmée chez le carrossier.",
      "Un écart (voiture introuvable, couleur différente, voiture abîmée non signalée) est signalé au fondateur le jour même.",
      "Process décidé avec DLS (08/12) : arrivée → déchargement → stockage → contrôle. Une voiture abîmée passe chez le carrossier partenaire avant d’être attribuée à un client.",
      "Standard de préparation chez Ansquer (décidé le 13/12) : emballage extérieur et étiquettes retirés, plastique des sièges gardé, recharge si besoin, coupe-circuit coupé, portes bien fermées ; le partenaire remet les clés au transporteur qui enlève.",
    ],
  },
  {
    title: "Trouver de nouveaux partenaires et de nouveaux centres",
    list: [
      "Demande du fondateur (13/12) : trouver 3 à 4 transporteurs en plus de Rabouin, et répartir les voitures dans plusieurs centres logistiques partenaires, pour livrer plus vite et moins cher.",
      "Méthode : à partir des départements de nos clients (CRM), repérez les régions où l’on vend le plus ; cherchez-y un transporteur (porte-voitures, dépanneur plateau) et, si le volume le justifie, un lieu de stockage sûr (cour fermée, hangar, accès poids lourd pour charger).",
      "Une liste de lieux de stockage déjà repérés existe dans la table des partenaires (statuts « à contacter », « contacté », « a répondu ») : commencez par la reprendre avant de chercher ailleurs.",
      "Pour chaque piste : prix (stockage par voiture et par mois, chargement), accès camion, sécurité, horaires, conditions (assurance, préavis). Rangez tout dans la fiche partenaire et les tarifs.",
      "Un nouveau centre n’est intéressant que s’il fait baisser le coût total par voiture livrée (stockage + transport) ou le délai : faites le calcul avant de le proposer au fondateur.",
    ],
  },
];

const FLUX_QUIZ: Question[] = [
  { q: "Un client demande d’où vient sa voiture. Quelle réponse est correcte ?", options: ["« NeoDrive est une marque toulousaine ; votre voiture part de notre centre logistique »", "« Elle arrive par conteneur au Havre »", "« Elle sort de l’usine »", "« Elle est à l’entrepôt »"], answer: 0, why: "Jamais importation, Chine, usine, entrepôt, port ni conteneur avec un client." },
  { q: "Où arrivent la plupart des conteneurs ?", options: ["Au Havre, puis les voitures vont à Gennevilliers", "À Toulouse directement", "À Lyon", "À Brest"], answer: 0, why: "Certains arrivent à Fos-sur-Mer (CMS Logistique)." },
  { q: "Combien de voitures environ dans un conteneur de 40 pieds ?", options: ["Environ 9", "Environ 60", "1", "30"], answer: 0, why: "Le dépotage Ansquer à 400 € par conteneur revient donc à environ 44 € par voiture." },
  { q: "Quels sont nos partenaires de stockage et de préparation à Gennevilliers ?", options: ["DLS et Transports Ansquer", "CMS Logistique", "Rabouin", "Le client"], answer: 0, why: "CMS Logistique est à Fos-sur-Mer ; Rabouin est transporteur." },
  { q: "Où le stockage coûte-t-il le plus cher par mois ?", options: ["À Fos (1,50 € par jour, environ 45 € par mois) contre 15 € par mois chez Ansquer", "Chez Ansquer", "C’est pareil partout", "C’est gratuit partout"], answer: 0, why: "Une voiture qui dort à Fos coûte environ 3 fois plus cher par mois." },
  { q: "Qui décide où va un conteneur à l’arrivée ?", options: ["Le fondateur, sur votre proposition chiffrée", "Le transporteur", "Le client", "Personne, c’est au hasard"], answer: 0, why: "Vous préparez : clients par région, coûts d’arrivée, stockage, transport final." },
  { q: "Un partenaire annonce une couleur différente de l’outil. Que faites-vous ?", options: ["Je signale l’écart au fondateur le jour même et je corrige après vérification", "Je ne dis rien", "Je change l’outil sans vérifier", "J’attends la fin du mois"], answer: 0, why: "Le stock dans l’outil doit être exact : le commercial promet des couleurs à partir de lui." },
  { q: "Une voiture arrive abîmée. Que se passe-t-il ?", options: ["Elle passe chez le carrossier partenaire avant d’être attribuée à un client", "On la livre quand même", "On la cache", "On la vend comme « occasion »"], answer: 0, why: "Process décidé avec DLS le 08/12." },
  { q: "Quand un nouveau centre logistique est-il intéressant ?", options: ["S’il fait baisser le coût total par voiture livrée (stockage + transport) ou le délai", "Toujours", "Jamais", "S’il est joli"], answer: 0, why: "On calcule avant de proposer." },
];

const FLUX_MODULE: Module = {
  key: "logistique-flux",
  audience: "logistique",
  icon: "🌊",
  title: "Le flux complet : arrivées, centres logistiques, planification et inventaire",
  summary: "La règle de vocabulaire avec les clients, le trajet d’une voiture du port au client (Le Havre → Gennevilliers chez DLS et Ansquer, Fos-sur-Mer chez CMS, Toulouse/Muret), les coûts d’arrivée enregistrés, comment proposer où va chaque conteneur, l’inventaire hebdomadaire et la recherche de nouveaux partenaires et centres.",
  lessons: FLUX_LESSONS,
  say: [
    "Au client : « Votre voiture est en préparation dans notre centre logistique ; nous vous appelons pour fixer le jour. »",
    "Au partenaire : « Pouvez-vous m’envoyer votre état de stock par écrit : VIN, couleur, état, et les voitures déjà attribuées ? »",
    "Au fondateur : « Conteneur de 9 voitures prévu le … : je propose Gennevilliers, 5 clients réservés au nord de la Loire, coût estimé … par voiture livrée. »",
  ],
  never: [
    "Dire « importation », « Chine », « usine », « entrepôt », « port » ou « conteneur » à un client.",
    "Laisser une voiture sans lieu, sans état ou sans statut dans l’outil.",
    "Laisser une voiture abîmée partir chez un client.",
    "Proposer un nouveau centre sans avoir calculé le coût par voiture livrée.",
  ],
  quiz: FLUX_QUIZ,
};

/* ───────────────────────────── L5 : la méthode (devis, grilles, comparer, optimiser, e-mails, exercices) — ajouté le 15/12/2026 */
const METHODE_LESSONS: Lesson[] = [
  {
    title: "Demander un devis : les informations à donner",
    list: [
      "Le point de départ exact : le centre (DLS ou Ansquer à Gennevilliers, CMS à Fos-sur-Mer, Toulouse/Muret), avec ses horaires de chargement (exemple : chargement possible à partir de 8 h, fermé le samedi).",
      "La destination : ville et code postal (l’adresse exacte du client seulement au transporteur retenu, au moment de la livraison).",
      "La fenêtre de dates : « chargement semaine 51, livraison au plus tard semaine 52 ».",
      "Le nombre de voitures et le type de transport : plateau (dépanneuse) ou porte-voitures ; voiture qui roule et se charge par ses propres moyens.",
      "Les dimensions de la voiture : 2,50 m de long, 1,30 m de large, 1,65 m de haut (fiche produit). Le poids : seulement s’il est écrit sur le certificat de conformité (COC) de la voiture ; sinon, on ne donne pas de chiffre au hasard.",
      "Les contraintes d’accès chez le client (rue étroite, pas d’accès poids lourd).",
      "Ce que vous demandez en retour : prix HT par voiture, carburant (TGO) compris ou non, frais annexes (attente, deuxième passage), délai de chargement et de livraison, assurance en cas de dommage pendant le transport.",
    ],
  },
  {
    title: "Les e-mails aux partenaires : la règle du fondateur",
    list: [
      "Chaque e-mail à un partenaire est envoyé avec le fondateur en copie : khelifamansour@hotmail.fr.",
      "Chaque e-mail commence par la ligne « MERCI DE RÉPONDRE À TOUS », pour que le fondateur reçoive aussi la réponse.",
      "Un objet clair : « Devis transport – 3 voitures Gennevilliers → Bretagne – S51 ».",
      "Court, poli, précis : les informations de la leçon précédente, en liste. Une demande par e-mail.",
      "Le bon interlocuteur : regardez la fiche partenaire (contacts, périmètre, absences). Exemple Rabouin : le Service Premium pour la région parisienne (dépanneuse, 3 à 5 jours), l’exploitation pour le reste de la France (10 à 15 jours, parfois plusieurs semaines) ; pendant les absences, les remplaçants indiqués dans la fiche.",
      "Après l’envoi : l’échange est noté dans le journal logistique avec le partenaire, et la réponse (prix, délai) est rangée dans les tarifs.",
    ],
  },
  {
    title: "Modèle d’e-mail de demande de devis",
    list: [
      "Objet : Devis transport – 2 voitures Gennevilliers → Finistère et Côtes-d’Armor – S02",
      "MERCI DE RÉPONDRE À TOUS",
      "Bonjour Monsieur …,",
      "Pourriez-vous me faire une proposition pour le transport de 2 voitures sans permis électriques (2,50 m × 1,30 m × 1,65 m, en état de rouler) :",
      "– enlèvement chez [centre], Gennevilliers (chargement à partir de 8 h, du lundi au vendredi) ;",
      "– livraison 1 : Brest (29) ; livraison 2 : Guingamp (22) ;",
      "– chargement semaine 2, livraison au plus tard semaine 3.",
      "Merci d’indiquer le prix HT par voiture, carburant compris ou non, les frais éventuels et vos délais. Les deux voitures peuvent-elles partir sur le même camion ?",
      "Bien cordialement, [votre prénom] – NeoDrive (copie : khelifamansour@hotmail.fr)",
    ],
  },
  {
    title: "Construire une grille de tarifs par partenaire",
    list: [
      "Une ligne par prix reçu : partenaire, trajet (départ → département), unité (voiture, lot, camion), prix HT, carburant inclus ou non, délai, date, source (e-mail de qui).",
      "Ajoutez la distance approximative du trajet, pour calculer le prix au kilomètre.",
      "Exemple réel Rabouin (HT, TGO comprise) : Guingamp (22) 466,66 € pour environ 490 km, soit environ 0,95 €/km ; Le Conquet (29) 466,66 € pour environ 610 km, environ 0,77 €/km ; La Monnerie-le-Montel (63) 420,28 € pour environ 430 km, environ 0,98 €/km ; La Coquille (24) 545,39 € pour environ 440 km, environ 1,24 €/km ; Carentan (50), demande urgente, 667,03 € pour environ 310 km, environ 2,15 €/km.",
      "Lots : camion complet Gennevilliers → Muret 2 416,54 € pour 13 à 14 voitures et environ 690 km, soit environ 180 € par voiture (environ 0,26 € par km et par voiture) ; lot de 5 Fos → Muret 1 294,10 €, environ 260 € par voiture.",
      "Une grille par partenaire, puis un tableau de comparaison par région : c’est ce tableau qui vous fait gagner du temps à chaque nouvelle livraison.",
    ],
  },
  {
    title: "Comparer : les 6 critères",
    list: [
      "1. Le coût par voiture livrée (HT, carburant compris), pas le prix total du devis.",
      "2. Le coût au kilomètre, pour repérer un prix anormal (l’urgence de Carentan coûtait plus du double au kilomètre).",
      "3. Le délai : date de chargement et date de livraison. Une livraison rapide aide à encaisser plus tôt et rassure le client.",
      "4. La fiabilité : dates tenues, réponses rapides, voitures livrées sans dégât. Notez chaque incident dans le journal.",
      "5. Les dommages et l’assurance : qui paie si la voiture est abîmée pendant le transport ? Demandez-le par écrit.",
      "6. Le groupage : plusieurs clients sur le même trajet font baisser le coût par voiture.",
    ],
  },
  {
    title: "Optimiser : le raisonnement simple",
    list: [
      "Partir du centre le plus proche qui a la bonne voiture (modèle, couleur).",
      "Grouper les livraisons par région et par semaine : deux clients en Bretagne la même semaine = un seul trajet.",
      "Utiliser les retours : une remorque qui revient à vide peut ramener une voiture vers un autre centre, ou livrer un client sur le chemin.",
      "Comparer remorque du fondateur et transporteur. Exemple réel (13/12) : la tournée du fondateur du 14 au 19/12 (5 clients) est estimée à environ 1 700 €, contre 5 × 450 € HT = 2 250 € chez Rabouin (2 000 € avec l’avoir disponible). Mais le temps du fondateur compte aussi : en régime normal, les livraisons passeront par les transporteurs.",
      "Comparer le coût du transport au forfait payé par le client (350 € pour une Confort commandée depuis le 24 décembre 2026 ; 450 à 890 € selon la zone pour une Essentielle ou une commande plus ancienne) : si le transport coûte plus, on cherche à grouper ou à trouver mieux.",
      "Anticiper : l’urgence coûte cher. Demandez les devis dès la réservation confirmée, pas la veille.",
    ],
  },
  {
    title: "Exercice 1 : choisir la meilleure option",
    text: ["Situation : 3 clients confirmés à Brest (29), Morlaix (29) et Lannion (22), voitures disponibles à Gennevilliers, livraison souhaitée sous 3 semaines. Le fondateur est déjà en tournée dans le Sud."],
    list: [
      "Question : que faites-vous, dans l’ordre ?",
      "Corrigé : 1) vérifier les 3 voitures (VIN, couleur) dans le stock ; 2) demander par e-mail (copie au fondateur, « MERCI DE RÉPONDRE À TOUS ») au moins deux devis pour un lot de 3 sur le même camion ; 3) comparer au tarif unitaire connu (environ 466 € HT par voiture pour la Bretagne) et au forfait payé par les clients ; 4) proposer au fondateur la meilleure option coût / délai ; 5) ranger les devis, noter l’échange dans le journal, donner la date confirmée au commercial.",
    ],
  },
  {
    title: "Exercice 2 : la facture qui ne colle pas",
    text: ["Situation : un transporteur facture 545,39 € HT une livraison en Dordogne, alors que le devis accepté était de 466,66 € HT."],
    list: [
      "Question : que faites-vous ?",
      "Corrigé : vous rangez la facture (partenaire, dossier, type de coût), vous calculez l’écart (78,73 € HT), vous vérifiez si un autre devis existait pour ce trajet (dans notre grille, La Coquille (24) était bien à 545,39 €), puis vous écrivez au fondateur en une ligne : « Facture 545,39 € HT ; devis enregistré pour ce trajet : … ; écart : … ; je bloque le paiement en attendant ton accord ? ».",
    ],
  },
  {
    title: "Exercice 3 : où envoyer le lot",
    text: ["Situation : un conteneur de 9 voitures arrive à Fos-sur-Mer. 4 clients réservés sont dans le Sud-Ouest, 2 en PACA, 3 voitures ne sont pas encore attribuées."],
    list: [
      "Question : que proposez-vous ?",
      "Corrigé (raisonnement) : les 2 clients de PACA partent de Fos directement ; pour les 4 du Sud-Ouest, un lot Fos → Muret (environ 260 € HT par voiture) puis livraison depuis Muret, en tournée groupée ; les 3 voitures libres : comparer le stockage à Fos (environ 45 € par mois chacune) avec un transfert vers Muret ou Gennevilliers selon les prospects chauds. Vous chiffrez et le fondateur décide.",
    ],
  },
  {
    title: "Exercice 4 : dans l’outil, simulez une demande de prix (rien ne part)",
    text: ["Cet exercice se fait dans votre espace, pas sur le papier. Ouvrez « Logistique », puis l’onglet « 📨 Cotations », et cliquez sur « 🎓 S’entraîner ». En mode entraînement, aucun e-mail n’est envoyé et aucun prestataire réel n’est contacté."],
    list: [
      "1) Écrivez le besoin en une phrase, par exemple « 1 voiture de Gennevilliers vers Lyon », puis « ✨ Remplir pour moi ». Vérifiez les cases.",
      "2) Cliquez sur « 👁 Voir ou modifier le message » : lisez le message qui partirait. Il commence par « MERCI DE RÉPONDRE À TOUS » et ne contient jamais le nom d’un client.",
      "3) Cliquez sur « 🎓 Simuler l’envoi (rien ne part) ». Une demande d’entraînement apparaît en jaune, avec quatre réponses d’exemple.",
      "4) Ouvrez chaque réponse avec « 📩 Lire ». L’une a un prix lu automatiquement, une autre a un supplément à calculer vous-même, une refuse, une ne répond pas.",
      "5) Notez le prix manquant avec « ✏️ Noter le prix » (pensez au supplément et à l’unité « par voiture »).",
      "6) Choisissez le meilleur avec « ✅ Retenir » : le corrigé s’affiche tout de suite et vous dit ce qui était juste.",
      "7) Recommencez autant de fois que vous voulez, puis effacez l’entraînement. Vous seul voyez vos entraînements.",
      "Quand l’exercice est réussi, vous êtes prêt à envoyer une vraie demande. À la fin du QCM, dites-nous ce qui n’était pas clair ou ce qui bloque dans l’outil.",
    ],
  },
];

const METHODE_QUIZ: Question[] = [
  { q: "Qui met-on en copie de chaque e-mail à un partenaire ?", options: ["Le fondateur : khelifamansour@hotmail.fr", "Le client", "Personne", "Tous les transporteurs"], answer: 0, why: "Règle du fondateur." },
  { q: "Par quelle ligne commence chaque e-mail à un partenaire ?", options: ["« MERCI DE RÉPONDRE À TOUS »", "« Urgent !!! »", "« Comme convenu »", "Rien de particulier"], answer: 0, why: "Pour que le fondateur reçoive aussi la réponse." },
  { q: "Que donnez-vous dans une demande de devis ?", options: ["Départ exact et horaires, ville de destination, fenêtre de dates, nombre de voitures, plateau ou porte-voitures, dimensions, accès", "Le prix de vente de la voiture", "Le nom et le téléphone de tous les clients", "Rien, le transporteur devine"], answer: 0, why: "L’adresse exacte du client va seulement au transporteur retenu, au moment de la livraison." },
  { q: "Le transporteur demande le poids de la voiture, qui n’est pas dans la fiche. Vous…", options: ["Le reprenez sur le certificat de conformité (COC) ; s’il n’y est pas, vous le faites vérifier, sans inventer", "Dites « environ 300 kg » au hasard", "Refusez de répondre", "Inventez un chiffre"], answer: 0, why: "Jamais de caractéristique technique inventée." },
  { q: "Gennevilliers → Guingamp : 466,66 € HT pour environ 490 km. Quel prix au kilomètre ?", options: ["Environ 0,95 €/km", "Environ 9,50 €/km", "Environ 0,10 €/km", "Environ 4,66 €/km"], answer: 0, why: "466,66 ÷ 490 ≈ 0,95." },
  { q: "Quel est le coût par voiture d’un camion complet Gennevilliers → Muret (2 416,54 € HT, 13 à 14 voitures) ?", options: ["Environ 180 €", "Environ 2 400 €", "Environ 50 €", "Environ 600 €"], answer: 0, why: "Le groupage divise le coût par voiture." },
  { q: "Quels sont les critères pour comparer deux transporteurs ?", options: ["Coût par voiture, coût au km, délai, fiabilité, dommages et assurance, possibilité de grouper", "Seulement le prix total", "Seulement la sympathie", "Le premier qui répond"], answer: 0, why: "Les 6 critères." },
  { q: "Trois clients en Bretagne la même semaine. Le bon réflexe ?", options: ["Demander un devis pour un lot sur le même camion et comparer au tarif unitaire", "Trois devis séparés, sans comparer", "Livrer un client par mois", "Attendre que le fondateur y pense"], answer: 0, why: "Grouper par région fait baisser le coût par voiture." },
  { q: "Pour une livraison en région parisienne chez Rabouin, qui contacter ?", options: ["Le Service Premium (dépanneuse, 3 à 5 jours)", "L’exploitation, pour toute la France", "Le client", "Personne"], answer: 0, why: "Hors région parisienne : l’exploitation (10 à 15 jours, parfois plus). Voir la fiche partenaire." },
  { q: "La tournée du fondateur coûte environ 1 700 € contre 2 250 € HT chez le transporteur. Faut-il toujours choisir la remorque ?", options: ["Non : le temps du fondateur compte aussi ; on compare coût, délai et disponibilité, et en régime normal on passe par les transporteurs", "Oui, toujours", "Non, jamais", "On tire au sort"], answer: 0, why: "Décision du fondateur : remorque pendant la période de trésorerie tendue, transporteurs ensuite." },
  { q: "Après l’envoi d’un e-mail à un partenaire, que faites-vous ?", options: ["Je note l’échange dans le journal logistique avec le partenaire, et je range la réponse dans les tarifs", "Rien", "Je supprime l’e-mail", "Je le transfère au client"], answer: 0, why: "Tout échange est tracé." },
];

const METHODE_MODULE: Module = {
  key: "logistique-methode",
  audience: "logistique",
  icon: "🧮",
  title: "La méthode : devis, grilles de tarifs, comparer, optimiser, e-mails, exercices",
  summary: "Les informations à donner pour un devis, la règle des e-mails aux partenaires (fondateur en copie, « MERCI DE RÉPONDRE À TOUS ») avec un modèle, les grilles de tarifs par partenaire et le prix au kilomètre (chiffres réels Rabouin), les 6 critères de comparaison, le raisonnement d’optimisation (centre le plus proche, groupage, retours, remorque ou transporteur) et trois exercices corrigés.",
  lessons: METHODE_LESSONS,
  say: [
    "« MERCI DE RÉPONDRE À TOUS. Bonjour, pourriez-vous me faire une proposition pour 2 voitures, Gennevilliers → Brest et Guingamp, chargement semaine 2 : prix HT par voiture, carburant compris ou non, et vos délais ? »",
    "Au fondateur : « Lot de 3 pour la Bretagne : … € HT par voiture contre 466,66 € à l’unité, livraison semaine 3. Je valide ? »",
  ],
  never: [
    "Envoyer un e-mail à un partenaire sans le fondateur en copie ou sans « MERCI DE RÉPONDRE À TOUS ».",
    "Donner l’adresse ou le téléphone d’un client à un transporteur qui n’est pas retenu.",
    "Inventer une caractéristique technique (poids, autonomie) dans une demande de devis.",
    "Comparer deux devis sur le prix total sans calculer le coût par voiture et le délai.",
  ],
  quiz: METHODE_QUIZ,
};

/* ───────────────────────────── L6 : les pièces détachées (ajouté le 15/12/2026) */
const PIECES_LESSONS: Lesson[] = [
  {
    title: "Votre rôle sur les pièces",
    list: [
      "Les pièces détachées sont disponibles pour les clients pendant 15 ans : toutes sont proposées sur la page /pieces, achetables à tout moment. Sous garantie (2 ans), une pièce défaillante est remplacée gratuitement.",
      "Les pièces détachées arrivent avec certains lots de voitures (par exemple « 18 voitures + 15 pièces » sur un conteneur) ou dans des commandes de pièces passées au fournisseur par le fondateur.",
      "Vous tenez l’inventaire des pièces : référence, nom, quantité, lieu (quel centre), et ce qui est réservé à un client.",
      "Vous suivez trois listes dans les outils : les commandes de pièces des clients (page /pieces), les besoins du SAV (pièce à envoyer sous garantie) et les commandes au fournisseur en cours.",
      "Vous prévenez le client quand sa pièce est disponible et organisez l’envoi (colis) ou la remise avec une livraison de voiture dans sa région.",
    ],
  },
  {
    title: "L’inventaire des pièces",
    list: [
      "À chaque arrivée : on compte les pièces reçues, on compare au document d’expédition, et on met à jour les quantités dans le catalogue des pièces.",
      "Le catalogue compte aujourd’hui environ 130 références, avec des quantités en stock à renseigner : c’est un chantier prioritaire, pièce par pièce, centre par centre.",
      "Les pièces d’usure (plaquettes, ampoules, balais d’essuie-glace…) et les petites pièces les plus demandées par le SAV doivent toujours être en stock : signalez au fondateur quand une quantité passe sous le seuil de réapprovisionnement.",
      "Une pièce abîmée ou manquante à l’arrivée est notée et signalée au fondateur le jour même.",
    ],
  },
  {
    title: "Contacter un client au sujet d’une pièce",
    list: [
      "Avant d’appeler : vérifiez la commande ou le ticket SAV, la pièce, sa disponibilité réelle et le mode d’envoi.",
      "Script : « Bonjour Monsieur Dupont, c’est [votre prénom] de NeoDrive, je m’occupe de votre pièce. Votre rétroviseur est disponible : je vous l’envoie aujourd’hui en colis, vous recevrez le numéro de suivi par message. Votre garage pourra le monter facilement. »",
      "Si la pièce n’est pas encore disponible : « Je n’ai pas encore de date ferme ; je vous rappelle dès que je l’ai. » On ne promet jamais un délai que l’on ne maîtrise pas.",
      "Sous garantie : l’envoi de la pièce fait partie de la prise en charge par NeoDrive. La décision de prise en charge reste au fondateur.",
      "Avec le client : jamais « usine », « importation », « Chine » ni « entrepôt » : « la pièce part de notre centre logistique ».",
      "Après l’appel : note dans le CRM ou le ticket SAV (ce qui a été dit, date d’envoi, numéro de suivi).",
    ],
  },
];

const PIECES_QUIZ: Question[] = [
  { q: "Un client demande quand arrive sa pièce, et vous n’avez pas de date ferme. Vous dites…", options: ["« Je n’ai pas encore de date ferme ; je vous rappelle dès que je l’ai »", "« Demain, promis »", "« Elle est encore à l’usine »", "« Je ne sais pas »"], answer: 0, why: "Pas de promesse de délai, pas d’« usine »." },
  { q: "Quelles listes suivez-vous pour les pièces ?", options: ["Les commandes des clients (/pieces), les besoins du SAV et les commandes au fournisseur en cours", "Aucune", "Seulement les pièces du fondateur", "Les tarifs des concurrents"], answer: 0, why: "Pour ne laisser aucun client sans réponse." },
  { q: "Des pièces arrivent avec un lot. Que faites-vous ?", options: ["Je les compte, je compare au document d’expédition, je mets à jour le catalogue et je signale tout manque", "Je les laisse dans le carton", "Je les envoie toutes au SAV", "Rien"], answer: 0, why: "L’inventaire est la base de tout." },
  { q: "Qui décide d’une prise en charge sous garantie ?", options: ["Le fondateur", "Vous seule", "Le client", "Le transporteur"], answer: 0, why: "Vous organisez l’envoi une fois la prise en charge décidée." },
  { q: "D’où part la pièce, pour le client ?", options: ["« De notre centre logistique »", "« De l’usine »", "« De l’entrepôt »", "« De Chine »"], answer: 0, why: "Même vocabulaire que pour les voitures." },
];

const PIECES_MODULE: Module = {
  key: "logistique-pieces",
  audience: "logistique",
  icon: "🔩",
  title: "Les pièces détachées : inventaire, suivi et contact des clients",
  summary: "Votre rôle sur les pièces (arrivées avec les lots, commandes des clients sur /pieces, besoins du SAV, commandes au fournisseur), l’inventaire des pièces et le seuil de réapprovisionnement, et comment appeler un client au sujet de sa pièce sans promettre de délai.",
  lessons: PIECES_LESSONS,
  say: [
    "« Votre pièce est disponible : je vous l’envoie aujourd’hui en colis, vous recevrez le numéro de suivi par message. »",
    "« Je n’ai pas encore de date ferme ; je vous rappelle dès que je l’ai. »",
  ],
  never: [
    "Promettre un délai de pièce non confirmé.",
    "Dire « usine », « importation », « Chine » ou « entrepôt » à un client.",
    "Décider seule d’une prise en charge sous garantie.",
    "Laisser une arrivée de pièces sans inventaire.",
  ],
  quiz: PIECES_QUIZ,
};

/** Modules propres au parcours logistique, dans l’ordre où ils sont définis (l’ordre du parcours est dans PARCOURS_TRACKS). */
export const LOGISTIQUE_MODULES: Module[] = [RESEAU_MODULE, MISSIONS_MODULE, SECURITE_MODULE, FLUX_MODULE, METHODE_MODULE, PIECES_MODULE];

/** Récapitulatif du parcours logistique. */
export const LOGISTIQUE_CHECKLISTS: { title: string; items: string[]; audience?: Audience }[] = [
  {
    title: "Avant chaque livraison (logistique)",
    audience: "logistique",
    items: [
      "Réservation confirmée (3 « oui ») et adresse exacte avec l’accès vérifié.",
      "Voiture attribuée : VIN, modèle et couleur vérifiés au chargement ; stock mis à jour.",
      "Transport choisi en comparant le coût par voiture et le délai ; devis écrit rangé.",
      "Date confirmée par le transporteur, transmise au commercial.",
      "Le jour J : virement instantané reçu et vérifié avant les clés ; photos ; bon de livraison signé.",
      "Dossier carte grise complet, ou pièces manquantes signalées le jour même.",
      "Facture du transporteur rangée et comparée au tarif enregistré ; écart signalé au fondateur.",
      "Chaque e-mail à un partenaire : fondateur en copie (khelifamansour@hotmail.fr) et première ligne « MERCI DE RÉPONDRE À TOUS » ; échange noté dans le journal logistique.",
      "Avec le client : jamais importation, Chine, usine, entrepôt, port ni conteneur ; on dit « centre logistique ».",
    ],
  },
];
