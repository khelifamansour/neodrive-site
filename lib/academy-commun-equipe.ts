/**
 * NeoDrive Academy : deux modules communs à TOUS les parcours (commercial particuliers, commercial pros, support, logistique).
 *  - « Visite du site et organisation de NeoDrive » : chaque page publique du site (à quoi elle sert, quand l’envoyer, le lien exact),
 *    le parcours d’une voiture et d’un client de A à Z, et qui fait quoi dans l’équipe.
 *  - « Savoir-être, valeurs et règlement » : conflits, communication non violente, courtoisie, horaires et règlement,
 *    honnêteté, valeurs de NeoDrive, et pourquoi c’est bon pour la carrière.
 * Sources : les routes réelles de app/ (seules des pages qui existent sont citées), les modules existants (système, outils, écrit,
 * suivi, logistique) et les consignes du fondateur. Aucun horaire ni aucune règle chiffrée inventés : on reprend ceux déjà écrits
 * dans la formation (horaires d’appel des particuliers) et, pour le reste, « les horaires de votre contrat, fixés avec Mansour ».
 * Vocabulaire : « marque toulousaine » ; jamais importation, jamais « fabriquée en France », jamais « entrepôt » ; pas de salaire,
 * pas de sanction chiffrée, pas de nom de famille.
 */
import type { Lesson, Module, Question } from "./academy";

const SITE = "https://www.easydrive-auto.fr";

