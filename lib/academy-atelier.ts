/**
 * NeoDrive Academy : « Atelier closing : la voiture sans permis » (parcours commercial particuliers), juste après « Techniques de closing ».
 * Des phrases à dire mot pour mot, adaptées à nos clients : seniors, parents d’ado de 14 à 16 ans, personnes sans permis
 * ou qui l’ont perdu, personnes qui en ont besoin pour aller travailler.
 * Règles du fondateur : « marque toulousaine », vente directe de la marque au particulier, sans intermédiaire, première main ;
 * « dès 3 990 € », Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 € partout en France métropolitaine ; virement instantané à la livraison,
 * aucun acompte, ni chèque, ni espèces, ni carte ; Confort livrée en 1 à 4 semaines ; recharge environ 6 heures ;
 * aucun chiffre technique inventé (« je vérifie et je vous rappelle ») ; aucune fausse urgence.
 * Chaque question du QCM a des variantes (même notion, autre formulation) : la révision quotidienne en tire une différente.
 * Aucune donnée client : les prénoms des dialogues sont fictifs.
 */
import type { Lesson, Module, Question } from "./academy";

const LESSONS: Lesson[] = [
  {
    title: "Pourquoi cet atelier",
    text: [
      "Le module « Techniques de closing » vous a donné les outils. Cet atelier les applique à NOTRE vente : une voiture sans permis électrique, neuve, vendue en vente directe de la marque au particulier, sans intermédiaire, première main.",
      "Nos clients ne sont pas des acheteurs pressés de concession. Ce sont des seniors qui veulent rester libres, des parents qui veulent que leur ado de 14 à 16 ans aille au lycée en sécurité, des personnes sans permis ou qui l’ont perdu, et des travailleurs qui en ont besoin pour aller au travail. Pour eux, une voiture à 6 490 € tout compris est une grosse décision.",
      "Votre travail : les aider à décider, avec des faits vrais et des phrases simples. Les phrases entre guillemets sont à dire telles quelles. Pas de pression, pas de fausse urgence : un client poussé à dire oui est un client qui annule le jour de la livraison.",
    ],
  },
  {
    title: "Avant tout : parler du total, tôt et calmement",
    text: [
      "Nos annonces disent « dès 3 990 € » : c’est l’Essentielle, fabriquée sur commande, avec une batterie plus petite (jusqu’à 15 km, pour les tout petits trajets). En pratique, on vend la Confort (jusqu’à 70 km).",
      "Depuis le 24 décembre 2026 : Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 € partout en France métropolitaine. Un seul total, quel que soit le département.",
      "Les commandes passées avant le 24 décembre 2026 gardent leur ancien prix (4 990 € + livraison selon la zone + carte grise). Si le client découvre le total à la fin, il se sent piégé. Si vous le donnez tôt, il vous fait confiance.",
    ],
    list: [
      "« La voiture que je vous conseille, c’est la Confort, à 5 990 €. Livrée chez vous, carte grise comprise, le total est de 6 490 €, partout en France métropolitaine. »",
      "« Pour vous, dans le 81, ça fait 6 490 € tout compris : la voiture, la livraison jusqu’à votre porte, la préparation et la carte grise. Il n’y a rien d’autre à payer pour l’avoir chez vous. »",
      "Le total à connaître par cœur : 6 490 € pour la Confort (7 490 € pour la Confort Plus), partout en France métropolitaine. Corse et outre-mer : sur devis. Les zones de livraison (450, 690, 790 ou 890 €) ne valent plus que pour l’Essentielle. L’assurance reste à part, chez l’assureur de son choix.",
    ],
  },
  {
    title: "« C’est cher »",
    text: [
      "Ce que le client veut souvent dire : « je ne vois pas encore ce que j’ai pour ce prix », ou « je n’ai pas cette somme d’un coup ». On ne se défend pas, on ne baisse pas le prix : on demande, puis on ramène au total livré et au coût dans le temps.",
    ],
    list: [
      "1. Accueillir : « Je comprends, c’est une vraie somme. Vous la comparez à quoi ? »",
      "2. Ramener au total livré : « Pour 6 490 €, vous avez une voiture neuve, livrée jusqu’à votre porte, avec la carte grise faite pour vous, garantie 2 ans. Il n’y a pas de frais cachés. »",
      "3. Ramener au mois, à titre d’ordre de grandeur : « Si vous la gardez 5 ans, ça fait à peu près 100 € par mois, pour aller où vous voulez, quand vous voulez, sans dépendre de personne. » Attention : c’est le prix divisé par 60 mois, pas une mensualité de crédit. Pour un crédit, on ne donne jamais de mensualité ni de taux.",
      "4. Ramener à l’usage : elle se recharge sur une prise normale de la maison, en environ 6 heures, pour moins d’1 € ; pas de contrôle technique pendant 5 ans ; pas de vidange.",
      "5. Si le problème est la somme d’un coup : « Est-ce que vous pensez payer comptant, ou plutôt avec un financement ? » (voir la leçon sur le client à crédit).",
      "6. Question de closing : « Si on met le prix de côté une seconde : est-ce que la Confort est la voiture qu’il vous faut ? » Si oui : « Alors on la réserve ? La réservation est gratuite, vous ne payez qu’à la livraison. »",
    ],
  },
  {
    title: "« J’ai vu moins cher » et « Une Citroën Ami, une Aixam, une Ligier… »",
    text: [
      "On ne critique jamais une autre marque et on ne fait pas de liste de concurrents. Mais quand le client cite lui-même un modèle, il faut connaître les ordres de grandeur pour ramener la comparaison sur des bases justes : du neuf contre du neuf, livré et carte grise comprise.",
    ],
    list: [
      "Repères (ordres de grandeur, uniquement si le client en parle) : la Citroën Ami neuve démarre autour de 8 000 € ; les voitures sans permis neuves des grandes marques comme Aixam ou Ligier sont en général entre 13 000 et 17 000 € selon la version. La NeoDrive Confort neuve : 5 990 €, soit 6 490 € livrée chez le client, carte grise comprise.",
      "Si le client donne un autre prix, on ne le contredit pas : « C’est possible, les prix changent selon les versions. Ce que je peux vous dire, c’est notre total à nous, livrée chez vous. »",
      "« J’ai vu moins cher » : « Vous avez bien fait de comparer. Est-ce que c’était neuf, livré chez vous, avec la carte grise et une garantie de 2 ans ? Parce que chez nous, le total de 6 490 € comprend tout ça. »",
      "« Pourquoi vous êtes si peu chers ? » : « Parce que c’est de la vente directe de la marque au particulier, sans intermédiaire, sans concession. Vous êtes le premier propriétaire. »",
      "Ami : on peut reprendre les faits de notre page comparative (voir le module du fondateur) : panneaux en plastique pour l’Ami, structure et carrosserie en acier pour NeoDrive ; chauffage, caméra et radar de recul, radio Bluetooth, toit ouvrant et alarme de série sur la Confort. On reste honnête : pour les trajets du quotidien, les deux conviennent.",
      "Question de closing : « À équipement égal, et livrée chez vous, est-ce que la Confort vous paraît être le bon choix ? »",
    ],
  },
  {
    title: "« Une occasion me coûterait moins cher »",
    text: [
      "Le client compare avec une sans permis qui a déjà roulé. On ne reprend jamais le mot « occasion », on ne dénigre personne et on n’envoie jamais le client vers Leboncoin. On pose des questions qui lui font voir lui-même la différence.",
    ],
    list: [
      "« Je comprends. Pour une voiture qui a déjà roulé, est-ce que vous savez dans quel état est la batterie ? Est-ce qu’elle a encore une garantie ? »",
      "« Chez nous, vous êtes le premier propriétaire : la voiture est neuve, garantie 2 ans, et vous la voyez et l’essayez chez vous avant de payer. »",
      "« Une voiture électrique qui a déjà beaucoup roulé, la question à se poser, c’est la batterie : si elle est fatiguée, l’autonomie baisse et ça peut coûter cher. Avec une neuve, vous partez de zéro, avec la garantie. »",
      "Ne jamais donner de chiffre sur la durée de vie ou le prix d’une batterie : « je vérifie et je vous rappelle ».",
      "Question de closing : « Pour une différence de prix raisonnable, vous avez du neuf, garanti, livré chez vous. On regarde ensemble le total exact, livrée chez vous ? »",
    ],
  },
  {
    title: "« Je vais réfléchir »",
    text: [
      "« Je vais réfléchir » n’est presque jamais la vraie raison. C’est une façon polie de dire qu’il reste un doute. Votre travail : trouver ce doute, sans insister.",
    ],
    list: [
      "« Bien sûr, c’est normal, c’est une décision importante. Pour que je vous aide au mieux : qu’est-ce qui vous fait hésiter aujourd’hui ? Le prix, le paiement, le délai, ou la confiance ? »",
      "Si le client reste vague : « Sur une échelle de 1 à 10, vous en êtes où ? » Puis : « Qu’est-ce qui manque pour arriver à 10 ? »",
      "Quand vous avez trouvé le frein, vérifiez que c’est le seul : « Si on règle ça, est-ce qu’il reste autre chose ? » Puis traitez-le (prix, crédit, arnaque…).",
      "Si le client veut vraiment du temps : on fixe un rappel daté, jamais un « rappelez-moi quand vous voulez ». « Je vous propose de vous rappeler jeudi à 18 h, ça vous va, ou vous préférez vendredi matin ? » Et on le note tout de suite dans le CRM.",
      "Pas de fausse urgence : on ne dit pas « l’offre se termine ce soir ». Si le client a lui-même une date (rentrée, reprise du travail), on peut la rappeler : c’est un fait vrai.",
    ],
  },
  {
    title: "« Je dois en parler à mon mari / à mes enfants »",
    text: [
      "C’est une objection respectable, surtout chez les seniors et les parents : on ne la contourne pas, on intègre la personne qui décide avec le client.",
    ],
    list: [
      "« Vous avez tout à fait raison d’en parler. D’après vous, qu’est-ce que votre mari va vouloir savoir ? » (Souvent : le prix total, la sécurité, le paiement. Vous préparez ces réponses avec le client.)",
      "« Le plus simple, c’est peut-être qu’on l’appelle ensemble ? Je lui explique en cinq minutes, et il peut me poser toutes ses questions. Il est disponible quand ? »",
      "Pour un senior qui veut l’avis de ses enfants : « Voulez-vous que je rappelle quand votre fils sera là ? Ou je peux l’appeler directement, si vous me donnez son accord. »",
      "Si l’appel à trois n’est pas possible : rappel daté (« Je vous rappelle samedi à 11 h, après que vous en aurez parlé ensemble, d’accord ? ») et récapitulatif écrit court envoyé au client (modèle, total, paiement à la livraison).",
      "Ne jamais dénigrer l’avis du proche, ne jamais dire « vous n’avez pas besoin de lui demander ».",
    ],
  },
  {
    title: "Amener le client à la décision, en 5 temps",
    list: [
      "1. La question test : « À ce stade, qu’est-ce que vous en pensez ? » ou « Est-ce que la Confort correspond à ce que vous cherchiez ? »",
      "2. L’alternative, avec des choix vrais : « Pour la livraison, vous êtes plutôt disponible en semaine ou en fin de semaine ? Je le note. » ; « Pour la couleur, je vérifie ce qui est disponible et je vous le confirme. » On ne promet ni date ferme ni couleur non vérifiée.",
      "3. Le récapitulatif : « Je récapitule : c’est pour aller au travail, 25 km par jour. La Confort a jusqu’à 70 km d’autonomie, elle se recharge la nuit sur une prise normale. Elle est en stock, livrée en 1 à 4 semaines. Le total est de 6 490 €, livrée chez vous, carte grise comprise, et vous ne payez qu’à la livraison, par virement instantané, après l’avoir essayée. »",
      "4. La demande claire : « On vous réserve la Confort ? »",
      "5. Le silence : vous vous taisez. Vous comptez jusqu’à 5 dans votre tête. Le premier qui parle, c’est le client.",
      "Après le oui : « Très bon choix. » Puis vous expliquez la suite (réservation gratuite, appel pour fixer le jour, page « Préparer ma livraison ») et vous n’argumentez plus.",
    ],
  },
  {
    title: "Le client à crédit : la bonne méthode",
    text: [
      "Le paiement en plusieurs fois est la question la plus fréquente de nos clients. NeoDrive ne fait pas de crédit elle-même et n’est pas intermédiaire en crédit. La méthode est toujours la même.",
    ],
    list: [
      "Demander tôt, dès la découverte : « Pour l’achat, vous pensez payer comptant, ou avec un financement ? » Cela évite de construire tout l’appel sur un paiement qui n’existe pas.",
      "Le client fait lui-même sa demande auprès de la Macif, en passant par notre page /financement (il y télécharge aussi son devis NeoDrive). C’est la Macif qui décide et qui lui répond, pas nous.",
      "NeoDrive fournit au client le bon de commande signé (sa réservation) dont il a besoin pour son dossier.",
      "Ne jamais promettre l’accord : « Je ne peux pas vous dire si le crédit sera accepté : c’est la Macif qui décide. Ce que je peux faire, c’est vous préparer le bon de commande. »",
      "Ne jamais donner de taux ni de mensualité. Rappeler : « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. »",
      "Sans accord du crédit, pas de livraison : on ne programme la livraison que quand le client confirme que le prêt est accepté et que le virement instantané sera prêt le jour J. La Macif verse le prêt au client, puis il paie à la livraison, comme tout le monde.",
      "Closing : « On fait comme ça : je vous réserve la Confort gratuitement, je vous envoie le bon de commande signé, et vous faites votre demande à la Macif depuis la page Financement. Je vous rappelle vendredi pour savoir où vous en êtes, d’accord ? »",
    ],
  },
  {
    title: "La peur de l’arnaque et de l’achat à distance",
    text: [
      "Le frein numéro un de nos clients, c’est la confiance : pas de concession près de chez eux, une marque qu’ils découvrent. On ne se vexe pas : on rassure avec des faits, toujours les mêmes.",
    ],
    list: [
      "« Vous avez raison d’être prudent, il y a beaucoup d’arnaques. C’est justement pour ça que chez nous, vous ne payez rien avant : aucun acompte, aucune coordonnée bancaire demandée. »",
      "« Le jour de la livraison, la voiture arrive chez vous, vous la regardez, vous l’essayez, et c’est seulement après que vous payez, par virement instantané. Si vous n’avez pas le sourire, vous ne payez pas. »",
      "« Elle est neuve et garantie 2 ans. »",
      "« Vous pouvez voir les vidéos de vraies livraisons sur notre site et lire les avis de nos clients. »",
      "« NeoDrive est une marque toulousaine : c’est de la vente directe de la marque au particulier, sans intermédiaire. Et vous me parlez à moi, au téléphone, je suis votre interlocuteur jusqu’à la livraison. »",
      "Question de closing : « Si vous la voyez chez vous et que vous ne payez qu’à ce moment-là, qu’est-ce qui vous retiendrait encore ? »",
    ],
  },
  {
    title: "« Vous êtes où ? L’annonce est dans ma ville » et « Pourquoi vous êtes moins chers ? »",
    text: [
      "Deux questions que vous entendrez tous les jours. Nous publions une centaine d’annonces Leboncoin, dans des villes différentes : beaucoup de clients croient que la voiture est dans la ville de l’annonce. Et un prix bas fait parfois peur. Dans les deux cas : calme, assurance, un fait, puis une question de closing.",
    ],
    list: [
      "« Vous êtes où ? » / « La voiture est à [ville] ? » : « Nous sommes NeoDrive, une marque toulousaine, et nous livrons partout en France. Si l’annonce indique votre ville, c’est parce que nous livrons chez vous : la voiture arrive sur une remorque jusqu’à votre porte, et le prix est le même partout en France métropolitaine. »",
      "« Pourquoi autant d’annonces ? » : « Parce que nous livrons dans toute la France : une annonce par ville, pour que chacun nous trouve près de chez lui. Même voiture, même prix partout. »",
      "Closing après la question Leboncoin : « Vous êtes dans quel département ? Je vous donne le total, livrée chez vous, et on regarde ensemble si la Confort vous convient. »",
      "« Pourquoi vous êtes moins chers ? » : « Il n’y a pas d’intermédiaire : pas de concession, pas de garage entre la marque et vous. C’est de la vente directe de la marque au particulier, première main. Tout est optimisé, et nous travaillons sur le volume plutôt que sur la marge. Vous payez la voiture, pas la concession. »",
      "Le ton : rassurant et fier, jamais « pas cher » ni « bas de gamme ». La voiture est neuve, garantie 2 ans, dès 3 990 €.",
      "Closing après la question du prix : « Si le prix est juste et que vous ne payez qu’à la livraison, après l’avoir essayée, qu’est-ce qui vous empêcherait de la réserver aujourd’hui ? »",
      "Écrivez vos propres réponses à ces deux questions dans « ✍️ Mon script », puis faites-les corriger par l’IA.",
    ],
  },
  {
    title: "Dialogue 1 : Mme Lucienne, 76 ans, veuve, vit dans un village",
    list: [
      "Cliente : « Bonjour, j’ai vu votre annonce. Mais vous savez, à mon âge, je ne veux pas me faire avoir. »",
      "Conseiller : « Bonjour Madame, vous avez bien raison d’être prudente. Je vais tout vous expliquer tranquillement. Vous en auriez besoin pour quoi, au quotidien ? »",
      "Cliente : « Pour le marché, la pharmacie, aller voir ma sœur à 12 km. Depuis que mon mari n’est plus là, je dépends des voisins. »",
      "Conseiller : « Je comprends. La Confort, c’est exactement pour ça : simple à conduire, on avance, on freine. Elle a le chauffage pour l’hiver, la caméra de recul pour se garer, et elle se recharge sur une prise normale de la maison, en environ 6 heures, la nuit. Vous êtes dans quel département ? »",
      "Cliente : « Dans le Lot, le 46. »",
      "Conseiller : « Alors pour vous, c’est 6 490 € tout compris : la voiture neuve, la livraison jusqu’à chez vous, la préparation, et la carte grise, on s’en occupe. »",
      "Cliente : « C’est une somme… Et si je paie et que je ne vois jamais la voiture ? »",
      "Conseiller : « Vous ne payez rien avant. La voiture arrive devant chez vous, le livreur vous montre tout, vous l’essayez, et c’est seulement après que vous payez, par virement depuis votre banque. Aucun acompte. »",
      "Cliente : « Ah, ça me rassure. Mais je dois en parler à mon fils. »",
      "Conseiller : « Bien sûr. Vous voulez qu’on l’appelle ensemble ? Ou je le rappelle quand il est chez vous ? »",
      "Cliente : « Il passe dimanche. »",
      "Conseiller : « Très bien. Je vous rappelle dimanche à 15 h, quand il sera là, et je lui explique tout. D’ici là, je vous envoie un petit message avec le modèle et le total, pour que vous puissiez le lui montrer. Ça vous va ? »",
      "Dimanche, avec le fils, récapitulatif puis : « On vous réserve la Confort ? La réservation est gratuite. » Silence.",
    ],
  },
  {
    title: "Dialogue 2 : M. Karim, père d’un ado de 15 ans",
    list: [
      "Client : « C’est pour mon fils, il a 15 ans. Je veux surtout savoir si c’est sûr, et combien ça coûte en tout. »",
      "Conseiller : « Très bien, je vais droit au but. Elle a une structure et une carrosserie en acier, une caméra et un radar de recul, et une alarme. Elle roule à 45 km/h maximum. Votre fils pourra la conduire avec le permis AM, et il faudra l’assurer. Vous êtes dans quel département ? »",
      "Client : « Le 69, près de Lyon. »",
      "Conseiller : « Pour le 69, comme partout en France métropolitaine, la Confort revient à 6 490 € tout compris, livrée chez vous, carte grise comprise. Vous pensez payer comptant, ou avec un financement ? »",
      "Client : « Plutôt un crédit. »",
      "Conseiller : « D’accord. NeoDrive ne fait pas le crédit elle-même : vous faites votre demande à la Macif depuis notre page Financement, et je vous fournis le bon de commande signé pour votre dossier. C’est la Macif qui décide, je ne peux pas vous promettre l’accord. »",
      "Client : « Et vous livrez quand ? Il en a besoin pour aller au lycée. »",
      "Conseiller (signal d’achat) : « Elle est en stock : en général 1 à 4 semaines. Je vous appellerai pour fixer le jour dès que le transporteur confirme. Vous êtes plutôt disponible en semaine ou le samedi ? »",
      "Client : « Le samedi. »",
      "Conseiller : « Je le note. Je récapitule : la Confort pour votre fils, en acier, avec caméra et radar de recul, 6 490 € livrée, et vous ne payez qu’à la livraison, une fois le crédit accepté. On la réserve maintenant, et vous lancez votre demande à la Macif ce soir ? »",
      "Silence. Puis, après le oui : « Parfait. Je vous envoie le bon de commande signé et je vous rappelle jeudi pour savoir où en est votre demande. »",
    ],
  },
  {
    title: "Dialogue 3 : Mme Sonia, aide à domicile, pressée",
    list: [
      "Cliente : « J’ai deux minutes. Je n’ai plus mon permis et il me faut une voiture pour aller travailler. C’est combien et c’est quand ? »",
      "Conseiller : « Je vous réponds vite. La Confort, 5 990 €, en stock, livrée chez vous en 1 à 4 semaines. Vous êtes où ? »",
      "Cliente : « Dans le 31. »",
      "Conseiller : « Dans le 31, c’est 6 490 € tout compris, livraison, préparation et carte grise comprises. Vous faites combien de kilomètres par jour ? »",
      "Cliente : « 30, aller-retour. »",
      "Conseiller : « Elle a jusqu’à 70 km d’autonomie, et vous la rechargez la nuit sur une prise normale, en environ 6 heures. Pour votre permis : selon votre situation exacte, les règles peuvent changer. Je vérifie et je vous rappelle si besoin, mais dites-moi : c’est une suspension, ou autre chose ? »",
      "Cliente : « J’ai déjà vérifié, j’ai le droit. Mais j’ai vu moins cher ailleurs. »",
      "Conseiller : « Vous avez bien fait de comparer. Est-ce que c’était neuf, livré chez vous, avec la carte grise et la garantie 2 ans ? Chez nous, les 6 490 € comprennent tout ça, et vous ne payez qu’à la livraison. »",
      "Cliente : « D’accord. Je paie comment ? »",
      "Conseiller (signal d’achat) : « Le jour de la livraison, par virement instantané, après l’avoir essayée. Pas d’acompte, pas de chèque, pas d’espèces. Je vous réserve la Confort maintenant ? Ça prend deux minutes, ou je vous envoie le lien et vous le faites ce soir. »",
      "Silence. La cliente choisit. Puis : « Merci, je vous rappelle pour fixer le jour de livraison. »",
    ],
  },
  {
    title: "Ce qu’on vérifie avant de raccrocher",
    list: [
      "Le client connaît le total exact (voiture + livraison et préparation + carte grise : 6 490 € pour la Confort).",
      "Il sait qu’il paie par virement instantané à la livraison, sans acompte.",
      "S’il est à crédit : il sait qu’il fait lui-même sa demande à la Macif via /financement, que vous lui fournissez le bon de commande signé, et que sans accord il n’y a pas de livraison.",
      "Une décision est prise : une réservation, ou un rappel daté (jour et heure) noté dans le CRM.",
      "Rien n’a été promis qui ne soit pas sûr : ni date ferme, ni couleur non vérifiée, ni accord de crédit, ni chiffre technique.",
    ],
  },
];

