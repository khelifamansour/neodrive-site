/**
 * NeoDrive Academy — partie B, modules du fondateur (prioritaires sur tout le reste du contenu NeoDrive).
 * Module « fondateur » : présentation, enlever la peur, qualité, ce qui nous distingue.
 * Module « fondateur-valeur » : la Confort, pourquoi c’est moins cher, le transport, le coût d’utilisation, les mensualités, les délais.
 * Texte brut d'origine : docs/formation/ARGUMENTAIRE-FONDATEUR.md.
 *
 * Pour ajouter un nouveau contenu du fondateur (modèles, autonomie…) :
 *  1. le recopier tel quel dans docs/formation/ARGUMENTAIRE-FONDATEUR.md (nouvelle section datée) ;
 *  2. ajouter une leçon dans FONDATEUR_LESSONS ou VALEUR_LESSONS (un thème = une leçon), ou créer un nouveau module
 *     sur le même modèle et l’ajouter à FONDATEUR_MODULES (il apparaît alors dans la partie B, après les autres) ;
 *  3. ajouter les phrases prêtes à dire dans FONDATEUR_SAY et, si besoin, dans FONDATEUR_ARGUMENTAIRE ;
 *  4. ajouter 1 ou 2 questions dans le QCM du module (8 à 12 questions : remplacer plutôt qu'empiler).
 */
import type { ArgItem, Lesson, Module, Question } from "./academy";
import { CREDIT_WARNING } from "./neodrive-finance";