/* ───────────────────────────── C7 : visite du site et organisation */
const SITE_LESSONS: Lesson[] = [
  {
    title: "Pourquoi connaître le site par cœur",
    text: [
      `Notre site, ${SITE}, est notre vitrine et notre boîte à outils. Le client ne peut pas venir voir la voiture dans un magasin : c’est le site qui lui montre tout, et c’est par le site qu’il réserve, prépare sa livraison, fait sa carte grise et demande de l’aide.`,
      "Pour chaque page, retenez trois choses : à quoi elle sert, quand l’envoyer au client, et le lien exact. Un bon lien envoyé au bon moment évite dix minutes d’explication et rassure le client.",
      "Avant d’envoyer un lien, ouvrez-le vous-même au moins une fois sur votre téléphone : vous saurez ce que le client voit.",
    ],
  },
  {
    title: "Découvrir la voiture : accueil, Confort, catalogue, vidéos",
    list: [
      `Accueil — ${SITE}/ : la page d’entrée, la gamme dès 3 990 €. À envoyer à un contact qui découvre NeoDrive.`,
      `La Confort — ${SITE}/produit : la version en stock à 5 990 €, avec photos réelles, équipements, livraison en 1 à 4 semaines, paiement à la livraison, garantie 2 ans. C’est LA page à envoyer à un client intéressé.`,
      `Le catalogue — ${SITE}/catalogue : les 3 versions, les équipements et le déroulement de la commande à la livraison, à feuilleter ou en PDF. Pour un client qui veut « une brochure » ou qui veut montrer la voiture à un proche.`,
      `Les vidéos — ${SITE}/videos : de vraies vidéos de livraisons et d’essais. Pour un client qui a peur de l’arnaque ou qui veut « voir » la voiture.`,
      `Le témoignage — ${SITE}/temoignage : une cliente raconte sa livraison. Une page courte, parfaite à envoyer par WhatsApp ou SMS à un client qui hésite.`,
      `Citroën Ami ou NeoDrive — ${SITE}/citroen-ami-ou-neodrive : notre comparaison factuelle. Seulement quand le client parle lui-même de l’Ami.`,
      `Les questions fréquentes — ${SITE}/faq ; les conditions générales de vente — ${SITE}/cgv (pour un client qui demande les conditions écrites, le droit de rétractation, la garantie).`,
    ],
  },
  {
    title: "Réserver et financer : /reservation-devis et /financement",
    list: [
      `La réservation — ${SITE}/reservation-devis : le client choisit la version, la couleur, la livraison et la carte grise, et obtient son devis de réservation. Gratuit, sans paiement, sans acompte. À envoyer quand le client a dit oui (« je vous envoie le lien, vous la faites ce soir ») ou à remplir ensemble au téléphone.`,
      `Le financement — ${SITE}/financement : pour un client qui veut payer avec un crédit. Il y télécharge son devis NeoDrive, puis il fait lui-même sa demande auprès de la Macif, qui est indépendante de NeoDrive et qui décide. NeoDrive n’est pas intermédiaire en crédit : on ne promet jamais l’accord, on ne donne ni taux ni mensualité.`,
      `Être rappelé — ${SITE}/etre-rappele : le client choisit le moment où on le rappelle. Pratique pour un client pressé qui ne peut pas parler maintenant.`,
    ],
  },
  {
    title: "Préparer la livraison : /livraison et /preparer-ma-livraison",
    list: [
      `Le prix de la livraison — ${SITE}/livraison : le client entre sa ville et voit le prix de la livraison : 350 € (livraison et préparation) partout en France métropolitaine pour la Confort et la Confort Plus ; pour l’Essentielle, 450, 690, 790 ou 890 € selon son département ; Corse et outre-mer sur devis. À envoyer à un client qui trouve la livraison chère ou qui veut calculer son total.`,
      `Préparer ma livraison — ${SITE}/preparer-ma-livraison : paiement par virement instantané à la livraison (RIB à ajouter en bénéficiaire, plafond à vérifier), prise en main, carte grise. À envoyer dès que la livraison approche : 5 minutes de lecture.`,
      "Le bon de livraison signé : le jour de la remise, le client signe un bon de livraison, une seule fois. Il le reçoit par un lien personnel (SMS ou e-mail), ou le signe sur le téléphone du chauffeur ou du transporteur. Le lien ne se devine pas : on ne le recopie jamais pour un autre client. Une fois signé, la page affiche « Bon de livraison déjà signé » avec le PDF.",
    ],
  },
  {
    title: "La carte grise : /carte-grise",
    list: [
      `La carte grise — ${SITE}/carte-grise : comment se fait l’immatriculation chez NeoDrive (ligne « Carte grise », 150 € pour une nouvelle commande, démarches faites pour le client), avec le certificat de conformité (COC).`,
      `Demande de carte grise — ${SITE}/carte-grise/demande : pour un client qui a déjà sa NeoDrive et doit déposer ses documents (COC, pièce d’identité, justificatif de domicile) et signer son mandat en ligne.`,
      "La préparation du dossier : chaque client reçoit aussi un lien personnel « Préparer ma carte grise » (les pièces avant la livraison, puis la plaque VIN et le mandat signé après), et, s’il manque quelque chose, un lien « Documents carte grise » qui liste ce qui manque et permet d’envoyer une photo ou un PDF depuis le téléphone.",
      "On ne promet jamais de délai pour la carte grise définitive : c’est l’administration qui l’envoie.",
    ],
  },
  {
    title: "Après la livraison : /mon-espace, /pieces, /sav, /neodiag, /avis",
    list: [
      `Mon espace — ${SITE}/mon-espace : l’espace du client (sa voiture, ses documents, la garantie 2 ans, le carnet d’entretien, ses factures et son certificat de conformité, le guide d’utilisation, le SAV).`,
      `Les pièces détachées — ${SITE}/pieces : le catalogue des pièces d’origine avec photo, référence et prix, commande en ligne et envoi en colis. Pour un client qui sait quelle pièce il lui faut.`,
      `Le service après-vente — ${SITE}/sav : le client décrit son souci avec une photo ou une vidéo, un technicien lui répond, et il suit sa demande en ligne. C’est la porte d’entrée de tout problème technique.`,
      `NeoDiag — ${SITE}/neodiag : l’assistant de diagnostic à distance. Le client décrit les symptômes, ajoute ses relevés, et obtient un rapport à partager avec notre équipe. Utile avant ou avec une demande SAV. Le diagnostic final et la solution (pièce envoyée ou technicien) restent décidés par l’équipe : on ne promet rien soi-même.`,
      `Laisser un avis — ${SITE}/avis : pour demander son avis à un client livré et content, après l’appel de satisfaction.`,
      `Nous contacter — ${SITE}/contact.`,
    ],
  },
  {
    title: "Les professionnels : partenaires et revendeurs",
    list: [
      `Devenir partenaire — ${SITE}/devenir-partenaire : pour les garages, concessions et vendeurs de motos et scooters qui veulent exposer ou revendre la Confort. À envoyer à un professionnel, jamais à un particulier.`,
      `Le catalogue partenaires — ${SITE}/catalogue-pro : l’entreprise, la Confort, ce que le partenaire gagne, le pack de démarrage, l’accompagnement.`,
      `L’espace revendeur — ${SITE}/espace-revendeur : l’espace privé des revendeurs (commandes, devis, factures, documents, catalogue pro, SAV).`,
      "Les prix revendeurs ne sont jamais donnés à un particulier.",
    ],
  },
  {
    title: "Comment l’entreprise est organisée : la voiture et le client de A à Z",
    list: [
      "1. Le contact : le client voit une annonce, une vidéo ou le site, et nous contacte (téléphone, Leboncoin, WhatsApp où Hana lui répond, formulaire du site). Il arrive dans le CRM avec sa source.",
      "2. L’appel : le commercial l’appelle, découvre son besoin, présente la Confort et le total tout compris.",
      "3. La réservation : le client réserve sur /reservation-devis (gratuit, sans acompte) et signe lui-même. À crédit, il fait sa demande à la Macif via /financement.",
      "4. La confirmation ferme : modèle et total acceptés, présence le jour J, virement instantané prêt (ou crédit accepté).",
      "5. La préparation : la coordination logistique choisit le point de départ et le transport ; le client reçoit le lien « Préparer ma livraison » et son lien carte grise.",
      "6. La livraison : avec la remorque de l’entreprise (2 voitures au maximum par trajet) ou un transporteur partenaire (camion porte-voitures). Vérification avec le client, prise en main, essai, puis virement instantané vérifié avant la remise des clés.",
      "7. La signature du bon de livraison par le client, et les photos de la remise.",
      "8. La carte grise : dossier complet (pièce d’identité, justificatif de domicile, documents signés, certificat de conformité), certificat provisoire pour rouler, carte grise définitive envoyée par l’administration.",
      "9. Le suivi : appel de satisfaction, demande d’avis, puis SAV si besoin (/sav, /neodiag, /pieces).",
      "En interne seulement : les voitures neuves attendent leur livraison dans des centres logistiques partenaires, et la logistique suit des dossiers internes. Avec un client, on dit simplement : « Votre voiture est en cours de préparation. »",
    ],
  },
  {
    title: "Qui fait quoi dans l’équipe",
    list: [
      "Le fondateur, Mansour : il dirige l’entreprise, fixe les règles et les prix, décide des cas particuliers (remise, geste, prise en charge SAV, date exceptionnelle), et rappelle un client quand il faut.",
      "Le commercial particuliers (closer) : il appelle les particuliers, découvre leur besoin, conclut la réservation, fait la confirmation ferme et reste leur interlocuteur jusqu’à la livraison payée.",
      "Le commercial pros et revendeurs : il ouvre des revendeurs et des clients professionnels partout en France, avec un suivi sur plusieurs semaines ; les prix revendeurs restent entre professionnels.",
      "La coordination commerciale et support : elle prépare le terrain du commercial (les clients chauds vont au commercial), prend soin des clients livrés, suit la satisfaction et le SAV, et fait tourner le système. Pas d’appel à froid, pas de vente.",
      "La coordination logistique : chaque voiture chez le bon client, au bon moment, au meilleur coût, sans risque : réseau, transporteurs, tarifs, contrôle des factures, sécurité de chaque livraison.",
      "Hana, l’assistante WhatsApp automatique : une intelligence artificielle qui répond aux prospects jour et nuit (prix, délais, vidéos, liens) et fait le SAV simple. Elle ne remplace pas l’équipe : les clients chauds et les cas compliqués sont repris par une vraie personne.",
      "La règle commune : un seul responsable par client, tout est noté dans le CRM, et ce qui n’est pas dans le CRM n’existe pas.",
    ],
  },
];

