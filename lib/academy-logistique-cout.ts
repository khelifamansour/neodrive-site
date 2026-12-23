/**
 * NeoDrive Academy, parcours logistique : « Le coût d'une livraison » (demande du fondateur, 19/12/2026).
 * But : donner à la coordinatrice logistique le problème à résoudre, les chiffres réels et la méthode pour chercher
 * le meilleur plan de livraison (coût, délai, remise au client), avec le simulateur de l'espace équipe
 * (Logistique → « 🧮 Simulateur de coût »).
 * Sources : devis Rabouin enregistrés (table logistics_tariffs, novembre-décembre 2026), modèle de lib/transport-sim.ts,
 * dépenses de route constatées sur l'année 2026. Tous les prix sont HT et INTERNES.
 * Ce qui est une hypothèse de travail (paie d'un chauffeur indépendant) est signalé comme tel : rien n'est décidé.
 */
import type { Lesson, Module, Question } from "./academy";

const COUT_LESSONS: Lesson[] = [
  {
    title: "⚠️ Interne : ces chiffres ne sortent pas",
    text: [
      "Tous les prix de ce module sont hors taxes et internes. On ne les donne jamais à un client, et on ne montre jamais le prix d’un transporteur à un autre transporteur.",
      "Au client, on parle seulement de son forfait de livraison et de la date fixée avec lui.",
    ],
  },
  {
    title: "Le problème à résoudre",
    text: [
      "Jusqu’ici, le fondateur a livré lui-même la plupart des voitures, avec la remorque de l’entreprise. Cela coûte peu en argent, mais cela prend environ deux à trois jours de route par semaine : du temps qu’il ne passe pas à vendre.",
      "L’objectif pour 2027 : que les voitures soient livrées sans lui, dans un délai court, à un coût qui reste en dessous de ce que le client paie pour la livraison.",
      "Votre mission : trouver, pour chaque livraison et pour l’ensemble du réseau, la solution la moins chère qui tient le délai et qui garantit une bonne remise de la voiture. Vous cherchez, vous comparez, vous proposez ; le fondateur décide.",
    ],
  },
  {
    title: "Ce que le client paie",
    list: [
      "Depuis le 24 décembre 2026, pour une Confort ou une Confort Plus, le client paie un forfait unique « Livraison et préparation » de 350 € TTC, partout en France métropolitaine : environ 292 € hors taxes.",
      "Pour une Essentielle, et pour les commandes passées avant le 24 décembre 2026, le forfait dépend de la zone : 450 €, 690 €, 790 € ou 890 € TTC, soit environ 375 €, 575 €, 658 € et 742 € hors taxes.",
      "C’est votre plafond : si le transport réel coûte plus que le forfait hors taxes, l’entreprise perd de l’argent sur cette livraison.",
      "Ce qui reste entre le forfait et le coût réel est une marge pour l’entreprise. Vous la protégez.",
    ],
  },
  {
    title: "Solution 1 : le transporteur en porte-à-porte",
    text: [
      "Un transporteur comme Rabouin vient chercher la voiture au dépôt avec son camion porte-voitures et la dépose chez le client.",
      "D’après ses devis de novembre et décembre 2026, une voiture seule coûte à peu près 230 € de prise en charge, plus 0,48 € par kilomètre (aller simple, carburant compris). C’est une estimation : seul un devis fait foi.",
    ],
    list: [
      "Compiègne, 85 km : 250 €.",
      "La Monnerie-le-Montel, 430 km : 420 €.",
      "Guingamp, 490 km : 467 €.",
      "La Coquille, 440 km, zone isolée : 545 €. Une zone isolée coûte environ 20 % de plus.",
      "Carentan, 310 km, demande urgente avant Noël : 667 €. L’urgence coûte environ 35 % de plus.",
      "Délai habituel : 10 à 15 jours, davantage en décembre.",
    ],
  },
  {
    title: "Le groupage : le levier le plus puissant",
    list: [
      "Le prix par voiture baisse fortement quand plusieurs voitures partent ensemble dans la même direction.",
      "Lot de 5, Fos → Muret, 400 km : environ 260 € par voiture.",
      "Camion complet de 13 à 14 voitures, Gennevilliers → Muret, 690 km : environ 180 € par voiture, soit 0,26 € par kilomètre et par voiture.",
      "Une voiture seule sur la même distance coûterait environ 560 € : trois fois plus.",
      "Conclusion : on ne déplace jamais les voitures une par une sur une longue distance si on peut attendre de remplir un camion.",
    ],
  },
  {
    title: "Solution 2 : un chauffeur avec notre remorque",
    text: [
      "L’entreprise a une remorque qui porte deux voitures. Un chauffeur part du dépôt, livre, et revient à vide : on compte donc toujours l’aller-retour.",
      "La route seule (gasoil et péages avec la remorque) coûte environ 0,34 € par kilomètre parcouru. Sur l’année 2026, les dépenses de route du fondateur (gasoil, péages, hôtels, repas) ont représenté environ 175 € par voiture livrée.",
      "Il faut ajouter le temps du chauffeur. Hypothèse de travail, non décidée : un chauffeur indépendant payé environ 190 € la journée complète, 100 € la demi-journée, 45 € de prime par nuit dehors, hôtel et repas payés.",
    ],
    list: [
      "Exemple à 85 km : 170 km aller-retour, une demi-journée, environ 180 € pour une voiture.",
      "Exemple à 250 km : 500 km aller-retour, une journée, environ 380 € pour une voiture ; le transporteur est estimé à 350 € : les deux se valent.",
      "Exemple à 265 km avec deux voitures dans la même direction : une journée, environ 390 € en tout, soit environ 195 € par voiture.",
      "Exemple à 430 km : 860 km aller-retour, deux jours avec une nuit, environ 830 € pour une voiture, contre environ 435 € chez le transporteur : beaucoup plus cher que le transporteur.",
      "Délai : quelques jours, et le chauffeur remet lui-même la voiture au client.",
    ],
  },
  {
    title: "Lire ces chiffres",
    list: [
      "Tout près du dépôt (moins de 150 km environ), le chauffeur avec la remorque est nettement moins cher, et plus rapide.",
      "Entre 150 et 300 km, pour une seule voiture, les deux solutions se valent en prix : c’est le délai qui fait la différence.",
      "Au-delà de 300 km, avec une seule voiture, le transporteur est moins cher : son camion roule plein, le nôtre revient à vide et il faut une nuit dehors.",
      "Deux voitures dans la même direction, livrées dans la même journée, divisent presque par deux le coût du chauffeur : c’est là qu’il gagne.",
      "Le bon réflexe : faire partir chaque voiture du dépôt le plus proche du client.",
    ],
  },
  {
    title: "Le schéma étudié pour 2027",
    text: [
      "Idée du fondateur, à chiffrer avant toute décision : approvisionner chaque dépôt (Toulouse, région parisienne, Fos) par camion complet, à environ 200 € par voiture, puis livrer les clients depuis le dépôt le plus proche.",
      "Pour la livraison finale, trois pistes à comparer : le même transporteur au départ de chaque dépôt, un autre transporteur national ou régional, ou un chauffeur local avec son propre plateau.",
      "Un seul chauffeur pour toute la France n’est pas une solution : il passerait son temps à traverser le pays à vide.",
    ],
  },
  {
    title: "Votre mission : chercher mieux",
    list: [
      "Demander à Rabouin une grille de prix par zone de distance, au départ de chaque dépôt, pour un volume annuel de 150 à 200 voitures, et non plus un devis par voiture.",
      "Trouver d’autres transporteurs de véhicules (nationaux et régionaux) et leur demander la même grille, avec les mêmes informations, pour comparer à égalité.",
      "Chercher dans chaque zone des indépendants équipés d’un plateau (dépanneurs, convoyeurs, petits garages) et leur prix à la course.",
      "Ranger chaque prix reçu dans « Prestataires & tarifs », avec la date et la source.",
      "Présenter au fondateur un tableau simple : par dépôt et par zone, la meilleure solution, son prix par voiture, son délai.",
    ],
  },
  {
    title: "Les questions à poser à chaque transporteur",
    list: [
      "Le prix hors taxes par voiture, carburant compris, et la façon dont il varie (indexation carburant).",
      "Le prix pour 1, 2, 5 voitures et pour un camion complet.",
      "Le délai entre la commande et la livraison, et s’il est garanti.",
      "Le chauffeur peut-il attendre que le client ait essayé la voiture et fait son virement instantané avant de la laisser ? C’est indispensable : notre client paie à la livraison.",
      "L’assurance pendant le transport, et ce qui se passe en cas de dégât.",
      "L’accès : un camion porte-voitures a besoin d’une rue accessible aux poids lourds ; sinon, il faut un plateau plus petit.",
    ],
  },
  {
    title: "Utiliser le simulateur",
    list: [
      "Dans l’espace équipe : Logistique → « 🧮 Simulateur de coût ».",
      "La carte : touchez n’importe quel endroit en France. Le simulateur prend le dépôt le plus proche et affiche le coût par voiture pour chaque solution. Les points orange sont les devis réels déjà reçus : touchez-les pour voir le prix payé.",
      "Les zones de couleur montrent où le chauffeur avec la remorque est intéressant : vert à moins de 150 km d’un dépôt, jaune entre 150 et 300 km.",
      "Le tableau « Repères » donne le coût par voiture et par kilomètre de 50 à 600 km.",
      "Pour un calcul précis, vous indiquez la distance du dépôt au client et le forfait payé par le client.",
      "Le simulateur calcule le coût par voiture du transporteur (estimation sur les devis Rabouin) et du chauffeur avec la remorque, et ce qui reste sur le forfait.",
      "Vous ajoutez les devis d’autres transporteurs pour le même trajet : le simulateur les classe et calcule leur prix au kilomètre.",
      "Vous pouvez modifier les hypothèses (paie du chauffeur, prix du gasoil) pour voir ce qui change.",
      "Commencez par les exemples réels proposés, pour vérifier que vous retrouvez les ordres de grandeur de ce module.",
    ],
  },
  {
    title: "Votre première semaine : le programme",
    text: [
      "Consigne du fondateur : votre priorité de départ, c’est la logistique. Votre première semaine sert à connaître le terrain, à démarcher des transporteurs et à obtenir de vrais prix. Un peu de prospection de professionnels est possible ensuite, mais seulement quand ce programme est fait.",
    ],
    list: [
      "Jour 1 : terminer ce module, puis jouer avec le simulateur. Faire les douze trajets tests de la leçon suivante et noter pour chacun le prix estimé et le dépôt de départ.",
      "Jour 2 : ouvrir « Prestataires & tarifs », repérer les transporteurs de véhicules, en choisir dix. Leur envoyer la même demande de prix pour trois trajets tests (un par dépôt). L’outil autorise dix e-mails par jour ; le fondateur est en copie.",
      "Jour 3 : appeler ceux qui n’ont pas répondu. Un appel de cinq minutes obtient souvent plus qu’un e-mail. Poser les six questions de ce module et noter chaque échange dans l’historique du prestataire.",
      "Jour 4 : ranger chaque prix reçu dans « Prestataires & tarifs », le comparer dans le simulateur à l’estimation, et lancer une deuxième vague vers de nouveaux transporteurs.",
      "Jour 5 : remettre au fondateur un tableau d’une page : par dépôt et par distance, le meilleur transporteur, son prix par voiture, son délai, et s’il accepte d’attendre le virement du client. Ajouter vos trois recommandations.",
    ],
  },
  {
    title: "Les douze trajets tests",
    text: [
      "Ces trajets servent à vous entraîner et à demander des prix comparables. Distances approximatives par la route ; estimation pour une voiture seule, hors taxes, d’après les devis déjà reçus. Votre objectif : trouver moins cher, ou aussi cher mais plus rapide.",
    ],
    list: [
      "Gennevilliers → Rouen (76), environ 130 km : estimation 290 €.",
      "Gennevilliers → Reims (51), environ 150 km : estimation 300 €.",
      "Gennevilliers → Lille (59), environ 220 km : estimation 335 €.",
      "Gennevilliers → Nantes (44), environ 385 km : estimation 415 €.",
      "Gennevilliers → Strasbourg (67), environ 490 km : estimation 465 €.",
      "Muret → Pau (64), environ 180 km : estimation 315 €.",
      "Muret → Bordeaux (33), environ 260 km : estimation 355 €.",
      "Muret → Montpellier (34), environ 260 km : estimation 355 €.",
      "Muret → Limoges (87), environ 310 km : estimation 380 €.",
      "Fos-sur-Mer → Nice (06), environ 235 km : estimation 345 €.",
      "Fos-sur-Mer → Grenoble (38), environ 290 km : estimation 370 €.",
      "Fos-sur-Mer → Lyon (69), environ 300 km : estimation 375 €.",
    ],
  },
  {
    title: "Démarcher un transporteur : ce qu’on dit",
    list: [
      "On se présente : NeoDrive, marque toulousaine de voitures sans permis électriques, livrées chez des particuliers partout en France.",
      "On dit la vérité sur le besoin : nous consultons plusieurs transporteurs pour un volume régulier, de l’ordre de 150 à 200 voitures par an, au départ de trois dépôts.",
      "On décrit la voiture avec les caractéristiques enregistrées dans le système, sans rien inventer : petite voiture, roulante, neuve.",
      "On demande un prix par voiture pour deux ou trois trajets précis, puis une grille par distance.",
      "On ne donne jamais le nom ni l’adresse d’un client : la ville et le département suffisent.",
      "On ne dit jamais le prix d’un concurrent. On peut dire : « nous comparons plusieurs offres ».",
      "On termine par une date : « Pouvez-vous me répondre avant jeudi ? »",
    ],
  },
  {
    title: "Exercice",
    text: [
      "Un client à 250 km du dépôt de Gennevilliers paie un forfait de 350 € TTC (livraison et préparation). Un deuxième client, dans la même direction, à 280 km, attend aussi sa voiture.",
      "Avec le simulateur, calculez le coût par voiture : transporteur pour une voiture seule, chauffeur pour une voiture, chauffeur pour deux voitures. Quelle solution proposez-vous, et combien reste-t-il sur le forfait ?",
      "Puis demandez un devis réel à deux transporteurs pour ce même trajet et comparez-les à l’estimation.",
    ],
  },
];