export const FONDATEUR_LESSONS: Lesson[] = [
  {
    title: "Priorité n° 1 : enlever la peur",
    image: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "Nous livrons jusqu’à la porte du client", width: 1152, height: 1536 },
    text: [
      "En France, beaucoup de clients ont peur de l’arnaque. C’est normal : NeoDrive existe uniquement en ligne, sans concession ni magasin. Notre premier travail, avant même de parler de la voiture, c’est d’enlever cette peur, calmement, avec des faits.",
      "On explique pourquoi nous fonctionnons ainsi : c’est de la vente directe, en direct de la marque, sans intermédiaire, sans concession. Il n’y a ni magasin ni vendeur à payer : c’est exactement ce qui permet un prix dès 3 990 €.",
    ],
  },
  {
    title: "« L’annonce était près de chez moi… et vous êtes à Toulouse ? »",
    text: [
      "Cas très fréquent : le client voit une annonce dans sa région, puis découvre que NeoDrive est à Toulouse. Il se demande si on lui a menti.",
      "On répond simplement et avec le sourire : oui, NeoDrive est une marque toulousaine, et les voitures partent de Toulouse. L’annonce est dans sa région parce que nous livrons jusqu’à sa porte, partout en France.",
    ],
    list: [
      "« Oui, nous sommes une marque toulousaine : les voitures partent de Toulouse. Notre annonce est chez vous parce que nous livrons jusqu’à votre porte. Vous êtes à Brest ? On livre à Brest. »",
    ],
  },
  {
    title: "« Je veux voir la voiture » / « Je veux l’essayer »",
    image: { src: "/neodrive-switch/photos/confort-exterieur-avant.jpg", alt: "Vue avant réelle de la NeoDrive SWITCH Confort", caption: "NeoDrive SWITCH Confort, photo réelle", width: 1536, height: 1152 },
    list: [
      "Voir la voiture : « Il y a des vidéos détaillées sur notre site : vous pouvez tout voir en détail, l’extérieur, l’intérieur, le coffre, le tableau de bord. Je vous envoie le lien ? »",
      "L’essayer : « On vous la livre, et vous ne payez qu’à la livraison. Le jour de la livraison, vous pouvez l’essayer. »",
    ],
  },
  {
    title: "Rassurer sur le paiement",
    text: [
      "Paiement uniquement à la livraison, aucun acompte. Le client voit la voiture chez lui, l’essaie, et c’est seulement à ce moment-là qu’il paie.",
      "C’est l’argument le plus fort contre la peur de l’arnaque : le client ne prend aucun risque avant d’avoir la voiture devant lui.",
    ],
  },
  {
    title: "Rassurer sur la qualité",
    image: { src: "/neodrive-switch/photos/confort-tableau-de-bord.jpg", alt: "Tableau de bord réel de la NeoDrive SWITCH Confort", caption: "Une conception simple, donc fiable", width: 1536, height: 1152 },
    list: [
      "Sur les 12 derniers mois : zéro panne, sauf un seul client, et sa panne venait du non-respect des consignes d’utilisation.",
      "Le produit existe depuis 4 ans : il est très stable.",
      "NeoDrive est une marque toulousaine, et les voitures sont garanties.",
      "En cas de problème, nous envoyons un technicien chez le client, qui répare la voiture. Pour une petite pièce (par exemple une ampoule), nous envoyons la pièce.",
      "La voiture repose sur seulement 3 composants principaux : le moteur, le contrôleur et l’onduleur. C’est cette simplicité qui fait sa grande fiabilité.",
    ],
  },
  {
    title: "Ce qui nous distingue",
    list: [
      "La qualité de construction et la simplicité : plus c’est compliqué, plus il y a de risque de panne. Ici, quasiment aucune panne.",
      "Un service après-vente rapide, des pièces disponibles sur notre site, et des avis clients à lire sur notre site.",
      "La vente directe, de la marque au particulier, avec la livraison jusqu’à la porte.",
      "L’assistance au démarrage : la prise en main est expliquée au client le jour de la livraison.",
      "Une carrosserie en acier : plus de sécurité, elle ne se fissure pas, et elle est plus facile et moins chère à réparer.",
      "Un excellent équipement (voir la leçon suivante) : c’est un argument très fort pour les jeunes et pour leurs parents.",
    ],
  },
  {
    title: "L’équipement : un vrai point fort, à présenter avec enthousiasme",
    image: [
      { src: "/neodrive-switch/photos/confort-tableau-de-bord.jpg", alt: "Tableau de bord réel de la NeoDrive SWITCH Confort", caption: "Radio Bluetooth, écran de la caméra de recul", width: 1536, height: 1152 },
      { src: "/neodrive-switch/photos/confort-interieur-sieges.jpg", alt: "Les deux sièges de la NeoDrive SWITCH Confort", caption: "De vrais sièges, confortables", width: 1536, height: 1152 },
    ],
    text: [
      "Pour un jeune et pour ses parents, l’équipement fait souvent la différence. On le présente avec enthousiasme : c’est un excellent équipement pour ce prix. Et pour chaque équipement, on dit au client ce que ça lui apporte, à lui.",
      "Attention à la version : caméra de recul, radar de recul, radio Bluetooth et USB, toit ouvrant avec ventilateurs, alarme et chauffage sont de série sur la Confort (et sur la Confort Plus, la version la plus complète). L’Essentielle, la plus simple, ne les a pas.",
    ],
    list: [
      "Caméra de recul : elle aide à se garer et évite les accrochages et les accidents.",
      "Radar de recul : il bipe à l’approche d’un obstacle et évite les accidents en marche arrière.",
      "Alarme antivol : il y a des vols de batteries et de voitures sans permis ; l’alarme protège la voiture.",
      "De vrais sièges : du confort et un bon maintien, même sur les trajets de tous les jours.",
      "Radio et Bluetooth : le téléphone et la musique, en gardant les mains sur le volant, en sécurité.",
      "Toit ouvrant avec ventilateurs : de l’air et de la lumière, c’est très agréable.",
    ],
  },
  {
    title: "Comparer avec la Citroën Ami (en restant factuel)",
    text: [
      "Beaucoup de clients connaissent la Citroën Ami. Seulement quand le client en parle, on compare avec des faits vérifiables, sans dénigrer : ce sont ceux de notre page comparative « Citroën Ami ou NeoDrive ». On ne fait jamais de liste de marques concurrentes.",
    ],
    list: [
      "Prix : l’Ami neuve démarre autour de 7 990 à 8 190 € selon la version ; la NeoDrive Confort, en stock, est à 5 990 €.",
      "Carrosserie : panneaux en plastique pour l’Ami ; structure et carrosserie en acier pour NeoDrive.",
      "Équipement : l’Ami est volontairement minimaliste, avec des packs d’accessoires en option ; la NeoDrive Confort a de série le chauffage, la caméra et le radar de recul, la radio Bluetooth / USB, le toit ouvrant et l’alarme antivol.",
      "On reste honnête : l’Ami annonce 75 km d’autonomie ; NeoDrive dit « jusqu’à 70 km » pour la Confort. Pour les trajets du quotidien, les deux conviennent.",
    ],
  },
  {
    title: "La phrase clé",
    text: ["« Vous ne payez qu’à la livraison, quand vous avez le sourire. » C’est la phrase qui résume tout : aucun acompte, le client voit la voiture, l’essaie, et ne paie que lorsqu’il est content."],
  },
];

