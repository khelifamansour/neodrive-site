/**
 * NeoDrive Academy : « Démarrage express : opérationnel dès aujourd’hui » (parcours commercial particuliers), le tout premier module,
 * déverrouillé en premier. But : un nouveau commercial lit ce module le matin du jour 1 (30 à 40 minutes) et passe ses premiers
 * appels l’après-midi, avec le script ouvert à côté de lui. Les autres modules approfondissent ensuite chaque point (Parcours 10 jours).
 * Aucun fait nouveau : tout vient des modules existants (gamme, fondateur, fondateur-valeur, commun-systeme, commun-marche,
 * atelier-closing, appel, outils) et des consignes du fondateur (dont, le 15/12 : « Vous êtes où ? » avec les annonces Leboncoin, et
 * « Pourquoi vous êtes moins chers ? »).
 * Vocabulaire : « marque toulousaine » ; « vente directe de la marque au particulier, sans intermédiaire, première main » ;
 * jamais importation, entrepôt, « fabriquée en France », lieu d’usine, ni NeoDrive présentée comme fabricant ; jamais « occasion » ;
 * virement instantané à la livraison, aucun acompte, ni chèque, ni espèces, ni carte ; le client fait lui-même sa demande
 * de financement (Macif, page Financement), jamais d’accord promis ; Confort en stock livrée en 1 à 4 semaines ; « dès 3 990 € ».
 * Concurrence : seul le prix de la Citroën Ami est cité, celui de notre page comparative (prix publics relevés en janvier 2027).
 */
import type { Lesson, Module, Question } from "./academy";