const SITE_QUIZ: Question[] = [
  { q: "Un client intéressé veut voir la voiture en stock, ses photos et son prix. Quelle page lui envoyer ?", options: [`${SITE}/produit`, `${SITE}/espace-revendeur`, `${SITE}/cgv`, `${SITE}/devenir-partenaire`], answer: 0, why: "La page de la Confort : photos réelles, équipements, prix, délai, paiement à la livraison." },
  { q: "Un client a dit oui et veut faire sa réservation ce soir. Quel lien lui envoyer ?", options: [`${SITE}/reservation-devis`, `${SITE}/pieces`, `${SITE}/neodiag`, `${SITE}/catalogue-pro`], answer: 0, why: "La réservation est gratuite, sans paiement ni acompte." },
  { q: "Un client veut payer avec un crédit. Que lui expliquez-vous ?", options: ["Il fait lui-même sa demande auprès de la Macif en passant par /financement ; c’est la Macif qui décide", "NeoDrive fait la demande et garantit l’accord", "Il paie en 10 fois chez NeoDrive", "Il donne un acompte et paie le reste plus tard"], answer: 0, why: "NeoDrive n’est pas intermédiaire en crédit : on ne promet jamais l’accord." },
  { q: "La livraison approche. Quelle page envoyer pour que le client prépare son paiement ?", options: [`${SITE}/preparer-ma-livraison`, `${SITE}/videos`, `${SITE}/catalogue`, `${SITE}/faq`], answer: 0, why: "Paiement par virement instantané (RIB, plafond), prise en main, carte grise." },
  { q: "Un client a un souci technique sur sa voiture livrée. Par où passe-t-il ?", options: [`Le SAV, ${SITE}/sav (et l’assistant de diagnostic ${SITE}/neodiag)`, "Il rapporte la voiture à Toulouse", "Il appelle un garage au hasard", `La page ${SITE}/reservation-devis`], answer: 0, why: "Le SAV en ligne avec photo ou vidéo ; NeoDiag aide à décrire les symptômes. La solution est décidée par l’équipe." },
  { q: "Un client sait quelle pièce il lui faut (une ampoule, un rétroviseur). Quelle page ?", options: [`${SITE}/pieces`, `${SITE}/financement`, `${SITE}/livraison`, `${SITE}/temoignage`], answer: 0, why: "Catalogue des pièces d’origine avec photo, référence, prix et envoi en colis." },
  { q: "Comment le client signe-t-il son bon de livraison ?", options: ["Une seule fois, à la remise, par son lien personnel ou sur le téléphone du chauffeur ou du transporteur", "Il n’y a pas de bon de livraison", "Il l’envoie par courrier un mois après", "Le commercial signe à sa place"], answer: 0, why: "Le bon de livraison est signé une fois ; le lien est personnel." },
  { q: "Un garage veut revendre nos voitures. Quelle page lui envoyer ?", options: [`${SITE}/devenir-partenaire`, `${SITE}/reservation-devis`, `${SITE}/avis`, `${SITE}/mon-espace`], answer: 0, why: "Pour les professionnels : devenir partenaire et le catalogue partenaires. Jamais de prix revendeur à un particulier." },
  { q: "Dans quel ordre se passe la vente, de A à Z ?", options: ["Contact, appel, réservation, confirmation ferme, livraison et paiement, bon de livraison signé, carte grise, suivi et SAV", "Paiement, réservation, appel, livraison", "Livraison, puis appel, puis réservation", "Acompte, carte grise, livraison"], answer: 0, why: "Le parcours du client de bout en bout." },
  { q: "Qui est Hana ?", options: ["L’assistante WhatsApp automatique : elle répond jour et nuit et fait le SAV simple ; l’équipe reprend les clients chauds et les cas compliqués", "La livreuse", "La comptable", "Une cliente fidèle"], answer: 0, why: "C’est l’équipe qui conclut, au téléphone." },
  { q: "Qui décide d’une prise en charge SAV ou d’un geste commercial ?", options: ["Le fondateur, Mansour", "Le commercial, seul", "Hana", "Le transporteur"], answer: 0, why: "On ne promet jamais soi-même une prise en charge, une remise ou une date exceptionnelle." },
  { q: "Un client demande où est sa voiture avant la livraison. Que répondez-vous ?", options: ["« Votre voiture est en cours de préparation. Nous vous appelons pour fixer le jour. »", "« Elle est dans notre entrepôt. »", "« Je ne peux rien vous dire. »", "« Je n’en sais rien. »"], answer: 0, why: "Les centres logistiques sont du vocabulaire interne ; jamais « entrepôt » au client." },
];

const SITE_MODULE: Module = {
  key: "commun-site",
  part: "B",
  audience: "both",
  icon: "🧭",
  title: "Visite du site et organisation de NeoDrive",
  summary: "Chaque page du site (à quoi elle sert, quand l’envoyer, le lien exact), le parcours d’une voiture et d’un client de A à Z, et qui fait quoi dans l’équipe.",
  lessons: SITE_LESSONS,
  say: [
    `« Je vous envoie le lien de la Confort : ${SITE}/produit. Vous verrez les vraies photos. »`,
    `« Pour réserver, c’est ici : ${SITE}/reservation-devis. C’est gratuit, vous ne payez qu’à la livraison. »`,
    `« Pour le crédit, vous faites votre demande à la Macif depuis ${SITE}/financement : c’est elle qui décide. »`,
    `« Avant la livraison, lisez cette page, ça prend 5 minutes : ${SITE}/preparer-ma-livraison. »`,
    `« Pour un souci technique, décrivez-le ici avec une photo : ${SITE}/sav. Un technicien vous répond. »`,
  ],
  never: [
    "Envoyer un lien que vous n’avez jamais ouvert vous-même.",
    "Envoyer le lien personnel d’un client (bon de livraison, carte grise, livraison) à quelqu’un d’autre.",
    "Envoyer la page partenaires ou un prix revendeur à un particulier.",
    "Promettre l’accord d’un crédit, une prise en charge SAV ou un délai de carte grise.",
    "Dire « entrepôt », parler d’importation, de conteneur ou de lieu de fabrication à un client.",
  ],
  quiz: SITE_QUIZ,
};