export const FONDATEUR_SAY: string[] = [
  "« Je comprends tout à fait, beaucoup de nos clients se posaient la même question. Nous vendons uniquement en ligne, en direct de la marque, sans intermédiaire et sans concession : c’est ce qui nous permet de proposer une voiture neuve dès 3 990 €. »",
  "« Oui, nous sommes une marque toulousaine et les voitures partent de Toulouse. Notre annonce est chez vous parce que nous livrons jusqu’à votre porte. Vous êtes à Brest ? On livre à Brest. »",
  "« Vous voulez la voir ? Il y a des vidéos détaillées sur notre site : vous pouvez tout voir en détail. »",
  "« Vous voulez l’essayer ? On vous la livre, et vous ne payez qu’à la livraison : le jour J, vous l’essayez avant de payer. Aucun acompte. »",
  "« Sur les 12 derniers mois, nous n’avons eu aucune panne, sauf un seul cas, dû au non-respect des consignes d’utilisation. Le produit existe depuis 4 ans, il est très stable. »",
  "« La voiture repose sur 3 composants principaux : le moteur, le contrôleur et l’onduleur. Plus c’est simple, plus c’est fiable. »",
  "« En cas de problème, nous envoyons un technicien chez vous pour réparer. Pour une petite pièce, comme une ampoule, nous vous l’envoyons. »",
  "« La carrosserie est en acier : c’est plus sûr, ça ne se fissure pas, et c’est plus facile et moins cher à réparer. »",
  "« La Confort a la caméra et le radar de recul pour se garer sans accrochage, et une alarme antivol : il y a des vols de batteries et de voitures sans permis, elle est protégée. »",
  "« Vous ne payez qu’à la livraison, quand vous avez le sourire. »",
];

export const FONDATEUR_NEVER: string[] = [
  "Dire « notre usine », « nous fabriquons » ou « nous sommes le fabricant » : on dit « marque toulousaine », « vente directe, en direct de la marque, sans intermédiaire, sans concession ».",
  "Dire « fabriquée en France », citer un pays ou un lieu de fabrication, ou parler d’importation : l’origine, c’est « marque toulousaine », et c’est tout.",
  "Nier que NeoDrive est à Toulouse, ou laisser croire qu’on a un magasin dans la région du client.",
  "Demander un acompte ou un paiement avant la livraison, quelle que soit la version ; proposer les espèces, le chèque ou la carte bancaire.",
  "Dire quoi que ce soit qui fait peur au client : on rassure toujours, avec des faits.",
  "Dénigrer la Citroën Ami ou une autre marque, ou citer une liste de marques concurrentes.",
  "Promettre à un client de l’Essentielle la caméra, le radar, l’alarme ou le Bluetooth : ils sont sur la Confort et la Confort Plus.",
];