const LESSONS: Lesson[] = [
  {
    title: "Comment utiliser ce module",
    text: [
      "Ce module vous rend opérationnel aujourd’hui. Lisez-le (ou écoutez-le) ce matin, en 30 à 40 minutes, passez le QCM, puis faites vos premiers appels cet après-midi.",
      "Gardez la leçon « Le discours qui fait 70 % de vos appels » ouverte pendant vos appels : vous pouvez la lire mot pour mot. Les phrases entre guillemets sont à dire telles quelles.",
      "Vous ne savez pas répondre à une question ? Ne devinez jamais. Dites : « Je préfère vous donner une information exacte : je vérifie et je vous rappelle. » Puis demandez à Mansour.",
      "Les 10 choses à ne jamais dire sont dans l’encadré rouge, en bas du module : relisez-les avant votre premier appel.",
      "Avant vos appels, écrivez avec vos propres mots votre accroche et votre réponse à « Vous êtes où ? » dans « ✍️ Mon script » (sur la page d’accueil de l’Academy). Vous les gardez, vous les améliorez après vos appels, et l’IA peut les corriger.",
      "Les jours suivants, le Parcours 10 jours approfondit chaque point de ce module, un thème par jour, le matin avant les appels.",
    ],
  },
  {
    title: "L’entreprise en 5 phrases",
    list: [
      "1. NeoDrive est une marque toulousaine de voitures sans permis électriques, neuves.",
      "2. C’est de la vente directe de la marque au particulier, sans intermédiaire, sans concession : le client est le premier propriétaire de sa voiture (première main).",
      "3. C’est ce qui permet un prix dès 3 990 € : par rapport au circuit classique, le client économise 3 000 à 4 000 €, voire plus (par rapport à une voiture sans permis neuve de marque traditionnelle).",
      "4. Nous livrons partout en France métropolitaine, jusqu’à la porte du client, sur plateau, et la voiture lui est expliquée à la remise.",
      "5. Le client ne paie rien avant : il paie par virement instantané le jour de la livraison, après avoir vu et essayé la voiture. Aucun acompte. La voiture est garantie 2 ans.",
    ],
  },
  {
    title: "Le produit en une minute",
    text: [
      "Notre voiture s’appelle la NeoDrive SWITCH : une voiture sans permis électrique (catégorie L6e), 45 km/h, 2 places, un grand coffre, un moteur électrique de 3 kW, une structure et une carrosserie en acier. On peut la conduire dès 14 ans avec le permis AM (l’ancien BSR).",
    ],
    list: [
      "Confort, 5 990 € : EN STOCK, livrée en 1 à 4 semaines selon la région et la période. C’est celle qu’on conseille : « La plupart de nos clients choisissent la Confort, c’est la voiture la plus équilibrée. »",
      "Essentielle, 3 990 € (le « dès 3 990 € » des annonces) : la plus simple, avec une batterie plus petite, fabriquée sur commande, 6 à 8 mois environ.",
      "Confort Plus, 6 990 € : la plus complète, fabriquée sur commande, délai confirmé par un conseiller.",
      "La Confort a de série : chauffage, caméra et radar de recul, assistance en côte, radio Bluetooth et USB, toit ouvrant avec ventilateurs, alarme. L’Essentielle ne les a pas.",
      "Autonomie : « jusqu’à 70 km » pour la Confort, « jusqu’à 80 km » pour la Confort Plus. Essentielle : « jusqu’à 15 km, pour les tout petits trajets ».",
      "Recharge : sur une prise électrique classique de la maison, en environ 6 heures. Pas besoin de borne.",
      "Usage : pas de contrôle technique pendant 5 ans, pas d’entretien comme sur un diesel.",
      "Le total à connaître par cœur pour la Confort, livrée et carte grise comprise : 6 490 €, partout en France métropolitaine. C’est 5 990 € + 350 € de livraison et préparation + 150 € de carte grise. Un seul total, quel que soit le département (Corse et outre-mer : sur devis). Une commande passée avant le 24 décembre 2026 garde son ancien prix.",
    ],
  },
  {
    title: "Le discours qui fait 70 % de vos appels (1/4) : l’ouverture et la découverte",
    text: [
      "Ouverture : « Bonjour Madame [nom], je suis [votre prénom], conseiller chez NeoDrive. Vous nous avez contactés au sujet d’une voiture sans permis électrique. Vous avez deux minutes ? »",
      "Puis : « Parfait. Je vous pose trois petites questions pour bien vous conseiller, et je vous donne le prix exact, livrée chez vous. »",
      "La découverte en 3 questions (une seule à la fois, puis vous vous taisez et vous notez) :",
    ],
    list: [
      "1. « Pour qui serait la voiture, et pour quels trajets ? »",
      "2. « Vous habitez dans quel département ? Et vous feriez à peu près combien de kilomètres par jour ? »",
      "3. « Pour l’achat, vous pensez payer comptant, ou plutôt avec un financement ? »",
      "Reformulez : « Si je comprends bien, c’est pour [qui], pour [trajets], environ [x] km par jour, dans le [département]. C’est bien ça ? »",
    ],
  },
  {
    title: "Le discours qui fait 70 % de vos appels (2/4) : les 3 avantages de NeoDrive",
    text: [
      "« Je vous conseille la Confort. La plupart de nos clients la choisissent, c’est la voiture la plus équilibrée. » Puis les 3 avantages, dans cet ordre :",
    ],
    list: [
      "1. Aucun risque : « Vous ne payez rien avant : aucun acompte. On vous la livre chez vous, vous la voyez, vous l’essayez, et vous payez à ce moment-là, par virement instantané. Vous ne payez qu’à la livraison, quand vous avez le sourire. »",
      "2. Le prix : « C’est de la vente directe de la marque au particulier, sans intermédiaire, sans concession. La Confort est à 5 990 €. Pour vous, dans le [département], ça fait 6 490 € tout compris : la voiture, la livraison jusqu’à votre porte, la préparation et la carte grise. Il n’y a rien d’autre à payer pour l’avoir chez vous. »",
      "3. Une voiture neuve, solide, bien équipée et disponible : « Elle est neuve, garantie 2 ans, en acier, avec le chauffage, la caméra et le radar de recul, la radio Bluetooth et l’alarme. Elle a jusqu’à 70 km d’autonomie et se recharge sur une prise normale de la maison, en environ 6 heures. Elle est en stock : livrée en 1 à 4 semaines. »",
      "Reliez toujours un avantage à ce que le client a dit : « Pour aller au lycée à 9 km, l’autonomie est largement suffisante. »",
    ],
  },
  {
    title: "Le discours qui fait 70 % de vos appels (3/4) : les 3 objections les plus fréquentes",
    list: [
      "« C’est cher. » → « Je comprends, c’est une vraie somme. Vous la comparez à quoi ? » (écoutez) « Pour 6 490 €, vous avez une voiture neuve, livrée jusqu’à votre porte, avec la carte grise faite pour vous, garantie 2 ans, sans frais cachés. Et c’est nettement moins cher qu’une voiture neuve en concession, parce qu’il n’y a pas d’intermédiaire. Si on met le prix de côté une seconde : est-ce que la Confort est la voiture qu’il vous faut ? »",
      "Si c’est la somme d’un coup qui bloque : « NeoDrive ne fait pas le crédit elle-même : vous faites votre demande à la Macif depuis notre page Financement, et je vous fournis le bon de commande signé. C’est la Macif qui décide, je ne peux pas vous promettre l’accord. Un crédit vous engage et doit être remboursé : vérifiez vos capacités de remboursement avant de vous engager. »",
      "« Je vais réfléchir. » → « Bien sûr, c’est une décision importante. Pour que je vous aide au mieux : qu’est-ce qui vous fait hésiter aujourd’hui ? Le prix, le paiement, le délai, ou la confiance ? » Traitez ce point. Si le client veut vraiment du temps : « Je vous rappelle jeudi à 18 h, ou vous préférez vendredi matin ? » Jamais « rappelez-moi quand vous voulez ».",
      "« J’ai peur d’acheter à distance. » / « C’est une arnaque ? » → « Je comprends tout à fait, beaucoup de nos clients se posaient la même question. Vous ne prenez aucun risque : aucun acompte, vous ne payez qu’à la livraison, après l’avoir vue et essayée chez vous. Elle est garantie 2 ans, et vous avez 14 jours de rétractation, comme pour tout achat à distance. Je vous envoie le lien des vidéos du site, pour la voir en détail ? »",
      "« Vous êtes à Toulouse ? » → « Oui, nous sommes une marque toulousaine. Notre annonce est chez vous parce que nous livrons jusqu’à votre porte, partout en France : la voiture part de chez nous, de notre centre logistique, et c’est ce trajet que couvre la livraison. » (Et si la livraison semble chère : module « La livraison pour tous ».)",
    ],
  },
  {
    title: "Les 2 questions du premier jour (1/3) : « Vous êtes où ? La voiture est à [ville] sur Leboncoin ? »",
    text: [
      "Nous publions une centaine d’annonces Leboncoin, dans des villes différentes. Beaucoup de clients pensent que la voiture se trouve dans la ville de l’annonce, ou se demandent pourquoi il y a autant d’annonces. C’est normal : on ne se vexe pas, on explique calmement. Et c’est même un argument : nous venons jusqu’à eux.",
      "Ce que le client dit : « Vous êtes où ? », « La voiture est à Rodez, c’est ça ? », « Je peux passer la voir ? », « Pourquoi il y a la même annonce dans plein de villes ? »",
    ],
    list: [
      "Votre réponse, à dire telle quelle : « Très bonne question. Nous sommes NeoDrive, une marque toulousaine, et nous livrons partout en France, directement chez vous. Si l’annonce indique votre ville, c’est justement parce que nous livrons chez vous : vous n’avez pas à vous déplacer. »",
      "Puis : « La voiture arrive sur une remorque, jusqu’à votre porte. Vous la voyez, vous l’essayez, et vous ne payez qu’à ce moment-là, par virement instantané. En plus de la voiture, vous payez seulement la livraison et la préparation, et la carte grise : le total est le même partout en France métropolitaine. »",
      "« Pourquoi autant d’annonces ? » : « Parce que nous livrons dans toute la France : nous mettons une annonce dans chaque ville, pour que les gens nous trouvent près de chez eux. Le prix est le même partout en France métropolitaine, livraison comprise. »",
      "Relancez tout de suite : « Vous êtes dans quel département ? La Confort, c’est 6 490 € livrée chez vous, carte grise comprise. »",
      "Le client veut la voir avant : « Les vidéos du site la montrent en détail, et le jour de la livraison, vous l’essayez avant de payer. » On ne promet jamais un endroit où la voir.",
    ],
  },
  {
    title: "Les 2 questions du premier jour (2/3) : « Pourquoi vous êtes moins chers ? »",
    text: [
      "Un prix bas peut inquiéter : le client se demande où est le piège. On répond avec calme et assurance : notre prix est bas parce que notre façon de vendre est simple, pas parce que la voiture vaut moins. Jamais « pas cher », jamais « bas de gamme » : on parle du juste prix.",
    ],
    list: [
      "« C’est une très bonne question. Chez nous, il n’y a pas d’intermédiaire : pas de concession, pas de garage entre la marque et vous. C’est de la vente directe de la marque au particulier : vous êtes le premier propriétaire. »",
      "« Tout est optimisé, et nous travaillons sur le volume plutôt que sur la marge : nous préférons vendre beaucoup de voitures, au juste prix. »",
      "« Et nous n’avons ni concession ni showroom : pas de loyer de magasin, pas de secrétaires, pas de vendeurs en salle d’exposition. Chez un concessionnaire, tout cela se retrouve dans le prix de la voiture. » (Détails et comparaisons sourcées : module « Le marché de la voiture sans permis ».)",
      "« C’est pour ça qu’elle est neuve dès 3 990 €, et la Confort à 5 990 €, garantie 2 ans. Vous payez la voiture, pas la concession. »",
      "Puis une question : « Si le prix est juste et que vous ne payez qu’à la livraison, après l’avoir essayée, qu’est-ce qui vous ferait encore hésiter ? »",
      "Le ton : posé, sûr de vous, souriant. Vous n’avez rien à justifier : vous expliquez une façon de vendre intelligente.",
    ],
  },
  {
    title: "Les 2 questions du premier jour (3/3) : deux exemples de dialogue",
    text: ["Dialogue 1 : un client qui a vu l’annonce dans sa ville (prénoms et villes fictifs)."],
    list: [
      "Client : « Bonjour, j’ai vu votre annonce à Rodez. Je peux passer voir la voiture ? »",
      "Vous : « Bonjour Monsieur, merci de votre appel. Nous sommes NeoDrive, une marque toulousaine, et nous livrons partout en France. Si l’annonce est à Rodez, c’est parce que nous livrons chez vous : vous n’avez pas à vous déplacer. »",
      "Client : « Ah, donc la voiture n’est pas à Rodez ? »",
      "Vous : « Non, elle arrive chez vous sur une remorque, jusqu’à votre porte. Vous la voyez, vous l’essayez, et vous payez seulement à ce moment-là, par virement instantané. Aucun acompte. »",
      "Client : « Et pourquoi il y a la même annonce dans plein de villes ? »",
      "Vous : « Parce que nous livrons dans toute la France : une annonce par ville, pour que chacun nous trouve près de chez lui. Le prix est le même partout en France métropolitaine, livraison comprise. Vous êtes bien dans l’Aveyron ? »",
      "Client : « Oui, le 12. »",
      "Vous : « Parfait. Pour qui serait la voiture, et pour quels trajets ? » (Et vous enchaînez sur la découverte.)",
      "Dialogue 2 : une cliente qui trouve le prix trop beau.",
      "Cliente : « 5 990 € pour une voiture neuve ? Les autres sont bien plus chères. Où est le piège ? »",
      "Vous : « Il n’y a pas de piège, Madame, et vous avez raison de poser la question. Chez nous, il n’y a pas d’intermédiaire : pas de concession, pas de garage entre la marque et vous. C’est de la vente directe de la marque au particulier. »",
      "Cliente : « Elle est de moins bonne qualité, alors ? »",
      "Vous : « Non : elle est neuve, garantie 2 ans, avec une structure et une carrosserie en acier. Simplement, tout est optimisé, et nous travaillons sur le volume plutôt que sur la marge. Vous payez la voiture, pas la concession. »",
      "Cliente : « Et je paie quand ? »",
      "Vous : « Le jour de la livraison, par virement instantané, après l’avoir vue et essayée chez vous. Aucun acompte. Elle est en stock, livrée en 1 à 4 semaines. Vous êtes dans quel département ? Le total est de 6 490 €, livrée chez vous, carte grise comprise. »",
    ],
  },
  {
    title: "Le discours qui fait 70 % de vos appels (4/4) : la conclusion",
    list: [
      "1. La question test : « À ce stade, qu’est-ce que vous en pensez ? »",
      "2. Le récapitulatif : « Je récapitule : la Confort pour [qui], pour [trajets]. Jusqu’à 70 km d’autonomie, rechargée la nuit sur une prise normale. En stock, livrée en 1 à 4 semaines. 6 490 € tout compris, livrée chez vous, carte grise comprise, et vous ne payez qu’à la livraison, par virement instantané, après l’avoir essayée. »",
      "3. La demande : « On vous réserve la Confort ? » Puis silence : vous comptez jusqu’à 5 dans votre tête. Le premier qui parle, c’est le client.",
      "4. Après le oui : « Très bon choix. La réservation est gratuite, sans aucun paiement. Je vous envoie le lien et vous la signez vous-même. Nous vous appelons pour fixer le jour de livraison dès que le transporteur confirme. » Et vous n’argumentez plus.",
      "5. Pas encore de oui : un rappel daté, jamais dans le vague. « Je vous rappelle jeudi à 18 h, ça vous va ? »",
      "6. Juste après l’appel : le compte-rendu sur la fiche (résultat, note courte, date de rappel).",
    ],
  },
  {
    title: "La concurrence en une fiche",
    text: [
      "On ne critique jamais une autre marque ni ses clients, et on ne fait pas de liste de concurrents. On en parle seulement si le client en parle, avec des faits, et on revient vite à notre total livré.",
    ],
    list: [
      "Citroën Ami (la plus citée) : neuve, à partir de 8 490 € hors options (janvier 2027) (prix publics de notre page comparative « Citroën Ami ou NeoDrive »). Panneaux en plastique ; équipement volontairement minimaliste. La Confort : 5 990 €, structure et carrosserie en acier, chauffage, caméra et radar de recul, radio Bluetooth, toit ouvrant et alarme de série.",
      "On reste honnête : l’Ami annonce 75 km d’autonomie, nous disons « jusqu’à 70 km ». Pour les trajets du quotidien, les deux conviennent.",
      "Les grandes marques (concessions) : on ne donne pas leurs prix. On dit : « Leur prix comprend la concession, le réseau et la publicité. Nous vendons en direct, sans intermédiaire : la Confort, livrée et carte grise comprise, revient à 6 490 €. »",
      "Le client donne un autre prix : on ne le contredit pas. « C’est possible, les prix changent selon les versions. Ce que je peux vous dire, c’est notre total à nous, livrée chez vous. »",
      "Une voiture sans permis qui a déjà roulé : on ne dit jamais « occasion ». « Chez nous, vous êtes le premier propriétaire : neuve, garantie 2 ans, et vous l’essayez avant de payer. »",
    ],
  },
  {
    title: "Vos appels cet après-midi",
    list: [
      "Dans l’espace équipe, copiez le numéro du client, appelez-le depuis QuickTalk, puis faites le compte-rendu sur sa fiche juste après l’appel. Jamais avec votre téléphone personnel.",
      "Votre plage : du mardi au samedi, 10 h – 13 h et 14 h – 19 h (heure de France), pause d’une heure de 13 h à 14 h. Pas d’appel entre 13 h et 14 h ; le samedi, uniquement les clients qui ont demandé à être appelés.",
      "Ordre des priorités : les appels manqués, puis les réservations à confirmer, les prospects chauds, les prospects récents, et enfin le reste du fichier.",
      "Avant d’appeler : relisez la fiche (pour qui, la ville, les questions déjà posées) et ayez le total en tête (6 490 € pour la Confort).",
      "Une question difficile, un client à crédit, une réservation à confirmer : notez tout sur la fiche et demandez à Mansour. Aucune livraison n’est programmée sans la confirmation ferme (vous l’apprendrez au jour 10).",
    ],
  },
];