const COUT_QUIZ: Question[] = [
  {
    q: "Quel est le plafond à ne pas dépasser pour le coût d’une livraison ?",
    options: ["Le prix de la voiture", "Le forfait de livraison payé par le client, hors taxes", "1 000 € dans tous les cas", "Il n’y a pas de plafond"],
    answer: 1,
    why: "Si le transport réel coûte plus que le forfait hors taxes payé par le client, l’entreprise perd de l’argent sur la livraison.",
  },
  {
    q: "D’après les devis reçus, combien coûte à peu près une voiture seule chez le transporteur ?",
    options: ["Environ 230 € de prise en charge plus 0,48 € par kilomètre", "Toujours 180 €", "1 € par kilomètre", "Le même prix quelle que soit la distance"],
    answer: 0,
    why: "C’est l’ordre de grandeur tiré des devis de novembre et décembre 2026 ; un devis réel remplace toujours l’estimation.",
  },
  {
    q: "Pourquoi un camion complet coûte-t-il environ 180 € par voiture au lieu de 560 € pour une voiture seule ?",
    options: ["Parce que le transporteur fait un cadeau", "Parce que le coût du camion est partagé entre 13 ou 14 voitures", "Parce que la distance est plus courte", "Parce que les voitures voyagent sans assurance"],
    answer: 1,
    why: "Le groupage est le levier le plus puissant : le même camion, le même trajet, divisé par le nombre de voitures.",
  },
  {
    q: "Pourquoi compte-t-on l’aller-retour pour un chauffeur avec notre remorque ?",
    options: ["Parce qu’il revient à vide au dépôt", "Parce qu’il livre deux fois", "Pour gonfler le prix", "On ne compte que l’aller"],
    answer: 0,
    why: "Le chauffeur revient à vide : gasoil, péages et temps se paient dans les deux sens.",
  },
  {
    q: "Un client seul est à 430 km du dépôt. Quelle solution est en général la moins chère ?",
    options: ["Le chauffeur avec la remorque, toujours", "Le transporteur en porte-à-porte", "Deux chauffeurs", "Faire venir le client au dépôt"],
    answer: 1,
    why: "Loin du dépôt, avec une seule voiture, il faut deux jours et une nuit au chauffeur : le transporteur est moins cher. Un particulier n’a pas de retrait sur place.",
  },
  {
    q: "Deux clients sont à 250 et 280 km, dans la même direction. Que proposez-vous d’abord de chiffrer ?",
    options: ["Deux transports séparés", "Un seul trajet de la remorque avec les deux voitures", "Attendre un camion complet de 13 voitures", "Annuler une des deux livraisons"],
    answer: 1,
    why: "Deux voitures sur le même trajet divisent presque par deux le coût par voiture, avec un délai court.",
  },
  {
    q: "Quelle question est indispensable à poser à un nouveau transporteur ?",
    options: ["La couleur de ses camions", "S’il accepte d’attendre l’essai et le virement instantané du client avant de laisser la voiture", "Son chiffre d’affaires", "S’il connaît nos concurrents"],
    answer: 1,
    why: "Notre client paie à la livraison, après avoir vu et essayé la voiture : le transporteur doit respecter cette procédure.",
  },
  {
    q: "Vous recevez un devis d’un nouveau transporteur. Que faites-vous ?",
    options: ["Je le garde dans ma boîte e-mail", "Je le range dans « Prestataires & tarifs » avec la date et la source, et je le compare dans le simulateur", "Je le montre à Rabouin pour faire baisser son prix", "Je le communique au client"],
    answer: 1,
    why: "Chaque prix est rangé dans le système et comparé. On ne montre jamais le prix d’un transporteur à un autre, ni un prix interne à un client.",
  },
  {
    q: "Qui décide de changer de transporteur ou d’organisation ?",
    options: ["Vous seule", "Le transporteur le moins cher", "Le fondateur, sur votre proposition chiffrée", "Le client"],
    answer: 2,
    why: "Vous cherchez, vous comparez et vous proposez un tableau chiffré ; le fondateur décide.",
  },
  {
    q: "Le moins cher est-il toujours le meilleur choix ?",
    options: ["Oui, seul le prix compte", "Non : il faut aussi regarder le délai et la qualité de la remise au client", "Non, il faut toujours prendre le plus cher", "Oui, si le client est d’accord"],
    answer: 1,
    why: "Un délai de deux semaines peut faire perdre une vente, et une mauvaise remise (pas d’essai, pas d’attente du virement) met le paiement en danger.",
  },
];