const PEUR_ARGUMENTAIRE: ArgItem[] = [
  { theme: "Enlever la peur", objection: "« C’est une arnaque ? Vous n’avez pas de magasin. »", reponse: "Je comprends, c’est une question que beaucoup se posent. Nous faisons de la vente directe, en direct de la marque, sans intermédiaire et sans concession : c’est ce qui permet un prix dès 3 990 €. Et vous ne payez qu’à la livraison, aucun acompte." },
  { theme: "Enlever la peur", objection: "« L’annonce était près de chez moi, mais vous êtes à Toulouse ? »", reponse: "Oui, nous sommes une marque toulousaine et les voitures partent de Toulouse. L’annonce est dans votre région parce que nous livrons jusqu’à votre porte. Vous êtes à Brest ? On livre à Brest." },
  { theme: "Enlever la peur", objection: "« Je veux voir la voiture. »", reponse: "Il y a des vidéos détaillées sur notre site : vous pouvez tout voir en détail. Je vous envoie le lien ?" },
  { theme: "Enlever la peur", objection: "« Je veux l’essayer avant. »", reponse: "On vous la livre et vous ne payez qu’à la livraison : le jour de la livraison, vous pouvez l’essayer avant de payer." },
  { theme: "Enlever la peur", objection: "« Et si elle tombe en panne ? »", reponse: "Sur les 12 derniers mois, zéro panne, sauf un seul client dont la panne venait du non-respect des consignes d’utilisation. Le produit existe depuis 4 ans et repose sur 3 composants principaux : moteur, contrôleur, onduleur. En cas de problème, nous envoyons un technicien chez vous ; pour une petite pièce, on vous l’envoie." },
  { theme: "Enlever la peur", objection: "« Pourquoi NeoDrive plutôt qu’une Citroën Ami ? »", reponse: "L’Ami démarre autour de 8 000 €, avec des panneaux en plastique et un équipement minimaliste. La Confort est à 5 990 €, en acier, avec chauffage, caméra et radar de recul, radio Bluetooth, toit ouvrant et alarme antivol. Et vous ne payez qu’à la livraison, quand vous avez le sourire." },
];