/* ───────────────────────────── C8 : savoir-être, valeurs et règlement */
const SAVOIR_LESSONS: Lesson[] = [
  {
    title: "Pourquoi ce module",
    text: [
      "Chez NeoDrive, le client ne nous voit pas : il nous entend au téléphone ou nous lit sur WhatsApp. Notre manière de parler, d’écrire, de tenir nos promesses et de garder notre calme, c’est tout ce qu’il connaît de l’entreprise. C’est ce qu’on appelle le savoir-être.",
      "Ce module est pour toute l’équipe : le commercial particuliers, le commercial pros, la coordination commerciale et la coordination logistique. Il rassemble la façon de gérer un conflit, de parler sans agresser, la courtoisie, le règlement, l’honnêteté, nos valeurs, et pourquoi tout cela est bon pour votre carrière.",
    ],
  },
  {
    title: "1. Gérer un conflit avec un client",
    text: [
      "Un client mécontent ou inquiet n’est pas un ennemi : c’est une personne qui a peur de perdre de l’argent, du temps, ou sa liberté de déplacement. Notre rôle est de faire baisser la tension, puis de trouver la suite.",
    ],
    list: [
      "Écouter jusqu’au bout, sans couper la parole. Même si c’est long, même si c’est faux. Un client qu’on coupe crie plus fort.",
      "Reformuler : « Si je comprends bien, vous attendiez un appel jeudi et personne ne vous a rappelé, c’est bien ça ? » Le client se sent entendu, et vous vérifiez que vous avez compris.",
      "Reconnaître l’émotion, sans s’excuser de tout : « Je comprends que ce soit inquiétant. » (Pas de « pardon » : on dit « je comprends », « je suis désolé pour ce retard ».)",
      "Rester calme face à un client agressif : voix plus lente et plus basse, phrases courtes, aucune réponse sur le même ton. On ne prend pas l’attaque pour soi : il s’adresse à l’entreprise, pas à vous.",
      "Face à « c’est une arnaque » : ne pas se vexer, ne pas contredire de front. « Je comprends votre méfiance, il y a beaucoup d’arnaques. C’est pour ça que chez nous, vous ne payez rien avant : vous payez à la livraison, après avoir vu et essayé la voiture. »",
      "Proposer une suite concrète et datée : « Je vérifie et je vous rappelle aujourd’hui avant 18 h. » Et le faire.",
      "Savoir passer la main au fondateur : remboursement, geste commercial, prise en charge SAV, menace de litige, insultes répétées, ou quand vous sentez que vous n’y arrivez plus. « Je vais transmettre votre demande à Mansour, le fondateur, qui vous rappelle. » Ce n’est pas un échec : c’est la bonne décision.",
      "Si le client insulte : « Je veux vous aider, mais je ne peux pas continuer si on me parle comme ça. Je vous propose qu’on se rappelle plus tard. » Puis on note tout sur la fiche et on prévient Mansour.",
      "Après l’appel : compte-rendu précis sur la fiche (ce qu’il a dit, ce que vous avez répondu, ce qui est promis et pour quand).",
    ],
  },
  {
    title: "2. La communication non violente : observation, sentiment, besoin, demande",
    text: [
      "La communication non violente (on dit aussi non agressive) est une méthode simple pour dire une chose difficile sans blesser et sans braquer. Elle tient en 4 étapes :",
    ],
    list: [
      "Observation : ce qui s’est passé, sans jugement. « Le transporteur a décalé la livraison de deux jours. » (et non « ils sont nuls »).",
      "Sentiment : ce que la personne ressent, ou ce que vous ressentez. « J’imagine que c’est contrariant pour vous. »",
      "Besoin : ce qui compte pour la personne. « Vous avez besoin de savoir quand vous aurez votre voiture pour vous organiser. »",
      "Demande : une proposition claire et faisable. « Je vous propose de vous rappeler demain à 11 h avec la nouvelle date confirmée. Ça vous va ? »",
      "Ça marche aussi avec un collègue ou un transporteur : « Le client n’a pas été prévenu du retard (observation), je suis ennuyé (sentiment), parce que j’ai besoin de pouvoir lui donner une information fiable (besoin). Est-ce que tu peux me prévenir dès qu’une date change ? (demande) »",
    ],
  },
  {
    title: "Les phrases à éviter, et quoi dire à la place",
    list: [
      "« Vous ne m’avez pas compris. » → « Je me suis peut-être mal exprimé, je reprends. »",
      "« Ce n’est pas ma faute. » / « C’est pas moi. » → « Je comprends, je m’en occupe. »",
      "« Calmez-vous ! » → « Je vous écoute, prenez le temps de tout me dire. »",
      "« C’est impossible. » → « Ce que je peux faire, c’est… »",
      "« Vous auriez dû lire le message. » → « Je vous redonne l’information, c’est plus simple. »",
      "« Je ne sais pas. » → « Je vérifie et je vous rappelle. » (et on donne l’heure)",
      "« Comme convenu… » (formule interdite chez NeoDrive : elle sonne comme un reproche) → « Comme nous en avons parlé jeudi, … »",
      "« Il faut que vous… » → « Je vous propose de… »",
      "« Non, mais… » → « Oui, et … » ou « Je comprends, et … »",
    ],
  },
  {
    title: "Dialogues avant / après",
    list: [
      "Dialogue 1, la livraison décalée. AVANT : Client : « C’est la deuxième fois qu’on décale ! » — Vous : « Ce n’est pas moi qui décide, c’est le transporteur. » (Le client se sent abandonné.) APRÈS : Vous : « Vous avez raison, c’est la deuxième fois, et je comprends que ce soit pénible. Vous avez besoin d’une date fiable pour vous organiser. Je vous rappelle demain à 11 h avec la date confirmée par le transporteur. D’accord ? »",
      "Dialogue 2, « c’est une arnaque ». AVANT : Client : « Vous êtes des escrocs, vous n’avez même pas de magasin ! » — Vous : « Pas du tout, vous vous trompez. » (On contredit, il se braque.) APRÈS : Vous : « Je comprends votre méfiance, il y a beaucoup d’arnaques sur internet. C’est justement pour ça que vous ne payez rien avant : la voiture arrive chez vous, vous l’essayez, et vous ne payez qu’après. Qu’est-ce qui vous rassurerait le plus : voir des vidéos de vraies livraisons, ou que je vous explique comment se passe le jour J ? »",
      "Dialogue 3, le client qui n’a pas lu. AVANT : Client : « Personne ne m’a dit qu’il fallait ajouter le RIB ! » — Vous : « Si, c’était dans le message. » APRÈS : Vous : « Pas de souci, je vous redonne l’information. Il faut ajouter notre RIB en bénéficiaire, et selon les banques ça peut prendre jusqu’à 48 h. Voulez-vous qu’on regarde ensemble maintenant ? »",
    ],
  },
  {
    title: "3. Courtoisie et ton",
    list: [
      "On vouvoie toujours le client, même s’il nous tutoie, même s’il est jeune. On dit « Madame », « Monsieur », et on utilise son nom.",
      "On se présente à chaque appel : prénom, NeoDrive, et pourquoi on appelle.",
      "À l’écrit (WhatsApp, SMS) : « Bonjour Madame Martin, », une phrase par idée, pas d’abréviations (« svp », « pb », « dsl »), pas de majuscules partout, pas plus d’un émoji, une formule de fin (« Bonne journée »), et votre prénom.",
      "On relit avant d’envoyer : un message écrit reste, il peut être montré à un proche ou à un avocat.",
      "Rappeler à l’heure promise. Si vous avez dit « je vous rappelle à 15 h », vous rappelez à 15 h, même pour dire « je n’ai pas encore la réponse, je vous rappelle demain à 10 h ». Un rappel oublié détruit plus de confiance qu’une mauvaise nouvelle.",
      "Pour les particuliers, on appelle dans les horaires d’appel de la formation : du lundi au vendredi, de 10 h à 13 h et de 14 h à 20 h (heure de France), jamais le week-end ni les jours fériés.",
    ],
  },
  {
    title: "4. Respect des horaires et du règlement",
    text: [
      "Vos horaires de travail sont ceux de votre contrat, fixés avec Mansour. Ce module n’en invente pas d’autres. Ce qui compte, ce sont les principes ci-dessous.",
    ],
    list: [
      "Prévenir AVANT un retard ou une absence, pas après. Un message à Mansour avant l’heure suffit ; un silence ne suffit jamais.",
      "Le compte-rendu sur la fiche après chaque appel, et le rapport du jour chaque soir : ce que vous avez fait, les clients prometteurs, les difficultés, vos questions.",
      "Votre code d’accès est personnel et confidentiel : on ne le prête à personne.",
      "Confidentialité des données des clients : on ne copie pas, on ne photographie pas, on ne fait pas de capture d’écran, on ne transmet rien à l’extérieur, on ne garde aucun fichier client sur son ordinateur ou son téléphone.",
      "Les pages de l’espace équipe portent un filigrane (votre nom et la date) : toute copie se voit et remonte jusqu’à vous.",
      "Votre activité est enregistrée : connexion, fiches ouvertes, numéros copiés, appels, messages. C’est normal : c’est ce qui protège les clients et l’équipe.",
      "On n’appelle jamais un client avec son numéro personnel : on passe par les outils de l’entreprise.",
    ],
  },
  {
    title: "5. Pourquoi être honnête avec le client",
    text: [
      "Une vente obtenue par un mensonge n’est pas une vente : elle revient. En annulation le jour de la livraison (un aller-retour sur plateau perdu), en litige, ou en mauvais avis que des centaines de futurs clients liront.",
    ],
    list: [
      "On ne promet jamais un délai non confirmé : « en général 1 à 4 semaines » pour la Confort en stock, et la date ferme seulement après la confirmation du transporteur.",
      "On ne promet jamais un prix qui n’est pas le barème, ni une remise sans l’accord écrit de Mansour.",
      "On ne promet jamais un crédit : c’est l’organisme prêteur qui décide.",
      "On n’invente jamais une caractéristique technique (autonomie réelle, durée de vie de la batterie, équipement non vérifié) : « je vérifie et je vous rappelle ».",
      "On ne fabrique jamais de fausse urgence.",
      "L’honnêteté est aussi un argument : un client qui sent qu’on lui dit la vérité, même quand elle est moins belle, nous fait confiance pour le reste.",
    ],
  },
  {
    title: "6. Les valeurs de NeoDrive et pourquoi elles comptent",
    list: [
      "La vente directe de la marque au particulier, sans intermédiaire : le client est le premier propriétaire de sa voiture neuve, et il paie le juste prix. NeoDrive est une marque toulousaine.",
      "La transparence : le total tout compris annoncé tôt, le paiement uniquement à la livraison, sans acompte, les vraies photos et les vraies vidéos.",
      "Le sérieux : ce qui est promis est tenu, ce qui est dit est noté, chaque rappel est fait à l’heure.",
      "Le respect du client : on l’écoute, on le vouvoie, on ne le presse pas, on respecte un « non » clair, on protège ses données.",
      "Pourquoi elles comptent : nos clients ne nous voient pas avant la livraison. Ces valeurs sont la seule raison pour laquelle ils nous font confiance, et la raison pour laquelle ils nous recommandent.",
    ],
  },
  {
    title: "7. Pourquoi c’est le meilleur choix pour votre carrière",
    list: [
      "La réputation : dans un métier de contact, votre nom vous suit. Un commercial connu pour être fiable est recherché ; un commercial connu pour ses promesses en l’air ne l’est pas.",
      "La confiance : un client qui vous fait confiance revient vers vous, vous rappelle et vous envoie ses proches.",
      "Les recommandations : un client bien traité recommande, laisse un bon avis, et chaque recommandation est un client plus facile à conclure.",
      "L’évolution : la confiance du fondateur se gagne par le sérieux, la ponctualité et l’honnêteté. C’est elle qui ouvre plus de responsabilités.",
      "Des compétences transférables : écouter, reformuler, désamorcer un conflit, écrire clairement, tenir ses engagements. Ces compétences vous serviront partout, dans tous les métiers et toute votre vie.",
    ],
  },
];