const SAY: string[] = [
  "« Bonjour Madame [nom], je suis [votre prénom], conseiller chez NeoDrive. Vous nous avez contactés au sujet d’une voiture sans permis électrique. Vous avez deux minutes ? »",
  "« Pour qui serait la voiture, et pour quels trajets ? »",
  "« Vous habitez dans quel département ? Et vous feriez à peu près combien de kilomètres par jour ? »",
  "« Pour l’achat, vous pensez payer comptant, ou plutôt avec un financement ? »",
  "« C’est de la vente directe de la marque au particulier, sans intermédiaire : vous êtes le premier propriétaire. »",
  "« Vous ne payez qu’à la livraison, quand vous avez le sourire. Aucun acompte. »",
  "« Qu’est-ce qui vous fait hésiter aujourd’hui ? Le prix, le paiement, le délai, ou la confiance ? »",
  "« Si l’annonce indique votre ville, c’est parce que nous livrons chez vous, partout en France : la voiture arrive sur une remorque jusqu’à votre porte. »",
  "« Il n’y a pas d’intermédiaire, pas de concession entre la marque et vous : nous travaillons sur le volume plutôt que sur la marge. »",
  "« On vous réserve la Confort ? »",
];

/** Les 10 choses à ne jamais dire (affichées dans l’encadré « À ne jamais dire » du module). */
const NEVER: string[] = [
  "Demander un acompte ou un paiement avant la livraison, ou proposer les espèces, le chèque ou la carte bancaire : c’est uniquement le virement instantané, à la livraison.",
  "« Fabriquée en France », un pays, un lieu de fabrication, ou le mot « importation » : on dit « marque toulousaine », et c’est tout.",
  "« Notre usine », « nous fabriquons » ou « nous sommes le fabricant » : on dit « vente directe de la marque au particulier, sans intermédiaire, première main ».",
  "Le mot « occasion » pour nos voitures : elles sont neuves, garanties 2 ans, et le client est le premier propriétaire.",
  "« Entrepôt », un port ou un conteneur : on dit « votre voiture est en préparation, nous vous appelons pour fixer le jour de livraison ».",
  "« Votre crédit sera accepté », un taux ou une mensualité : le client fait lui-même sa demande à la Macif, c’est elle qui décide.",
  "Une date de livraison ferme avant la confirmation du transporteur.",
  "Un chiffre inventé (batterie, poids, pente, statistique, prix d’un concurrent) : « Je vérifie et je vous rappelle. »",
  "Une remise, un « geste » ou une fausse urgence (« l’offre se termine ce soir ») : le prix est déjà au plus juste.",
  "Du mal d’une autre marque ou de ses clients.",
];