export const FONDATEUR_QUIZ: Question[] = [
  { q: "Quelle est la priorité n° 1 dans un appel, selon le fondateur ?", options: ["Enlever la peur de l’arnaque, avec des faits", "Donner tout de suite le RIB", "Parler de la vitesse maximale", "Proposer une remise"], answer: 0, why: "Beaucoup de clients ont peur parce que NeoDrive n’existe qu’en ligne : on rassure d’abord." },
  { q: "Pourquoi le prix commence-t-il dès 3 990 € ?", options: ["Vente directe, en direct de la marque, sans intermédiaire et sans concession", "Parce que les voitures sont d’occasion", "Parce qu’il n’y a pas de garantie", "Parce que c’est une promotion de fin d’année"], answer: 0, why: "Pas de magasin, pas de concession, pas d’intermédiaire : c’est ce qui fait le prix." },
  { q: "Un client a vu l’annonce près de chez lui, à Brest, et découvre que NeoDrive est à Toulouse. Que répondez-vous ?", options: ["« Oui, nous sommes une marque toulousaine ; l’annonce est chez vous parce que nous livrons jusqu’à votre porte. Vous êtes à Brest ? On livre à Brest. »", "« Nous avons un magasin à Brest. »", "« C’est une erreur de l’annonce. »", "« Il faudra venir la chercher à Toulouse. »"], answer: 0, why: "On assume la marque toulousaine et on explique la livraison à domicile." },
  { q: "Le client dit : « Je veux l’essayer. » Votre réponse ?", options: ["On la lui livre, il ne paie qu’à la livraison : le jour de la livraison, il peut l’essayer", "Il peut l’essayer au garage le plus proche", "L’essai coûte 100 €", "Il n’y a jamais d’essai possible"], answer: 0, why: "L’essai se fait chez lui, le jour de la livraison, avant de payer." },
  { q: "Combien de pannes sur les 12 derniers mois ?", options: ["Zéro, sauf un seul client dont la panne venait du non-respect des consignes d’utilisation", "Une dizaine", "On ne sait pas", "Une par voiture"], answer: 0, why: "C’est le chiffre donné par le fondateur : il rassure sur la fiabilité." },
  { q: "Pourquoi la carrosserie en acier est-elle un avantage ?", options: ["Plus de sécurité, elle ne se fissure pas, et elle est plus facile et moins chère à réparer", "Elle rend la voiture plus rapide", "Elle augmente l’autonomie à 150 km", "Elle supprime le besoin d’assurance"], answer: 0, why: "Acier = sécurité, pas de fissure, réparation plus simple et moins chère." },
  { q: "Pourquoi l’alarme antivol est-elle importante pour le client ?", options: ["Il y a des vols de batteries et de voitures sans permis : l’alarme protège la voiture", "Elle remplace l’assurance", "Elle permet de rouler plus vite", "Elle sert à recharger la batterie"], answer: 0, why: "C’est un bénéfice concret : protéger la voiture et sa batterie." },
  { q: "Quels sont les 3 composants principaux de la voiture ?", options: ["Le moteur, le contrôleur et l’onduleur", "La boîte de vitesses, l’embrayage et le turbo", "Le carburateur, la courroie et le pot d’échappement", "Le GPS, la radio et l’alarme"], answer: 0, why: "Seulement 3 composants principaux : c’est cette simplicité qui fait sa fiabilité." },
  { q: "En cas de problème sur la voiture d’un client, que fait NeoDrive ?", options: ["On envoie un technicien chez le client ; pour une petite pièce (une ampoule), on envoie la pièce", "Le client doit ramener la voiture à Toulouse", "On ne fait rien après la livraison", "On rembourse toujours la voiture"], answer: 0, why: "Technicien chez le client, ou envoi de la pièce pour une petite réparation." },
  { q: "Un parent demande si l’Essentielle a la caméra de recul. Que répondez-vous ?", options: ["Non : caméra, radar de recul, alarme et Bluetooth sont sur la Confort et la Confort Plus", "Oui, toutes les versions l’ont", "Oui, en option gratuite", "Je ne sais pas, peu importe"], answer: 0, why: "On est précis sur les versions : l’Essentielle est la plus simple." },
  { q: "Quelle est la phrase clé du fondateur sur le paiement ?", options: ["« Vous ne payez qu’à la livraison, quand vous avez le sourire. »", "« Payez maintenant, vous serez livré plus vite. »", "« Un petit acompte et c’est réservé. »", "« Le paiement se fait avant l’expédition. »"], answer: 0, why: "Aucun acompte : le client paie seulement quand il est content." },
  { q: "Laquelle de ces phrases est interdite ?", options: ["« Notre usine fabrique la voiture. »", "« Nous sommes une marque toulousaine. »", "« Vente directe, en direct de la marque, sans intermédiaire. »", "« Vous ne payez qu’à la livraison. »"], answer: 0, why: "Jamais « notre usine », « nous fabriquons » ou « nous sommes le fabricant »." },
];

export const FONDATEUR_MODULE: Module = {
  key: "fondateur",
  audience: "both",
  part: "B",
  icon: "⭐",
  title: "Présentation de l’entreprise et du produit · Enlever la peur",
  summary: "La parole du fondateur, à connaître par cœur : rassurer sur la confiance, le paiement et la qualité.",
  lessons: FONDATEUR_LESSONS,
  say: FONDATEUR_SAY,
  never: FONDATEUR_NEVER,
  quiz: FONDATEUR_QUIZ,
};

// ───────────────────────────── Module 2 du fondateur : vendre la valeur