const SAVOIR_QUIZ: Question[] = [
  { q: "Un client mécontent parle longtemps et se répète. Que faites-vous ?", options: ["Je l’écoute jusqu’au bout sans couper, puis je reformule", "Je le coupe pour gagner du temps", "Je raccroche", "Je lui dis qu’il se répète"], answer: 0, why: "Un client qu’on coupe crie plus fort ; reformuler montre qu’on a compris." },
  { q: "Un client crie « C’est une arnaque ! ». Quelle est la bonne réponse ?", options: ["« Je comprends votre méfiance. C’est pour ça que vous ne payez rien avant : vous payez à la livraison, après avoir essayé la voiture. »", "« Vous vous trompez complètement. »", "« Si vous le prenez comme ça, au revoir. »", "« Envoyez un acompte, vous verrez bien. »"], answer: 0, why: "On ne se vexe pas, on ne contredit pas de front : on rassure avec un fait." },
  { q: "Quand faut-il passer la main au fondateur ?", options: ["Remboursement, geste commercial, prise en charge SAV, menace de litige, insultes, ou quand on n’y arrive plus", "Jamais, il ne faut pas le déranger", "À chaque appel", "Seulement le week-end"], answer: 0, why: "Passer la main au bon moment est la bonne décision, pas un échec." },
  { q: "Quelles sont les 4 étapes de la communication non violente ?", options: ["Observation, sentiment, besoin, demande", "Attaque, défense, contre-attaque, conclusion", "Prix, remise, urgence, signature", "Bonjour, prix, au revoir, rappel"], answer: 0, why: "Dire une chose difficile sans blesser et sans braquer." },
  { q: "Laquelle de ces phrases est une « observation » sans jugement ?", options: ["« Le transporteur a décalé la livraison de deux jours. »", "« Le transporteur est nul. »", "« Vous êtes toujours en train de vous plaindre. »", "« C’est encore la faute de quelqu’un. »"], answer: 0, why: "On décrit le fait, sans juger." },
  { q: "Que dire à la place de « Calmez-vous ! » ?", options: ["« Je vous écoute, prenez le temps de tout me dire. »", "« Arrêtez de crier. »", "« Vous êtes ridicule. »", "« Rappelez quand vous serez calme. »"], answer: 0, why: "« Calmez-vous » énerve ; l’écoute apaise." },
  { q: "Que dire à la place de « Je ne sais pas » ?", options: ["« Je vérifie et je vous rappelle », avec une heure précise", "« Ce n’est pas mon travail. »", "« Demandez à quelqu’un d’autre. »", "Inventer une réponse"], answer: 0, why: "On n’invente rien, et on donne une suite datée." },
  { q: "Un jeune client de 16 ans vous tutoie. Vous…", options: ["Continuez à le vouvoyer, poliment", "Le tutoyez aussi", "Lui demandez de vous vouvoyer", "Raccrochez"], answer: 0, why: "On vouvoie toujours le client." },
  { q: "Vous avez promis de rappeler à 15 h, mais vous n’avez pas encore la réponse. Que faites-vous ?", options: ["Je rappelle à 15 h pour le dire, et je donne une nouvelle heure", "J’attends d’avoir la réponse, même le lendemain", "Je n’appelle pas, il comprendra", "J’envoie un émoji"], answer: 0, why: "Un rappel oublié détruit plus de confiance qu’une mauvaise nouvelle." },
  { q: "Vous allez être en retard ce matin. Que faites-vous ?", options: ["Je préviens Mansour AVANT l’heure", "Je préviens après, en arrivant", "Je ne dis rien", "Je demande à un collègue de mentir"], answer: 0, why: "On prévient avant un retard ou une absence, jamais après." },
  { q: "Quels sont vos horaires de travail ?", options: ["Ceux de mon contrat, fixés avec Mansour", "Ceux que je choisis chaque jour", "Ceux de Hana : jour et nuit", "Il n’y a pas d’horaires"], answer: 0, why: "Les horaires de travail sont ceux du contrat ; les horaires d’appel des particuliers sont dans la formation." },
  { q: "Pouvez-vous envoyer à un ami une capture d’écran d’une fiche client pour lui demander conseil ?", options: ["Non : aucune copie, aucune capture, aucune transmission des données des clients", "Oui, si c’est un ami", "Oui, en floutant le nom", "Oui, le soir"], answer: 0, why: "Les pages portent un filigrane et l’activité est enregistrée : les données ne sortent jamais." },
  { q: "Pourquoi ne jamais promettre une date ou un crédit non vérifié ?", options: ["Une vente obtenue par un mensonge revient en annulation, en litige ou en mauvais avis", "Parce que c’est fatigant", "Parce que le client ne s’en souviendra pas", "Ce n’est pas grave de promettre"], answer: 0, why: "L’honnêteté protège le client, l’entreprise et votre réputation." },
  { q: "Laquelle de ces phrases résume les valeurs de NeoDrive ?", options: ["Vente directe de la marque au particulier, transparence, sérieux, respect du client", "Vendre vite, à tout prix", "Promettre beaucoup pour signer", "Le moins d’informations possible au client"], answer: 0, why: "Le client ne nous voit pas avant la livraison : ces valeurs sont sa raison de nous faire confiance." },
  { q: "Pourquoi le savoir-être est-il bon pour votre carrière ?", options: ["Réputation, confiance, recommandations, évolution et compétences utiles partout", "Il ne sert à rien", "Seulement pour éviter les reproches", "Parce que c’est noté dans le CRM"], answer: 0, why: "Écouter, désamorcer, tenir ses engagements : ce sont des compétences pour toute la vie." },
];