const SAY = [
  "« La Confort, c’est 6 490 € livrée chez vous, carte grise comprise, partout en France métropolitaine. Vous êtes dans quel département ? »",
  "« Vous pensez payer comptant, ou avec un financement ? »",
  "« Qu’est-ce qui vous fait hésiter aujourd’hui ? Le prix, le paiement, le délai, ou la confiance ? »",
  "« Le plus simple, c’est peut-être qu’on l’appelle ensemble ? »",
  "« Vous ne payez rien avant : vous l’essayez chez vous, et c’est seulement après que vous payez. »",
  "« Je ne peux pas vous promettre l’accord du crédit : c’est la Macif qui décide. Je vous prépare le bon de commande signé. »",
  "« On vous réserve la Confort ? » … puis on se tait.",
];

const NEVER = [
  "Baisser le prix, offrir la livraison ou inventer une remise.",
  "Dénigrer une autre marque, faire une liste de concurrents, renvoyer vers Leboncoin ou une voiture qui a déjà roulé, ou dire le mot « occasion ».",
  "Promettre l’accord d’un crédit, donner un taux ou une mensualité de crédit.",
  "Programmer une livraison pour un client à crédit qui n’a pas encore son accord.",
  "Accepter un acompte, un chèque, des espèces ou une carte bancaire.",
  "Inventer une urgence (« dernier jour », « il n’en reste qu’une »).",
  "Inventer un chiffre technique (batterie, autonomie réelle, durée de vie) : « je vérifie et je vous rappelle ».",
  "Laisser partir un client sans rappel daté.",
];