export const VALEUR_LESSONS: Lesson[] = [
  {
    title: "On oriente toujours vers la Confort",
    image: { src: "/neodrive-switch/photos/confort-exterieur-avant.jpg", alt: "Vue avant réelle de la NeoDrive SWITCH Confort", caption: "La Confort, le milieu de gamme, en stock", width: 1536, height: 1152 },
    text: [
      "Pour l’instant, on cherche toujours à vendre la Confort, le milieu de gamme : c’est celle que nous avons en stock.",
      "La phrase à dire : « La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée. »",
    ],
  },
  {
    title: "Pourquoi c’est moins cher : 3 000 à 4 000 € d’économie, voire plus",
    text: ["Le client économise 3 000 à 4 000 €, voire plus, par rapport au circuit classique. Il faut savoir expliquer pourquoi, simplement :"],
    list: [
      "Pas d’intermédiaire : le client achète en direct de la marque.",
      "Pas de budget marketing comme les grandes marques : leurs publicités télé coûtent plusieurs millions, et ce coût se retrouve dans le prix de la voiture.",
      "Pas de réseau de revendeurs ni de concession à rémunérer : dans le circuit classique, chaque intermédiaire prend sa part.",
      "On ne donne jamais de chiffre de marge, de prix usine, de prix d’achat ni de prix revendeur.",
      "Vocabulaire : on dit « en direct de la marque », « vente directe, sans intermédiaire, sans concession ». Jamais « notre usine ».",
    ],
  },
  {
    title: "Vendre le transport",
    image: { src: "/neodrive-switch/photos/confort-transport-dechargement.jpg", alt: "NeoDrive SWITCH transportées sur plateau avant leur livraison", caption: "Un vrai transport en camion jusque chez le client", width: 1152, height: 1536 },
    text: [
      "En contrepartie de la vente directe, il y a la livraison. Si le client trouve que c’est cher, on explique : c’est un vrai transport en camion depuis Toulouse jusque chez lui, avec le carburant, le chauffeur qui lui amène la voiture, etc.",
      "Et surtout : même livraison comprise, le coût total reste bien plus bas qu’ailleurs.",
    ],
  },
  {
    title: "Un coût d’utilisation très faible",
    text: ["Le prix d’achat est bas, et le coût d’utilisation aussi. C’est un argument très fort :"],
    list: [
      "Pas de contrôle technique pendant 5 ans.",
      "Par rapport à une voiture qui a déjà roulé : la garantie, et zéro frais.",
      "Pas d’entretien comme sur un diesel.",
      "Environ 2 000 € d’économies sur 3 ans par rapport à une vieille voiture sans permis qui a déjà beaucoup roulé : la voiture est quasiment remboursée par les économies. (Avec le client, on ne dit jamais « occasion ».)",
      "À retenir : coût d’achat bas ET coût d’utilisation bas.",
    ],
  },
  {
    title: "Proposer les mensualités",
    text: [
      "Le commercial propose le paiement en mensualités grâce à un crédit. NeoDrive ne fait pas elle-même de paiement en plusieurs fois : le crédit vient d’un organisme (la banque du client, ou par exemple la Macif, vers qui le fondateur oriente les clients ; à vérifier avec le client et son organisme). La Macif traite directement avec le client : NeoDrive ne reçoit pas sa réponse, il faut la demander au client.",
      "Le plus simple : faire avec le client la simulation sur la page Financement du site, puis déposer son dossier en ligne. La mensualité exacte s’affiche dans la simulation : on ne donne jamais soi-même de taux ni de mensualité, et on ne promet jamais l’acceptation du dossier.",
      `Mention à toujours rappeler : « ${CREDIT_WARNING} »`,
    ],
  },
  {
    title: "Les délais de la Confort",
    text: [
      "La Confort est en stock. Elle est livrée en 1 à 4 semaines selon la région et la période, et ça peut être plus rapide : par exemple, une commande passée cette semaine peut être livrée la semaine suivante, sous réserve de la disponibilité du transporteur et d’un créneau de livraison.",
      "On ne promet jamais une date ferme avant la confirmation du transporteur. On appelle le client pour fixer le jour et l’heure.",
    ],
  },
];

export const VALEUR_SAY: string[] = [
  "« La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée. »",
  "« Vous économisez 3 000 à 4 000 €, voire plus : pas d’intermédiaire, pas de pubs télé à plusieurs millions, pas de revendeur qui prend sa marge. Vous achetez en direct de la marque. »",
  "« La livraison, c’est un vrai transport en camion depuis Toulouse jusque chez vous, avec le chauffeur qui vous l’amène. Et même livraison comprise, le total reste bien plus bas qu’ailleurs. »",
  "« Pas de contrôle technique pendant 5 ans, pas d’entretien comme sur un diesel : environ 2 000 € d’économies sur 3 ans par rapport à une vieille sans permis qui a déjà beaucoup roulé. »",
  "« Vous préférez payer en mensualités ? On fait la simulation ensemble sur notre page Financement. Un crédit vous engage et doit être remboursé : vérifiez vos capacités de remboursement avant de vous engager. »",
  "« La Confort est en stock : la livraison prend 1 à 4 semaines selon votre région et la période, parfois plus rapide. On vous appelle pour fixer le jour dès que le transporteur confirme. »",
];