const SAVOIR_MODULE: Module = {
  key: "commun-savoir-etre",
  part: "B",
  audience: "both",
  icon: "🤲",
  title: "Savoir-être, valeurs et règlement",
  summary: "Gérer un conflit, parler sans agresser (observation, sentiment, besoin, demande), la courtoisie, les horaires et le règlement, l’honnêteté, nos valeurs, et pourquoi c’est le meilleur choix pour votre carrière.",
  lessons: SAVOIR_LESSONS,
  say: [
    "« Si je comprends bien, … c’est bien ça ? »",
    "« Je comprends que ce soit inquiétant. Je m’en occupe. »",
    "« Ce que je peux faire, c’est… »",
    "« Je vérifie et je vous rappelle aujourd’hui avant 18 h. »",
    "« Je vais transmettre votre demande à Mansour, le fondateur, qui vous rappelle. »",
  ],
  never: [
    "Couper la parole, hausser le ton, répondre sur le même ton qu’un client agressif.",
    "Dire « Calmez-vous », « Ce n’est pas ma faute », « Vous auriez dû lire ».",
    "Tutoyer un client, écrire en abréviations.",
    "Oublier un rappel promis.",
    "Prévenir d’un retard ou d’une absence après coup.",
    "Copier, photographier ou transmettre les données d’un client.",
    "Promettre un délai, un prix, un crédit ou une caractéristique non vérifiés.",
  ],
  quiz: SAVOIR_QUIZ,
};


