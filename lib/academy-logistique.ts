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
      "Gennevilliers (près de Paris) : le plus grand centre logistique. Les voitures y sont stockées et préparées par nos partenaires (dépotage, stockage, préparation). Point de départ pour le Nord, l’Ouest, l’Est et l’Île-de-France.",
      "Fos-sur-Mer (près de Marseille) : centre logistique du Sud, avec un partenaire de stockage et de préparation. Point de départ pour le Sud-Est et, en lots, vers Toulouse.",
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
      "Le client, lui, paie une livraison forfaitaire selon sa zone (450 à 890 €). Si le transport réel coûte plus que ce forfait, l’entreprise perd de l’argent sur la livraison : c’est vous qui protégez la marge.",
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
  { q: "Ces tarifs transporteurs peuvent-ils être montrés à un client ?", options: ["Non, jamais : ils sont internes", "Oui, pour justifier le prix", "Oui, s’il le demande", "Oui, sur le site"], answer: 0, why: "Le client paie un forfait selon sa zone." },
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
      "Vous : « Bonjour, c’est Djina de NeoDrive. J’ai trois voitures à livrer en Bretagne la semaine prochaine depuis Gennevilliers : Guingamp, Lannion et Morlaix. Vous pouvez me faire un prix par voiture HT, TGO comprise, si on les charge ensemble ? »",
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
      "Script : « Bonjour Madame Leroy, c’est Djina de NeoDrive, je m’occupe de votre livraison. Le transporteur a dû décaler son passage : je vous propose jeudi entre 9 h et 12 h, ou vendredi après-midi. Qu’est-ce qui vous arrange le mieux ? »",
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

/** Modules propres au parcours logistique, dans l’ordre où ils sont définis (l’ordre du parcours est dans PARCOURS_TRACKS). */
export const LOGISTIQUE_MODULES: Module[] = [RESEAU_MODULE, MISSIONS_MODULE, SECURITE_MODULE];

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
    ],
  },
];