export const VALEUR_NEVER: string[] = [
  "Dire « notre usine » : on dit « en direct de la marque ».",
  "Donner un taux, une mensualité ou promettre l’acceptation d’un crédit.",
  "Oublier la mention : « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »",
  "Promettre une date de livraison ferme avant la confirmation du transporteur.",
  "Parler de marge, de prix usine ou de prix revendeur, ou dire le mot « occasion » au client.",
  "Pousser l’Essentielle ou la Confort Plus en premier : on oriente vers la Confort (en respectant le choix du client).",
];

export const VALEUR_ARGUMENTAIRE: ArgItem[] = [
  { theme: "Valeur", objection: "« Pourquoi c’est si peu cher ? »", reponse: "Vous économisez 3 000 à 4 000 €, voire plus : pas d’intermédiaire, pas de budget publicitaire de grande marque, pas de réseau de revendeurs. Vous achetez en direct de la marque." },
  { theme: "Valeur", objection: "« La livraison est chère. »", reponse: "C’est un vrai transport en camion depuis Toulouse jusque chez vous : le carburant, le chauffeur qui vous amène la voiture… Et même livraison comprise, le coût total reste bien plus bas qu’ailleurs." },
  { theme: "Valeur", objection: "« Une occasion me coûterait moins cher. »", reponse: "À l’achat peut-être, mais pas à l’usage : une voiture neuve, garantie, zéro frais, pas de contrôle technique pendant 5 ans, pas d’entretien comme sur un diesel. Environ 2 000 € d’économies sur 3 ans par rapport à une vieille sans permis qui a déjà beaucoup roulé. (On ne reprend pas le mot « occasion ».)" },
  { theme: "Valeur", objection: "« Je ne peux pas payer d’un coup. »", reponse: "On peut passer par des mensualités avec un crédit : on fait la simulation ensemble sur notre page Financement, et vous déposez votre dossier en ligne. Un crédit vous engage et doit être remboursé ; vérifiez vos capacités de remboursement avant de vous engager." },
  { theme: "Valeur", objection: "« C’est long ? »", reponse: "La Confort est en stock : 1 à 4 semaines selon votre région et la période, et parfois plus rapide, une commande de cette semaine peut être livrée la semaine suivante, selon le transporteur et les créneaux. On vous appelle pour fixer le jour dès que c’est confirmé." },
];