/* ───────────────────────────── C9 : travailler dans le système (où trouver, où noter) */
const SYSTEME_LESSONS: Lesson[] = [
  {
    title: "Le principe : chacun sa mission, tout passe par le système",
    text: [
      "Chez NeoDrive, chaque personne travaille de façon indépendante, sur sa mission. Vous n’avez pas besoin de connaître vos collègues ni d’avoir leurs coordonnées : le système fait le lien entre vous. Quand vous notez une information au bon endroit, la personne qui en a besoin la retrouve.",
      "Dans votre espace, un collègue n’apparaît jamais par son nom : vous voyez sa fonction (« Vente », « Logistique », « Service client »). C’est voulu. Votre seul interlocuteur direct est Mansour.",
      "La règle qui tient tout : ce qui n’est pas noté dans le système n’existe pas. Un appel sans note, c’est un appel perdu pour l’entreprise.",
    ],
  },
  {
    title: "Où trouver quoi",
    list: [
      "« 📬 Messagerie », tout en haut : les messages de Mansour, les alertes (nouveau client, rappel du jour, nouvelle réservation à livrer) et les mails reçus sur votre adresse NeoDrive.",
      "« Mes clients » : vos fiches clients, la liste à appeler et les rappels du jour.",
      "« 🚚 Logistique » (si elle est ouverte pour vous) : les demandes de prix aux transporteurs, le classement des meilleurs prix, les prestataires avec leur téléphone, les concessionnaires, le stock.",
      "« 🎓 Academy » : votre formation. Revenez-y dès que vous avez un doute.",
      "Le compte rendu de fin de journée : quelques lignes pour Mansour sur ce que vous avez fait et ce qui bloque.",
    ],
  },
  {
    title: "Où noter, à chaque fois",
    list: [
      "Après chaque appel à un client : dans sa fiche, le résultat de l’appel et une note courte (ce qu’il veut, ce qui le bloque, la date du prochain rappel). Tout de suite, pas en fin de journée.",
      "Un client doit être repris par une autre fonction (par exemple un client prêt à réserver) : bouton « ➡️ Passer à… » dans la fiche, avec la raison et une note. Vous choisissez une fonction, jamais une personne.",
      "Un prix reçu d’un transporteur par téléphone : « 🚚 Logistique », « 📨 Cotations », bouton « ✏️ Noter le prix » sur la ligne du transporteur.",
      "Une information sur un prestataire (nouveau contact, tarif, remarque) : « 🤝 Prestataires & tarifs ». Elle est marquée « à valider par Mansour ».",
      "Une question, un doute, un problème : un message à Mansour depuis votre espace. Jamais un message personnel à un collègue.",
    ],
  },
  {
    title: "Écrire un mail : toujours depuis la messagerie",
    list: [
      "« 📬 Messagerie », bouton « ✉️ Écrire un mail » : vous choisissez un prestataire, le client d’une réservation ou une autre adresse.",
      "Le mail part de NeoDrive. Mansour est en copie de tout, et « MERCI DE RÉPONDRE À TOUS » est ajouté automatiquement.",
      "La réponse arrive dans votre messagerie : vous l’ouvrez et vous répondez avec « ↩️ Répondre par mail ».",
      "Vous n’utilisez jamais votre adresse mail personnelle, ni votre WhatsApp personnel, pour un client ou un prestataire.",
      "Pas de réponse à un mail le lendemain : on relance par téléphone. Le numéro du prestataire est affiché à côté de son nom.",
    ],
  },
  {
    title: "Une nouvelle réservation arrive : les gestes dans l’ordre",
    list: [
      "1. L’alerte « 🚚 Nouvelle réservation à livrer » arrive dans la messagerie de la logistique.",
      "2. « 🚚 Logistique », « 📨 Cotations » : cocher la réservation. Le message aux transporteurs se prépare tout seul, sans le nom ni l’adresse du client.",
      "3. Envoyer la demande aux transporteurs cochés.",
      "4. Les réponses reviennent dans « Cotations », le prix est lu automatiquement et classé du moins cher au plus cher.",
      "5. Ceux qui ne répondent pas : les appeler avec le bouton 📞, puis noter leur prix.",
      "6. Choisir avec « ✅ Retenir » : Mansour valide. On ne confirme rien à un transporteur et on ne promet aucune date à un client avant sa validation.",
    ],
  },
  {
    title: "Les données restent dans le système",
    list: [
      "Aucune copie, aucune capture d’écran, aucun export des fiches clients ou des contacts des prestataires.",
      "Les numéros et les adresses servent à travailler depuis le système, pas à être enregistrés dans votre téléphone.",
      "Si votre mission s’arrête, votre accès est coupé et tout reste en place pour la suite : c’est aussi ce qui protège votre travail.",
    ],
  },
];