const QUIZ: Question[] = [
  { q: "Comment présentez-vous NeoDrive à un client ?", options: ["Une marque toulousaine, en vente directe de la marque au particulier, sans intermédiaire, première main", "Le fabricant français des voitures sans permis", "Un importateur de voitures sans permis", "Un réseau de concessions"], answer: 0, why: "Jamais « fabriquée en France », jamais « importation », jamais NeoDrive présentée comme fabricant." },
  { q: "Quel est le prix de la Confort, et quand est-elle livrée ?", options: ["5 990 €, en stock, livrée en 1 à 4 semaines selon la région et la période", "3 990 €, livrée en 48 heures", "6 990 €, fabriquée sur commande", "5 990 €, livrée en 6 à 8 mois"], answer: 0, why: "Le « dès 3 990 € » est l’Essentielle, fabriquée sur commande ; la Confort est en stock." },
  { q: "Que dites-vous de l’autonomie et de la recharge de la Confort ?", options: ["Jusqu’à 70 km, recharge sur une prise classique de la maison en environ 6 heures", "50 km, recharge sur borne rapide uniquement", "150 km, recharge en 30 minutes", "Illimitée"], answer: 0, why: "On dit toujours « jusqu’à 70 km » ; pas besoin de borne." },
  { q: "Un client du 31 veut la Confort. Quel est le total tout compris, livrée et carte grise comprise ?", options: ["6 490 €", "5 990 €", "5 789 €", "3 990 €"], answer: 0, why: "5 990 € + 350 € de livraison et préparation + 150 € de carte grise = 6 490 €, comme partout en France métropolitaine." },
  { q: "Comment et quand le client paie-t-il ?", options: ["Par virement instantané, le jour de la livraison, après avoir vu et essayé la voiture ; aucun acompte", "Un acompte à la réservation, le reste à la livraison", "En espèces au livreur", "Par chèque ou carte bancaire à la commande"], answer: 0, why: "Ni espèces, ni chèque, ni carte, aucun acompte." },
  { q: "Quelles sont les 3 questions de découverte du script ?", options: ["Pour qui et pour quels trajets ; le département et les kilomètres par jour ; comptant ou financement", "Votre âge ; votre profession ; votre banque", "Votre couleur préférée ; votre marque de voiture ; votre assureur", "Aucune : on présente tout de suite la voiture"], answer: 0, why: "Une question à la fois, puis on écoute et on reformule." },
  { q: "Le client dit : « Je vais réfléchir. » Que faites-vous ?", options: ["Je demande ce qui le fait hésiter (prix, paiement, délai, confiance), je traite ce point, sinon je fixe un rappel daté", "Je lui dis de rappeler quand il veut", "Je lui propose une remise pour décider tout de suite", "Je lui dis que l’offre se termine ce soir"], answer: 0, why: "« Je vais réfléchir » cache presque toujours un doute précis. Pas de fausse urgence." },
  { q: "Le client a peur d’acheter à distance. Quelle réponse ?", options: ["Aucun acompte, paiement à la livraison après l’avoir vue et essayée, garantie 2 ans, 14 jours de rétractation, et les vidéos du site", "« Nous avons un magasin près de chez vous »", "« Faites-nous confiance, c’est tout »", "« Un petit acompte vous rassurera »"], answer: 0, why: "On rassure avec des faits : le client ne prend aucun risque avant d’avoir la voiture devant lui." },
  { q: "Le client demande : « Mon crédit sera accepté ? »", options: ["« Je ne peux pas vous le promettre : vous faites votre demande à la Macif depuis notre page Financement, c’est elle qui décide. »", "« Oui, à coup sûr. »", "« Je fais la demande à votre place. »", "« Ça vous fera 59 € par mois. »"], answer: 0, why: "Le client fait lui-même sa demande ; jamais d’accord promis, jamais de taux ni de mensualité." },
  { q: "Le client compare avec une Citroën Ami. Que faites-vous ?", options: ["Je compare avec des faits, sans dénigrer : acier contre plastique, équipement de série, Confort à 5 990 €, puis je reviens au total livré", "Je dis que l’Ami est dangereuse", "J’invente le prix d’autres marques", "Je refuse d’en parler"], answer: 0, why: "Les faits de notre page comparative, et on reste honnête (l’Ami annonce 75 km d’autonomie)." },
  { q: "Un client a vu notre annonce Leboncoin à Rodez et demande s’il peut passer voir la voiture. Que répondez-vous ?", options: ["Marque toulousaine qui livre partout en France : l’annonce est dans sa ville parce que nous livrons chez lui, sur une remorque jusqu’à sa porte ; le prix est le même partout en France métropolitaine", "« Oui, elle est dans notre entrepôt de Rodez »", "« Il faut venir la chercher à Toulouse »", "« C’est une erreur de l’annonce »"], answer: 0, why: "Nous publions une annonce par ville parce que nous livrons à domicile. Jamais « entrepôt », jamais de lieu où voir la voiture.", variants: [
    { q: "« Pourquoi il y a la même annonce dans plein de villes ? » Quelle réponse ?", options: ["« Parce que nous livrons dans toute la France : une annonce par ville, pour que chacun nous trouve près de chez lui. Même prix partout en France métropolitaine, livraison comprise. »", "« Nous avons un magasin dans chaque ville »", "« Ce sont des revendeurs différents »", "« Je ne sais pas »"], answer: 0, why: "Marque nationale, livraison à domicile partout en France." },
  ] },
  { q: "« Pourquoi vous êtes moins chers ? » Quelle réponse donnez-vous, et sur quel ton ?", options: ["Calme et sûr : pas d’intermédiaire, pas de concession ni de garage entre la marque et lui, vente directe de la marque au particulier, tout est optimisé, on travaille sur le volume plutôt que sur la marge", "« Parce que c’est du bas de gamme »", "« Parce que c’est importé en direct »", "« Parce que ce sont des voitures d’occasion »"], answer: 0, why: "Jamais « bas de gamme », jamais d’importation ni d’occasion : une façon de vendre simple, au juste prix.", variants: [
    { q: "Une cliente demande « où est le piège » avec un prix aussi bas. Quelle phrase dites-vous ?", options: ["« Il n’y a pas de piège : vous payez la voiture, pas la concession. Elle est neuve, garantie 2 ans, et vous ne payez qu’à la livraison. »", "« C’est une promotion qui se termine ce soir »", "« C’est pas cher parce que c’est simple »", "« Nous sommes le fabricant »"], answer: 0, why: "On rassure avec des faits, sans fausse urgence et sans se présenter comme fabricant." },
  ] },
];

export const DEMARRAGE_MODULE: Module = {
  key: "demarrage",
  audience: "both",
  part: "B",
  icon: "🚀",
  title: "Démarrage express : opérationnel dès aujourd’hui",
  summary: "30 à 40 minutes pour appeler dès cet après-midi : l’entreprise en 5 phrases, le produit, le discours qui fait 70 % de vos appels (ouverture, découverte, 3 avantages, 3 objections, conclusion), les 2 questions du premier jour (« Vous êtes où ? » avec l’annonce Leboncoin, « Pourquoi vous êtes moins chers ? »), la concurrence, les 10 choses à ne jamais dire.",
  lessons: LESSONS,
  say: SAY,
  never: NEVER,
  quiz: QUIZ,
};