/** Chaque notion : la question principale (celle du QCM du module), puis ses variantes pour la révision quotidienne. */
const QUIZ: Question[] = [
  {
    q: "Un client vous dit « C’est cher ». Quelle est la meilleure première réponse ?",
    options: ["« Je comprends, c’est une vraie somme. Vous la comparez à quoi ? »", "« Non, ce n’est pas cher du tout. »", "« Je peux vous faire une remise de 300 €. »", "« Dans ce cas, prenez l’Essentielle, elle arrive demain. »"],
    answer: 0,
    why: "On accueille l’objection et on cherche la comparaison du client avant de répondre, sans remise.",
    variants: [
      { q: "Mme Martin, 70 ans, soupire : « Six mille euros, c’est beaucoup pour moi. » Que dites-vous d’abord ?", options: ["« Je comprends, c’est une vraie somme. Vous la comparez à quoi ? »", "« Tout le monde trouve que c’est donné. »", "« Je vous enlève la carte grise. »", "« Il faut vous décider avant ce soir. »"], answer: 0, why: "Accueillir, puis comprendre à quoi elle compare, avant de ramener au total livré." },
      { q: "Face à « C’est trop cher », qu’est-ce qu’on ne fait jamais ?", options: ["Baisser le prix ou offrir la livraison", "Demander à quoi le client compare", "Rappeler le total livré, carte grise comprise", "Proposer de parler du financement"], answer: 0, why: "Pas de remise : le prix est déjà au plus juste grâce à la vente directe." },
    ],
  },
  {
    q: "Pour ramener le prix « au mois », que pouvez-vous dire ?",
    options: ["« Si vous la gardez 5 ans, ça fait à peu près 100 € par mois », en précisant que ce n’est pas une mensualité de crédit", "« Avec le crédit, ça vous fera 92 € par mois, c’est sûr. »", "« C’est 0 % sur 10 ans. »", "On ne parle jamais d’argent avec le client"],
    answer: 0,
    why: "C’est le total divisé par 60 mois, un ordre de grandeur. On ne donne jamais de mensualité ni de taux de crédit.",
    variants: [
      { q: "Un client demande : « Ça me ferait combien par mois avec un crédit ? » Vous…", options: ["Ne donnez ni mensualité ni taux : il fait sa demande à la Macif via la page /financement, c’est elle qui répond", "Donnez une mensualité de mémoire", "Dites « environ 50 € »", "Promettez 0 %"], answer: 0, why: "On peut dire « environ 100 € par mois sur 5 ans » comme ordre de grandeur du prix, mais jamais une mensualité de crédit." },
      { q: "Le calcul « environ 100 € par mois sur 5 ans », c’est…", options: ["Le prix total divisé par 60 mois, pour donner un ordre de grandeur", "Une offre de crédit NeoDrive", "Un abonnement obligatoire", "Le prix de l’assurance"], answer: 0, why: "Ce n’est pas un crédit : NeoDrive ne fait pas de paiement en plusieurs fois." },
    ],
  },
  {
    q: "Une cliente compare avec une Citroën Ami. Que faites-vous ?",
    options: ["Je reste factuel : l’Ami neuve démarre autour de 8 000 € ; la Confort neuve est à 5 990 €, en acier, avec chauffage, caméra et radar de recul de série", "Je dis que l’Ami est une mauvaise voiture", "Je lui conseille d’acheter l’Ami", "Je lui donne la liste de tous nos concurrents"],
    answer: 0,
    why: "Seulement quand le client en parle, des faits vérifiables, sans dénigrer.",
    variants: [
      { q: "Un client a vu des voitures sans permis neuves de grandes marques comme Aixam ou Ligier. Quel ordre de grandeur pouvez-vous rappeler ?", options: ["En général entre 13 000 et 17 000 € neuves selon la version, contre 6 490 € livrée pour la Confort neuve", "Elles coûtent toutes 3 000 €", "Elles sont gratuites avec un crédit", "On refuse d’en parler et on raccroche"], answer: 0, why: "Un ordre de grandeur, seulement si le client en parle, sans critiquer : on compare du neuf avec du neuf." },
      { q: "Le client cite un prix d’une autre marque différent du vôtre. Vous…", options: ["Ne le contredisez pas : « C’est possible, les prix changent selon les versions. Je vous donne notre total, livrée chez vous. »", "Lui dites qu’il se trompe", "Critiquez cette marque", "Baissez votre prix au même niveau"], answer: 0, why: "On ne se dispute pas sur les prix des autres : on revient à nos faits." },
    ],
  },
  {
    q: "« Une occasion me coûterait moins cher. » Quelle réponse est la bonne ?",
    options: ["Poser des questions sur la batterie et la garantie d’une voiture qui a déjà roulé, puis rappeler : neuve, première main, garantie 2 ans, essayée avant de payer", "« Allez voir sur Leboncoin, c’est mieux. »", "« Oui, une occasion c’est pareil. »", "« Je vous reprends votre ancienne voiture. »"],
    answer: 0,
    why: "On ne reprend pas le mot, on ne renvoie jamais vers une voiture qui a déjà roulé : on fait voir la différence avec des questions.",
    variants: [
      { q: "Un retraité a trouvé une sans permis qui a déjà roulé, moins chère. Quelle question lui poser ?", options: ["« Est-ce que vous savez dans quel état est la batterie, et est-ce qu’elle a encore une garantie ? »", "« Vous voulez que je vous trouve une occasion ? »", "« Combien vous me donnez pour qu’on s’aligne ? »", "« Pourquoi vous m’appelez alors ? »"], answer: 0, why: "Il découvre lui-même le risque, sans qu’on dénigre." },
      { q: "Un client demande la durée de vie exacte d’une batterie neuve, pour comparer. Vous…", options: ["Ne donnez aucun chiffre : « je vérifie et je vous rappelle »", "Dites « 15 ans, garanti »", "Dites « elle ne s’use jamais »", "Inventez un prix de remplacement"], answer: 0, why: "Aucun chiffre technique inventé." },
    ],
  },
  {
    q: "Le client dit : « Je vais réfléchir. » Quelle est la bonne question ?",
    options: ["« Bien sûr. Qu’est-ce qui vous fait hésiter aujourd’hui ? Le prix, le paiement, le délai, ou la confiance ? »", "« D’accord, au revoir. »", "« L’offre se termine ce soir. »", "« Rappelez-moi quand vous voulez. »"],
    answer: 0,
    why: "« Je vais réfléchir » cache presque toujours un doute précis : on le cherche, calmement.",
    variants: [
      { q: "Un client reste vague après « je vais réfléchir ». Quelle question l’aide à préciser ?", options: ["« Sur une échelle de 1 à 10, vous en êtes où ? Qu’est-ce qui manque pour arriver à 10 ? »", "« Vous êtes sûr de ne pas vouloir décider maintenant ? »", "« Vous savez que d’autres clients attendent ? »", "« Vous ne me faites pas confiance ? »"], answer: 0, why: "L’échelle fait apparaître le vrai frein sans pression." },
      { q: "Le client veut vraiment du temps. Comment terminer l’appel ?", options: ["Avec un rappel daté : « Je vous rappelle jeudi à 18 h, ou vous préférez vendredi matin ? », noté dans le CRM", "« Rappelez-moi quand vous voulez. »", "En lui envoyant 5 messages le soir même", "En programmant la livraison quand même"], answer: 0, why: "Chaque appel se termine par une décision : une réservation ou un rappel daté." },
    ],
  },
  {
    q: "« Je dois en parler à mon mari. » Que proposez-vous ?",
    options: ["« Vous avez raison. Le plus simple, c’est peut-être qu’on l’appelle ensemble ? Il est disponible quand ? »", "« Vous n’avez pas besoin de lui demander. »", "« Décidez seule, c’est votre argent. »", "« Rappelez-moi quand il sera d’accord. »"],
    answer: 0,
    why: "On respecte la personne qui décide et on l’intègre à la conversation.",
    variants: [
      { q: "Une senior veut l’avis de son fils avant de réserver. Vous…", options: ["Proposez de rappeler quand il sera là, ou de l’appeler avec son accord, à une date précise", "Lui dites que son fils n’y connaît rien", "Insistez pour qu’elle réserve avant de lui en parler", "Abandonnez le dossier"], answer: 0, why: "Un appel à trois ou un rappel daté, jamais un « on verra »." },
      { q: "Pour préparer l’appel avec le conjoint, quelle question poser au client ?", options: ["« D’après vous, qu’est-ce que votre mari va vouloir savoir ? »", "« Votre mari est-il difficile ? »", "« Vous pouvez signer sans lui ? »", "« Il gagne combien ? »"], answer: 0, why: "Souvent : le total, la sécurité, le paiement. On prépare ces réponses ensemble." },
    ],
  },
  {
    q: "Dans quel ordre amène-t-on le client à la décision ?",
    options: ["Question test, alternative, récapitulatif, demande claire de la réservation, puis silence", "Remise, urgence, relance, raccrocher", "Demande d’acompte, puis réservation", "Récapitulatif, puis on raccroche sans rien demander"],
    answer: 0,
    why: "Les 5 temps du closing, avec douceur, une question à la fois.",
    variants: [
      { q: "Vous venez de dire « On vous réserve la Confort ? ». Que faites-vous ?", options: ["Je me tais et je laisse le client répondre", "J’enchaîne sur un autre argument", "Je propose une remise pour l’aider", "Je répète la question trois fois"], answer: 0, why: "Le silence laisse le client décider : comptez jusqu’à 5." },
      { q: "Quelle alternative est correcte pour conclure ?", options: ["« Pour la livraison, vous êtes plutôt disponible en semaine ou en fin de semaine ? Je le note. »", "« Je vous livre mardi à 10 h, c’est promis. »", "« Vous la voulez en rouge ou en bleu ? » sans avoir vérifié le stock", "« Vous la prenez ou pas ? »"], answer: 0, why: "Des choix vrais : on note une préférence, on ne promet ni date ferme ni couleur non vérifiée." },
    ],
  },
  {
    q: "Pour un client qui veut un crédit, que faut-il demander tôt dans l’appel ?",
    options: ["« Vous pensez payer comptant, ou avec un financement ? »", "Son numéro de carte bancaire", "Son salaire exact", "Rien, on en parle à la livraison"],
    answer: 0,
    why: "On le demande dès la découverte, pour ne pas construire l’appel sur un paiement qui n’existe pas.",
    variants: [
      { q: "Comment le client fait-il sa demande de crédit ?", options: ["Lui-même, auprès de la Macif, en passant par notre page /financement ; NeoDrive lui fournit le bon de commande signé", "NeoDrive fait la demande à sa place", "Le livreur la fait le jour de la livraison", "Il n’y a aucune solution de financement"], answer: 0, why: "C’est la Macif qui décide et qui répond au client ; NeoDrive n’est pas intermédiaire en crédit." },
      { q: "Le client demande : « Vous pensez que mon crédit sera accepté ? » Vous répondez…", options: ["« Je ne peux pas vous le promettre : c’est la Macif qui décide. Je vous prépare le bon de commande signé. »", "« Oui, à coup sûr. »", "« Si vous réservez aujourd’hui, c’est accepté. »", "« Je connais quelqu’un à la Macif. »"], answer: 0, why: "Ne jamais promettre l’accord d’un crédit." },
    ],
  },
  {
    q: "Un client à crédit n’a pas encore l’accord de la Macif. Peut-on programmer sa livraison ?",
    options: ["Non : sans accord du crédit, pas de livraison ; on la programme quand le prêt est accepté et le virement prêt", "Oui, il paiera plus tard", "Oui, avec un acompte", "Oui, s’il signe un chèque"],
    answer: 0,
    why: "La Macif verse le prêt au client, puis il paie par virement instantané à la livraison, comme tout le monde.",
    variants: [
      { q: "Un parent a réservé et attend la réponse de la Macif. Quelle est la bonne suite ?", options: ["Un rappel daté pour savoir où en est sa demande ; la livraison n’est fixée qu’après l’accord", "Programmer la livraison tout de suite", "Lui demander un acompte en attendant", "Annuler sa réservation"], answer: 0, why: "On suit le dossier, sans livrer avant l’accord." },
      { q: "Comment paie, le jour J, un client qui a obtenu son crédit ?", options: ["Par virement instantané à la livraison, comme tous les clients", "Par chèque de la Macif remis au livreur", "En espèces", "Il ne paie rien, la Macif paie plus tard NeoDrive"], answer: 0, why: "La Macif verse le prêt au client ; lui règle NeoDrive à la livraison par virement instantané." },
    ],
  },
  {
    q: "Une cliente a peur de l’arnaque. Quel est l’argument le plus fort ?",
    options: ["Elle ne paie rien avant : elle voit et essaie la voiture chez elle, et ne paie qu’après, par virement instantané", "« Faites-moi confiance. »", "« Envoyez un petit acompte pour vous rassurer. »", "« Venez la voir dans notre magasin. »"],
    answer: 0,
    why: "Paiement à la livraison, aucun acompte : le client ne prend aucun risque.",
    variants: [
      { q: "Un client méfiant demande : « Qui êtes-vous, au juste ? » Que répondez-vous ?", options: ["« NeoDrive est une marque toulousaine : vente directe de la marque au particulier, sans intermédiaire. »", "« Nous sommes le fabricant de la voiture. »", "« Elles sont fabriquées en France. »", "« Nous les importons nous-mêmes. »"], answer: 0, why: "Origine : « marque toulousaine », et c’est tout." },
      { q: "Quelles preuves peut-on citer à un client qui doute ?", options: ["Le paiement à la livraison, la garantie 2 ans, les vidéos de vraies livraisons et les avis de nos clients", "Des avis inventés", "Un faux nombre de clients", "Une remise exceptionnelle"], answer: 0, why: "Uniquement des faits vrais et vérifiables." },
    ],
  },
  {
    q: "Quand faut-il annoncer le total tout compris au client ?",
    options: ["Tôt et calmement, dès le début de l’échange", "À la toute fin, après la réservation", "Jamais, il le découvrira à la livraison", "Seulement s’il le demande trois fois"],
    answer: 0,
    why: "Un total donné tôt inspire confiance ; découvert à la fin, il fait fuir.",
    variants: [
      { q: "Un client du 75 (Paris) veut la Confort. Quel total annoncez-vous ?", options: ["6 490 €, livrée chez lui, préparation et carte grise comprises", "5 990 €, sans rien d’autre", "3 990 €", "6 129 €"], answer: 0, why: "5 990 € + 350 € (livraison et préparation) + 150 € (carte grise) = 6 490 €, comme partout en France métropolitaine." },
      { q: "Le client a lu « dès 3 990 € » dans l’annonce. Que lui dites-vous ?", options: ["C’est l’Essentielle, fabriquée sur commande ; la Confort, en stock, est à 5 990 €, soit 6 490 € livrée, carte grise comprise", "Que c’est le prix de la Confort", "Que c’était une erreur", "Que c’est le prix sans les roues"], answer: 0, why: "« Dès 3 990 € », c’est l’Essentielle ; en pratique on vend la Confort, livrée en 1 à 4 semaines." },
    ],
  },
  {
    q: "Une personne a perdu son permis et veut la voiture pour aller travailler. Elle demande si elle a le droit de la conduire. Vous…",
    options: ["Ne donnez pas d’avis juridique sur son cas : « selon votre situation exacte, je vérifie et je vous rappelle »", "Lui dites que tout le monde a le droit, sans exception", "Lui dites que c’est interdit", "Changez de sujet"],
    answer: 0,
    why: "Suspension, annulation, décision d’un juge : les cas sont différents. On ne promet rien qu’on n’a pas vérifié.",
    variants: [
      { q: "Une travailleuse pressée fait 30 km par jour. Quels faits lui donner ?", options: ["Jusqu’à 70 km d’autonomie, recharge la nuit sur une prise normale en environ 6 heures, en stock et livrée en 1 à 4 semaines", "150 km d’autonomie et recharge en 30 minutes", "Livraison garantie demain", "Elle doit installer une borne"], answer: 0, why: "Des faits courts et vrais, pour un client pressé." },
      { q: "Combien de temps dure une recharge, commercialement ?", options: ["Environ 6 heures, sur une prise classique", "30 minutes", "24 heures", "On ne sait pas"], answer: 0, why: "On dit toujours « environ 6 heures » : le client branche le soir, c’est prêt le matin." },
    ],
  },
  {
    q: "Un client dit : « Votre annonce est à Rodez, la voiture est là-bas ? » Que répondez-vous ?",
    options: ["Marque toulousaine qui livre partout en France : l’annonce est dans sa ville parce que nous livrons chez lui, sur une remorque jusqu’à sa porte ; puis je lui donne le total livré", "« Oui, venez la voir à Rodez »", "« Elle est dans notre entrepôt »", "« Tout se fait à distance, ne vous inquiétez pas »"],
    answer: 0,
    why: "Une annonce par ville parce que nous livrons à domicile ; jamais « entrepôt » ni « tout se fait à distance ».",
    variants: [
      { q: "« Pourquoi vous êtes moins chers que les autres ? » Quelle réponse est la bonne ?", options: ["Pas d’intermédiaire ni de concession entre la marque et lui, vente directe de la marque au particulier, tout est optimisé, le volume plutôt que la marge, dit avec assurance", "« Parce que c’est fabriqué en Chine »", "« Parce que c’est de l’occasion »", "« Parce que c’est du bas de gamme »"], answer: 0, why: "On explique la façon de vendre, avec fierté ; jamais d’origine, jamais « occasion »." },
    ],
  },
];

export const ATELIER_MODULE: Module = {
  key: "atelier-closing",
  part: "A",
  audience: "both",
  icon: "🎯",
  title: "Atelier closing : la voiture sans permis",
  summary: "Les objections de nos clients (prix, Ami et grandes marques, voiture qui a déjà roulé, « je vais réfléchir », le conjoint), la décision en 5 temps, le client à crédit, la peur de l’arnaque, et 3 dialogues complets.",
  lessons: LESSONS,
  say: SAY,
  never: NEVER,
  quiz: QUIZ,
};