export const LOGISTIQUE_COUT_MODULE: Module = {
  key: "logistique-cout",
  audience: "logistique",
  icon: "🧮",
  title: "Le coût d’une livraison : comprendre, simuler, optimiser",
  summary: "Le problème à résoudre pour 2027, ce que le client paie, le prix d’un transporteur au kilomètre, le groupage, le coût d’un chauffeur avec notre remorque, les questions à poser, et le simulateur de coût de l’espace équipe.",
  lessons: COUT_LESSONS,
  say: [
    "Au fondateur : « Pour ce client à 310 km : transporteur environ … € HT, chauffeur avec la remorque environ … € HT, forfait client 292 € HT. Je propose … »",
    "À un transporteur : « Pourriez-vous me donner une grille de prix par zone de distance, par voiture, au départ de nos trois dépôts, pour un volume annuel de 150 à 200 voitures ? »",
    "À un transporteur : « Votre chauffeur peut-il attendre l’essai et le virement du client avant de laisser la voiture ? »",
  ],
  never: [
    "Donner un prix interne à un client.",
    "Montrer le devis d’un transporteur à un autre transporteur.",
    "Comparer deux solutions sans calculer le coût par voiture et le délai.",
    "Présenter comme décidée une organisation qui n’est qu’à l’étude.",
    "Dire « entrepôt » : on dit « dépôt » ou « centre logistique ».",
  ],
  quiz: COUT_QUIZ,
};