SYSTEME_LESSONS.push({
  title: "Aucun client perdu : rappels, alertes et qualification",
  list: [
    "Chaque client ouvert a toujours une prochaine date d’appel. Vous la choisissez après l’appel ; sinon le système met : demain à 10 h s’il n’a pas répondu, dans 2 jours dans les autres cas.",
    "On le suit jusqu’à l’achat, un « non » clair ou un STOP. Après un « non » ou un STOP, on ne le rappelle pas.",
    "« 🧩 Le client, en 10 secondes » dans la fiche : situation, paiement, budget, quand, frein. Une touche par ligne, seulement ce que le client a dit. Jamais rien sur la santé, un handicap ou des allocations.",
    "Budget « Non » ou paiement « Pas pour l’instant » : le client sort de la liste d’appels et reçoit un e-mail à 3 puis à 6 mois.",
    "« 🚨 À traiter » en haut de votre espace : vos points en retard. Commencez par là. Une ligne disparaît toute seule quand le travail est fait.",
    "Carte grise : le bouton d’envoi au prestataire n’apparaît qu’après la validation du paiement par Mansour, et il refuse un dossier incomplet.",
    "La qualité des appels et des comptes rendus est vérifiée ; un client qui n’avance pas peut être repris par un second opérateur.",
  ],
});

const SYSTEME_QUIZ: Question[] = [
  { q: "Vous venez de raccrocher avec un client. Que faites-vous ?", options: ["Je note tout de suite le résultat et une courte note dans sa fiche", "Je note tout en fin de journée", "Je garde l’information en tête", "J’envoie un message à un collègue"], answer: 0, why: "Ce qui n’est pas noté dans le système n’existe pas." },
  { q: "Un client est prêt à réserver et ce n’est pas votre mission. Que faites-vous ?", options: ["Bouton « ➡️ Passer à… » dans la fiche, avec la raison et une note", "Je cherche le numéro du commercial", "Je donne mon numéro personnel au client", "Je ne fais rien"], answer: 0, why: "On passe la fiche à une fonction, dans le système, avec une note." },
  { q: "Comment écrire à un transporteur ?", options: ["Depuis « 📬 Messagerie », « ✉️ Écrire un mail », ou depuis « Cotations »", "Depuis mon adresse mail personnelle", "Par mon WhatsApp personnel", "Je demande à Mansour de le faire"], answer: 0, why: "Tout part du système : Mansour est en copie et la réponse revient dans votre messagerie." },
  { q: "Un transporteur n’a pas répondu à votre mail depuis hier. Que faites-vous ?", options: ["Je l’appelle avec le numéro affiché à côté de son nom, puis je note son prix", "J’attends une semaine", "Je lui renvoie cinq mails", "J’abandonne ce transporteur"], answer: 0, why: "Mail d’abord, téléphone ensuite, et on note le résultat." },
  { q: "Où arrivent les réponses à vos mails ?", options: ["Dans ma messagerie de l’espace équipe", "Sur mon adresse personnelle", "Nulle part", "Chez un collègue"], answer: 0, why: "La réponse revient dans votre messagerie, et Mansour en a une copie." },
  { q: "Qui valide le choix d’un transporteur ?", options: ["Mansour, après que j’ai cliqué sur « ✅ Retenir »", "Moi, seul(e)", "Le client", "Le transporteur"], answer: 0, why: "On ne confirme rien à un transporteur avant la validation de Mansour." },
  { q: "Pouvez-vous enregistrer le numéro d’un client dans votre téléphone ?", options: ["Non : les données restent dans le système", "Oui, c’est plus pratique", "Oui, s’il est sympathique", "Oui, pour le rappeler le soir"], answer: 0, why: "Aucune copie des données des clients ni des prestataires." },
  { q: "Un client dit « je n’ai pas le budget pour le moment ». Que faites-vous ?", options: ["Je touche « Budget : Non » : il sort de la liste d’appels et sera relancé par e-mail à 3 puis 6 mois", "Je le rappelle tous les jours", "Je supprime sa fiche", "Je ne note rien"], answer: 0, why: "Le système le garde et le relance au bon moment, sans le harceler." },
  { q: "Vous voyez « 🚨 À traiter » en haut de votre espace. Que faites-vous ?", options: ["Je commence par ces points : la ligne disparaît quand le travail est fait", "Je l’ignore jusqu’au soir", "J’attends que Mansour m’appelle", "Je ferme la page"], answer: 0, why: "Ce sont les clients et les dossiers qui risquent d’être perdus." },
  { q: "À qui posez-vous une question sur votre travail ?", options: ["À Mansour, par un message depuis mon espace", "À un collègue, sur son téléphone", "Au client", "À personne"], answer: 0, why: "Chacun travaille sur sa mission ; votre interlocuteur est Mansour." },
];

const ESPACE_MODULE: Module = {
  key: "commun-espace-equipe",
  part: "B",
  audience: "both",
  icon: "🧩",
  title: "Travailler dans le système : où trouver, où noter",
  summary: "Chacun sa mission, tout passe par le système : la messagerie, où noter après chaque appel, passer une fiche, écrire un mail, traiter une nouvelle réservation, et garder les données dans le système.",
  lessons: SYSTEME_LESSONS,
  say: [
    "« Je note cela dans votre dossier tout de suite. »",
    "« Je transmets votre demande au service concerné, vous serez rappelé. »",
  ],
  never: [
    "Passer un appel sans rien noter.",
    "Écrire à un client ou à un prestataire depuis une adresse ou un téléphone personnel.",
    "Chercher à contacter un collègue en dehors du système.",
    "Copier ou enregistrer les coordonnées d’un client ou d’un prestataire.",
    "Confirmer un transporteur ou promettre une date sans la validation de Mansour.",
  ],
  quiz: SYSTEME_QUIZ,
};

export const EQUIPE_COMMUN_MODULES: Module[] = [SITE_MODULE, SAVOIR_MODULE, ESPACE_MODULE];