export const VALEUR_QUIZ: Question[] = [
  { q: "Quelle version cherche-t-on toujours à vendre pour l’instant ?", options: ["La Confort, le milieu de gamme, en stock", "L’Essentielle, la moins chère", "La Confort Plus, la plus chère", "Peu importe"], answer: 0, why: "La Confort est en stock : « c’est la voiture la plus équilibrée »." },
  { q: "Quelle phrase dire pour orienter vers la Confort ?", options: ["« La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée. »", "« Les autres versions sont mauvaises. »", "« Il n’en reste qu’une. »", "« La Confort est la seule qui roule. »"], answer: 0, why: "Une preuve sociale vraie, sans dénigrer les autres versions." },
  { q: "Combien le client économise-t-il par rapport au circuit classique ?", options: ["3 000 à 4 000 €, voire plus", "50 €", "20 000 €", "Rien"], answer: 0, why: "Pas d’intermédiaire, pas de budget publicitaire de grande marque, pas de marge de revendeur." },
  { q: "Laquelle de ces raisons explique le prix bas ?", options: ["Pas de réseau de revendeurs ni de concession à rémunérer : c’est de la vente directe", "Les voitures sont d’occasion", "Il n’y a pas de garantie", "Les voitures n’ont pas de batterie"], answer: 0, why: "Avec la vente directe, il n’y a pas d’intermédiaire à payer. On ne donne jamais de chiffre de marge." },
  { q: "Le client trouve la livraison chère. Que répondez-vous ?", options: ["C’est un vrai transport en camion depuis Toulouse, avec le carburant et le chauffeur ; et le total livré reste bien plus bas qu’ailleurs", "Je lui offre la livraison", "Il peut venir la chercher", "Je lui dis que c’est le prix, point"], answer: 0, why: "On explique ce que paie la livraison, puis on rappelle le coût total." },
  { q: "Combien de temps sans contrôle technique ?", options: ["5 ans", "6 mois", "1 an", "Il faut un contrôle chaque année"], answer: 0, why: "Pas de contrôle technique pendant 5 ans : un vrai coût d’utilisation en moins." },
  { q: "Quelle économie sur 3 ans par rapport à une vieille sans permis qui a déjà beaucoup roulé ?", options: ["Environ 2 000 €", "Environ 50 €", "Environ 20 000 €", "Aucune"], answer: 0, why: "La voiture est quasiment remboursée par les économies." },
  { q: "Un client veut payer en mensualités. Que faites-vous ?", options: ["Je propose un crédit : simulation sur la page Financement et dossier en ligne, sans promettre l’acceptation", "Je lui donne de mémoire une mensualité de 59 €", "Je lui promets que son crédit sera accepté", "Je lui dis que c’est impossible"], answer: 0, why: "La mensualité exacte s’affiche dans la simulation ; c’est l’organisme prêteur qui décide." },
  { q: "Quelle mention faut-il toujours rappeler quand on parle de crédit ?", options: ["« Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »", "« Le crédit est gratuit. »", "« Le crédit est garanti accepté. »", "Aucune"], answer: 0, why: "C’est la mention légale obligatoire." },
  { q: "Quel est le délai de livraison de la Confort ?", options: ["En stock : 1 à 4 semaines selon la région et la période, parfois plus rapide (commande cette semaine, livraison la semaine suivante possible)", "6 à 8 mois", "Toujours le lendemain", "Un an"], answer: 0, why: "Sous réserve de la disponibilité du transporteur et d’un créneau de livraison." },
  { q: "Un client veut une date ferme dès la commande. Vous…", options: ["Ne promettez pas de date avant la confirmation du transporteur ; on l’appelle pour fixer le jour", "Lui promettez lundi prochain", "Lui dites que ce sera dans 6 mois", "Lui donnez une date au hasard"], answer: 0, why: "Jamais de date ferme avant la confirmation du transporteur." },
  { q: "Quelle formule est correcte ?", options: ["« Vous achetez en direct de la marque. »", "« Vous achetez dans notre usine. »", "« Nous sommes le fabricant. »", "« Nous fabriquons tout nous-mêmes. »"], answer: 0, why: "On dit « en direct de la marque », jamais « notre usine »." },
];

export const FONDATEUR_VALEUR_MODULE: Module = {
  key: "fondateur-valeur",
  audience: "both",
  part: "B",
  icon: "💶",
  title: "Le prix, la livraison et les mensualités (parole du fondateur)",
  summary: "Orienter vers la Confort, expliquer l’économie, vendre le transport, le coût d’utilisation, les mensualités et les délais.",
  lessons: VALEUR_LESSONS,
  say: VALEUR_SAY,
  never: VALEUR_NEVER,
  quiz: VALEUR_QUIZ,
};

/** Modules du fondateur, dans l’ordre : ils ouvrent la partie B de l’Academy. */
export const FONDATEUR_MODULES: Module[] = [FONDATEUR_MODULE, FONDATEUR_VALEUR_MODULE];

/** Entrées en tête de l'argumentaire rapide (page « Argumentaire »). */
export const FONDATEUR_ARGUMENTAIRE: ArgItem[] = [...PEUR_ARGUMENTAIRE, ...VALEUR_ARGUMENTAIRE];
