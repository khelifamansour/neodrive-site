/**
 * NeoDrive Academy : formation vente intensive (consigne du fondateur, 19/12/2026).
 * « La formation, tu la pousses très fort sur les clients, sur le commerce ; tu prends tout ce que Hana sait et tu le mets
 * en formation très intense pour les personnes que je recrute. » Tout le monde dans l'équipe, quel que soit son poste,
 * doit pouvoir rappeler un client et l'amener à réserver.
 * Deux modules ouverts à tous les parcours (audience « both ») :
 *  - « vente-rappel » : rappeler un client et conclure, la méthode complète (avant, pendant, après l'appel, relances) ;
 *  - « savoir-hana » : les réponses officielles, celles que Hana (l'assistante automatique WhatsApp) donne aux clients,
 *    y compris les règles de batterie du 15/12 et du 19/12.
 * Source : table hana_knowledge (faits actifs au 19/12/2026) et consignes du fondateur. Ne rien ajouter qui ne soit pas vérifié.
 * Règles de vocabulaire client : « marque toulousaine », « vente directe de la marque au particulier, sans intermédiaire,
 * première main », « virement instantané à la livraison », « 1 à 4 semaines », « jusqu’à 70 km ».
 */
import type { Lesson, Module, Question } from "./academy";

const LIEN_RESERVATION = "https://www.easydrive-auto.fr/reservation-devis";
const LIEN_GUIDE_BATTERIE = "https://www.easydrive-auto.fr/guide-batterie";
const LIGNE_DIRECTE = "06 89 78 17 10";

/* ───────────────────────────── V1 : rappeler un client et conclure */
const RAPPEL_LESSONS: Lesson[] = [
  {
    title: "Pourquoi tout le monde vend",
    text: [
      "NeoDrive est une entreprise commerciale. Que vous soyez au support, à la logistique ou à la vente, vous parlez à des clients, et chaque conversation peut finir par une réservation. Le fondateur ne peut pas rappeler tout le monde : c’est vous qui le faites.",
      "Notre offre rend la vente simple : réserver la Confort ne coûte rien. Aucun acompte, le client paie par virement instantané le jour de la livraison, après avoir vu et essayé la voiture. Proposer de réserver, c’est lui rendre service. Vous n’avez donc aucune raison d’être gêné de le proposer, à chaque appel.",
      "Votre objectif dans chaque conversation avec un prospect : qu’il remplisse le formulaire de réservation. Pas « donner des informations », pas « envoyer une documentation » : la réservation.",
    ],
  },
  {
    title: "Avant d’appeler : 2 minutes de préparation",
    list: [
      "Relire la fiche : son nom, sa ville, d’où il vient (Leboncoin, publicité, WhatsApp), ce qu’il a déjà demandé, le dernier compte-rendu.",
      "Connaître son total tout compris : Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 €, partout en France métropolitaine.",
      "Avoir le lien de réservation prêt à envoyer par SMS ou WhatsApp pendant l’appel : " + LIEN_RESERVATION + " .",
      "Décider de votre question de fin avant de composer le numéro (voir la leçon « Conclure »).",
      "Appeler aux bonnes heures : 10 h – 13 h et 14 h – 20 h, heure de France.",
    ],
  },
  {
    title: "Les 20 premières secondes",
    text: [
      "Le client ne vous attend pas. En 20 secondes il doit savoir qui vous êtes, pourquoi vous appelez, et avoir envie de répondre.",
      "Modèle : « Bonjour Monsieur Martin, c’est [prénom] de NeoDrive, la voiture sans permis électrique. Vous nous avez écrit au sujet de la Confort. Je vous appelle pour répondre à vos questions, vous avez deux minutes ? »",
      "Souriez : cela s’entend. Parlez lentement. Dites son nom. N’enchaînez pas un discours : posez tout de suite une question.",
    ],
  },
  {
    title: "Découvrir : 5 questions, pas plus",
    list: [
      "« C’est pour vous ou pour quelqu’un de votre famille ? » (souvent un parent pour un adolescent, ou un enfant pour un parent âgé)",
      "« Vous faites quels trajets avec ? » (travail, courses, lycée : cela permet de rassurer sur l’autonomie, jusqu’à 70 km pour la Confort)",
      "« Aujourd’hui, vous vous déplacez comment ? » (le problème à résoudre : plus de permis, pas de bus, scooter dangereux)",
      "« Vous en avez besoin pour quand ? » (un besoin daté = un client chaud)",
      "« Vous avez regardé d’autres modèles ? » (pour connaître la comparaison qu’il a en tête : Ami, Aixam, Ligier)",
    ],
  },
  {
    title: "Reformuler, puis présenter en 3 phrases",
    text: [
      "Reformulez ce qu’il a dit : « Si je comprends bien, c’est pour votre fils de 15 ans, pour aller au lycée à 8 km, et vous voulez qu’il soit au sec et en sécurité plutôt qu’en scooter. C’est bien ça ? » Un client qui répond « oui, exactement » vous écoute.",
      "Présentez ensuite la Confort en trois phrases, reliées à son besoin : ce qu’elle est (voiture sans permis électrique, deux places, carrosserie et châssis en acier, caméra de recul, chauffage, radio Bluetooth), ce que cela change pour lui, et notre offre (livrée chez lui en 1 à 4 semaines, aucun acompte, paiement à la livraison après essai, garantie 2 ans).",
      "Donnez toujours le total tout compris, jamais le prix seul : le client ne doit avoir aucune surprise.",
    ],
  },
  {
    title: "Toujours orienter vers la Confort",
    list: [
      "La Confort est disponible tout de suite : livraison en 1 à 4 semaines, sans acompte, paiement à la livraison.",
      "L’Essentielle est la version d’appel : uniquement sur commande, délai de 6 à 8 mois, règlement à la commande.",
      "L’Essentielle a une batterie plus petite : jusqu’à 15 km, pour les tout petits trajets.",
      "Pour 2 000 € de plus, le client a la Confort tout de suite, mieux équipée, avec jusqu’à 70 km d’autonomie, et il ne paie qu’à la livraison.",
      "Ne laissez jamais un client partir sur l’Essentielle sans lui avoir expliqué cette différence.",
      "La Confort Plus+ est aussi sur commande (plusieurs mois) : jusqu’à 80 km, avec la charge rapide.",
    ],
  },
  {
    title: "Les objections : la méthode en 4 temps",
    text: [
      "Une objection n’est pas un refus : c’est une question que le client n’ose pas poser. Ne vous défendez pas, ne coupez pas la parole.",
      "1) Accueillir : « Je comprends, c’est une bonne question. » 2) Creuser : « Qu’est-ce qui vous fait hésiter exactement ? » 3) Répondre avec un fait, court. 4) Revenir à la réservation : « Est-ce que cela répond à votre question ? Alors je vous envoie le lien, cela prend 2 minutes. »",
      "Les réponses exactes à chaque objection sont dans le module « Les réponses officielles ». Apprenez-les par cœur : un client sent tout de suite quand on hésite.",
    ],
  },
  {
    title: "« Je vais réfléchir »",
    text: [
      "C’est la phrase la plus fréquente. Elle veut presque toujours dire : « j’ai encore une peur que je ne vous ai pas dite ». Ne répondez jamais « d’accord, rappelez-nous ».",
      "Réponse : « Bien sûr, c’est normal de réfléchir. Pour que je vous aide : c’est plutôt le prix, la confiance, ou la voiture elle-même qui vous fait hésiter ? » Puis traitez la vraie raison.",
      "Ensuite, rappelez que réserver n’engage à aucun paiement : « La réservation ne vous coûte rien : aucun acompte, vous payez seulement le jour de la livraison, après avoir vu et essayé la voiture. Réserver aujourd’hui, c’est simplement garder votre place dans la tournée. »",
      "Si le client veut vraiment du temps : fixez un rendez-vous précis. « Je vous rappelle jeudi à 18 h, cela vous va ? » Un rappel sans date est une vente perdue.",
    ],
  },
  {
    title: "Conclure : la question à choix",
    text: [
      "On ne demande pas « est-ce que vous voulez réserver ? » : la réponse la plus facile est non. On propose un choix entre deux oui.",
      "Exemples : « Vous préférez être livré en semaine ou le week-end ? » « Je vous envoie le lien par SMS ou par WhatsApp ? » « C’est à quel nom, la carte grise : le vôtre ou celui de votre fils ? »",
      "Dès qu’il choisit, envoyez le lien pendant l’appel et restez en ligne : « Je vous l’envoie maintenant, dites-moi quand vous l’avez. Il faut 2 minutes : nom, prénom, adresse. » Un lien rempli pendant l’appel vaut dix promesses de « je le fais ce soir ».",
      "Puis taisez-vous. Après la question de fin, celui qui parle le premier perd : laissez-lui le temps de répondre.",
    ],
  },
  {
    title: "Après la réservation : sécuriser",
    list: [
      "Vérifier avec lui les informations saisies : nom, adresse de livraison, téléphone, modèle et couleur.",
      "Lui redire ce qui va se passer : nous fixons avec lui le jour et l’heure de livraison, en semaine ou le week-end selon la tournée ; il paie par virement instantané à la livraison.",
      "Lui demander de vérifier dès maintenant le plafond de virement instantané de sa banque : c’est la première cause de blocage le jour de la livraison.",
      "Ne promettez jamais une date précise vous-même : c’est la logistique qui la fixe.",
      "Faire le compte-rendu sur la fiche tout de suite après l’appel : ce qui a été dit, la prochaine action, la date.",
    ],
  },
  {
    title: "Relancer sans harceler",
    list: [
      "Pas de réponse : un seul message court après l’appel, avec le lien de réservation. Pas trois appels dans la journée.",
      "Un rappel est toujours daté et noté sur la fiche. On rappelle à l’heure dite : c’est la première preuve de sérieux.",
      "À chaque relance, apporter quelque chose de nouveau : une vidéo de livraison, la réponse à sa question, la date de la prochaine tournée dans sa région.",
      "Pas de message commercial après 22 h. Pas de relance commerciale à un client déjà livré.",
      "Un client qui a réservé et attend sa livraison ne reçoit pas de message commercial : seulement les informations sur sa livraison.",
    ],
  },
  {
    title: "Quand passer la main",
    list: [
      "Client pressé ou très chaud (« je veux l’acheter tout de suite », « c’est urgent ») : donner le lien de réservation et la ligne directe de Mansour, le responsable : " + LIGNE_DIRECTE + ".",
      "Professionnel, garage, revendeur, société qui veut plusieurs voitures : ne jamais dire que NeoDrive ne vend pas aux professionnels. Mansour s’en occupe personnellement : donner sa ligne directe et noter le nom de la société, la ville et le nombre de voitures. Aucun prix professionnel, aucune remise.",
      "Question technique, panne, garantie, financement, prix particulier dont vous n’êtes pas certain : ne pas inventer. « Je n’ai pas cette information avec certitude, je la demande et je vous rappelle. »",
      "Client en colère : écouter jusqu’au bout, reformuler, ne rien promettre, et prévenir tout de suite le responsable.",
    ],
  },
  {
    title: "Votre entraînement cette semaine",
    list: [
      "Jour 1 : apprendre par cœur l’ouverture, les 5 questions et 3 questions de fin. Les dire à voix haute dix fois.",
      "Jour 2 : apprendre les réponses officielles aux objections (module suivant). S’interroger avec les révisions de la formation.",
      "Jour 3 : un appel d’entraînement complet avec la simulation d’appel, qui joue un client difficile (« c’est cher », « je vais réfléchir », « c’est une arnaque ? »).",
      "Jour 4 : premiers rappels de vrais contacts, avec le compte-rendu sur chaque fiche.",
      "Chaque soir : noter l’objection qui vous a mis en difficulté et la réponse que vous donnerez demain.",
    ],
  },
];

const RAPPEL_QUIZ: Question[] = [
  {
    q: "Quel est votre objectif dans chaque conversation avec un prospect ?",
    options: ["Lui donner le plus d’informations possible", "Qu’il remplisse le formulaire de réservation", "Lui envoyer une documentation", "Qu’il rappelle quand il sera décidé"],
    answer: 1,
    why: "Réserver ne coûte rien au client (aucun acompte, paiement à la livraison) : chaque conversation doit mener au formulaire de réservation.",
  },
  {
    q: "Pourquoi peut-on proposer la réservation sans gêne, à chaque appel ?",
    options: ["Parce que le client doit verser un petit acompte", "Parce que c’est la consigne, même si cela dérange", "Parce que réserver la Confort n’engage à aucun paiement : il paie à la livraison, après avoir vu et essayé la voiture", "Parce que les stocks sont presque épuisés"],
    answer: 2,
    why: "Aucun acompte, paiement à la livraison après essai : proposer de réserver, c’est rendre service. On n’invente jamais une fausse urgence de stock.",
  },
  {
    q: "Que faites-vous avant de composer le numéro ?",
    options: ["Rien, je découvre le client en lui parlant", "Je prépare un long discours sur la voiture", "Je relis la fiche, je calcule son total tout compris et je prépare le lien et ma question de fin", "J’envoie d’abord trois SMS"],
    answer: 2,
    why: "Deux minutes de préparation : fiche, total tout compris, lien prêt, question de fin choisie.",
  },
  {
    q: "Quelle est la meilleure ouverture d’appel ?",
    options: ["« Bonjour, c’est [prénom] de NeoDrive. Vous nous avez écrit au sujet de la Confort, je vous appelle pour répondre à vos questions, vous avez deux minutes ? »", "« Bonjour, vous êtes toujours intéressé ? »", "« Bonjour, je vous dérange ? »", "Cinq minutes de présentation de l’entreprise"],
    answer: 0,
    why: "Qui je suis, pourquoi j’appelle, une question tout de suite. « Toujours intéressé ? » et « je vous dérange ? » appellent un non.",
  },
  {
    q: "Le client dit : « Je veux la moins chère, l’Essentielle. » Que faites-vous ?",
    options: ["Je prends la commande de l’Essentielle sans rien ajouter", "Je lui dis que l’Essentielle n’existe pas", "Je lui explique que l’Essentielle est sur commande, avec 6 à 8 mois de délai, une batterie plus petite (jusqu’à 15 km) et un règlement à la commande, puis je lui propose la Confort : disponible, mieux équipée, jusqu’à 70 km, payée seulement à la livraison", "Je lui propose une remise sur la Confort"],
    answer: 2,
    why: "On ne laisse jamais un client partir sur l’Essentielle sans lui avoir expliqué la différence et proposé la Confort. On ne donne pas de remise de soi-même.",
  },
  {
    q: "« Je vais réfléchir. » Quelle est la bonne réaction ?",
    options: ["« D’accord, rappelez-nous quand vous voulez »", "« C’est plutôt le prix, la confiance ou la voiture elle-même qui vous fait hésiter ? », puis je traite la vraie raison", "J’insiste trois fois de suite pour qu’il réserve", "Je raccroche poliment"],
    answer: 1,
    why: "« Je vais réfléchir » cache une peur non dite. On cherche la vraie raison, on y répond, puis on rappelle que réserver n’engage à aucun paiement.",
  },
  {
    q: "Laquelle est une bonne question de fin ?",
    options: ["« Est-ce que vous voulez réserver ? »", "« Vous n’êtes pas obligé de décider maintenant »", "« Vous préférez être livré en semaine ou le week-end ? »", "« Vous me rappelez ? »"],
    answer: 2,
    why: "La question à choix propose deux « oui ». « Voulez-vous réserver ? » appelle un non.",
  },
  {
    q: "Le client accepte de réserver. Que faites-vous ?",
    options: ["Je lui dis de le faire ce soir tranquillement", "Je lui envoie le lien pendant l’appel et je reste en ligne pendant qu’il le remplit", "Je lui demande un acompte pour bloquer la voiture", "Je lui promets une livraison samedi"],
    answer: 1,
    why: "Le formulaire prend 2 minutes : on le fait remplir pendant l’appel. Aucun acompte ; on ne promet jamais une date soi-même.",
  },
  {
    q: "Le client veut du temps avant de décider. Que proposez-vous ?",
    options: ["« Je vous rappelle un de ces jours »", "« Je vous rappelle jeudi à 18 h, cela vous va ? »", "Rien, c’est à lui de rappeler", "Un appel tous les jours jusqu’à sa décision"],
    answer: 1,
    why: "Un rappel sans date est une vente perdue. On fixe le jour et l’heure, on le note sur la fiche et on rappelle à l’heure dite.",
  },
  {
    q: "Juste après la réservation, quel conseil donnez-vous au client ?",
    options: ["De préparer des espèces", "De préparer un chèque de banque", "De vérifier le plafond de virement instantané de sa banque", "De verser un acompte par carte"],
    answer: 2,
    why: "Le paiement se fait uniquement par virement instantané à la livraison : le plafond de la banque est la première cause de blocage.",
  },
  {
    q: "Le client ne répond pas à votre appel. Que faites-vous ?",
    options: ["Je rappelle cinq fois dans l’heure", "Un seul message court avec le lien de réservation, et un rappel daté noté sur la fiche", "Je supprime la fiche", "Je lui écris à 23 h pour être sûr qu’il soit chez lui"],
    answer: 1,
    why: "On relance sans harceler : un message court, un rappel daté. Jamais de message commercial après 22 h.",
  },
  {
    q: "Un garage vous dit : « Je voudrais en prendre cinq pour les revendre. » Que répondez-vous ?",
    options: ["« Nous ne vendons qu’aux particuliers »", "Je lui donne un prix revendeur que j’estime raisonnable", "« Nous travaillons aussi avec des professionnels : Mansour, le responsable, s’en occupe personnellement », je donne sa ligne directe et je note la société, la ville et le nombre de voitures", "Je lui propose 10 % de remise"],
    answer: 2,
    why: "On ne dit jamais que NeoDrive ne vend pas aux professionnels, et on ne donne aucun prix professionnel ni remise : c’est le responsable qui traite.",
  },
  {
    q: "Un client vous pose une question technique dont vous n’êtes pas certain. Que faites-vous ?",
    options: ["Je donne la réponse la plus probable pour ne pas perdre la vente", "« Je n’ai pas cette information avec certitude, je la demande et je vous rappelle »", "Je change de sujet", "Je lui dis de chercher sur internet"],
    answer: 1,
    why: "On n’invente jamais. Mieux vaut dire qu’on demande que donner une réponse fausse.",
  },
  {
    q: "Après la question de fin, que faites-vous ?",
    options: ["Je continue à parler pour le convaincre", "Je me tais et je le laisse répondre", "Je propose une remise", "Je repose la question trois fois"],
    answer: 1,
    why: "Après la question de fin, le silence travaille pour vous : laissez au client le temps de répondre.",
  },
];

/* ───────────────────────────── V2 : les réponses officielles (ce que sait Hana) */
const SAVOIR_LESSONS: Lesson[] = [
  {
    title: "Pourquoi ce module",
    text: [
      "Hana est notre assistante automatique sur WhatsApp : un agent d’intelligence artificielle qui répond aux clients jour et nuit. Ses réponses ont été corrigées une à une par le fondateur. Ce module vous donne les mêmes réponses.",
      "Le client doit entendre la même chose de Hana, de vous et du fondateur. Une réponse différente d’une personne à l’autre, et la confiance est perdue.",
      "Ces réponses s’apprennent par cœur. Si une situation n’est pas dans ce module : on n’invente pas, on demande.",
    ],
  },
  {
    title: "Paiement",
    list: [
      "Uniquement par virement instantané, le jour de la livraison, après avoir vu et essayé la voiture.",
      "Jamais d’espèces, jamais de chèque, pas de carte.",
      "Aucun acompte pour la Confort.",
      "L’Essentielle, sur commande, se règle à la commande.",
    ],
  },
  {
    title: "Prix : toujours le total tout compris",
    text: [
      "Depuis le 24 décembre 2026 : Confort 5 990 € + livraison et préparation 350 € + carte grise 150 € = 6 490 € partout en France métropolitaine. Un seul total, quel que soit le département. Confort Plus+ : 6 990 € + 350 € + 150 € = 7 490 €.",
      "Pour l’Essentielle seulement, la livraison dépend encore de la zone du client (450, 690, 790 ou 890 €) : 3 990 € + livraison + 150 € de carte grise, soit 4 590 €, 4 830 €, 4 930 € ou 5 030 €. Corse et outre-mer : sur devis.",
      "Une commande passée avant le 24 décembre 2026 garde son ancien prix (Confort 4 990 € + livraison selon la zone + carte grise à 349 € ou 150 € selon la date).",
    ],
  },
  {
    title: "Qui nous sommes",
    list: [
      "NeoDrive est une marque toulousaine.",
      "Vente directe de la marque au particulier, sans intermédiaire, première main.",
      "On ne dit jamais où les voitures sont fabriquées.",
      "Mots à ne jamais employer avec un client : « entrepôt » (on dit « dépôt »), « pardon », « comme convenu », « tout se fait à distance », « occasion ».",
    ],
  },
  {
    title: "« Pourquoi vous êtes moins cher ? »",
    text: [
      "« Il n’y a pas d’intermédiaire : c’est de la vente directe de la marque au particulier. Vous achetez directement à la marque, en première main. C’est ce qui permet ce prix, avec la livraison chez vous et le paiement seulement à la livraison. »",
      "Dites-le avec assurance. Un prix bas expliqué clairement rassure ; un prix bas expliqué en hésitant inquiète.",
    ],
  },
  {
    title: "« La livraison est chère »",
    text: [
      "« C’est le transport d’une voiture sur une remorque jusqu’à votre porte, pas un colis. Il y a le carburant, le matériel, le chauffeur et le risque du transport. Ensuite, la voiture elle-même consomme très peu : une recharge coûte quelques centimes. »",
      "Il n’y a pas de retrait sur place pour un particulier : la livraison se fait à domicile, sur plateau.",
    ],
  },
  {
    title: "La comparaison avec la Citroën Ami",
    list: [
      "On reconnaît que c’est une grande marque connue. On ne dénigre pas.",
      "On compare des faits : carrosserie en plastique, équipement très simple, plus de 8 000 €, pas livrée à domicile.",
      "La NeoDrive : structure et carrosserie en acier, bien équipée, sièges plus confortables, vrai coffre, moins chère, livrée chez le client, payée seulement à la livraison.",
      "On s’arrête à ces faits.",
    ],
  },
  {
    title: "Une voiture simple, solide, facile à réparer",
    list: [
      "Carrosserie et châssis en acier : sécurité, fiabilité, durée de vie plus longue, réparation plus facile.",
      "Pas de fermeture centralisée : c’est voulu, c’est une source de pannes.",
      "L’essentiel est là : caméra de recul, chauffage, radio Bluetooth, alarme.",
      "Conception modulaire : batterie, contrôleur et moteur, chacun tenu par quelques vis.",
      "En cas de problème : diagnostic à distance, envoi de la pièce ou d’un technicien.",
    ],
  },
  {
    title: "SAV, entretien et garantie",
    list: [
      "Garantie 2 ans.",
      "Pas d’entretien obligatoire.",
      "Plaquettes et pneus : n’importe quel garage.",
      "Les pièces se commandent sur le site : https://www.easydrive-auto.fr/pieces .",
    ],
  },
  {
    title: "Autonomie et recharge : les chiffres à dire",
    list: [
      "Confort : « jusqu’à 70 km ». Jamais 75, jamais « 70 à 80 ». Essentielle : « jusqu’à 15 km, pour les tout petits trajets » (batterie plus petite). Si le client cite un autre chiffre, on corrige poliment.",
      "Confort Plus+ : jusqu’à 80 km, avec la charge rapide.",
      "Recharge sur une prise domestique classique. Avec un prospect : « environ 6 heures, on recharge la nuit ».",
      "Sur une borne publique : avec un adaptateur Type 2, ou sur la prise 220 V quand la borne en a une.",
      "Une recharge coûte quelques centimes.",
    ],
  },
  {
    title: "Livraison : jours et dates",
    list: [
      "Confort : livraison en 1 à 4 semaines.",
      "Nous livrons en semaine, et aussi le samedi et le dimanche selon la tournée. On ne dit jamais que nous ne livrons pas le week-end.",
      "Le jour et l’heure sont fixés avec le client après la réservation.",
      "On ne promet jamais une date précise soi-même.",
    ],
  },
  {
    title: "Batterie : les règles pour un client déjà livré",
    text: [
      "Ces règles viennent du fondateur (15/12 et 19/12). Elles s’appliquent à chaque client qui se plaint de la batterie, de l’autonomie ou de la recharge. On les donne avec fermeté et politesse.",
      "1) Ne jamais descendre en dessous de 60 V en roulant : en dessous, la batterie s’abîme. À 48 V ou moins, elle est en train de s’abîmer, ou l’est peut-être déjà. On ne dit jamais qu’on peut rouler jusqu’à 54 V, 48 V ou 42 V.",
      "2) Recharger chaque nuit, environ 10 heures, jusqu’à 66 V (batterie pleine), sans attendre qu’elle soit basse. En été, environ 6 heures suffisent.",
      "3) Pendant la recharge, l’interrupteur général de la voiture doit être sur marche. Sinon la batterie ne charge pas correctement.",
      "4) Le niveau se lit en roulant, pas à l’arrêt : à l’arrêt, l’affichage peut montrer une batterie pleine alors qu’elle ne l’est pas.",
      "5) « Elle ne fait que 5 km » : c’est impossible en fonctionnement normal. Faire vérifier d’abord que le frein à main est complètement desserré. Une vitesse bloquée très bas vient aussi du mode économique, qui se déclenche quand la batterie est faible.",
      "6) Envoyer à chaque fois le guide de la batterie : " + LIEN_GUIDE_BATTERIE + " .",
      "7) Une batterie abîmée par une décharge trop profonde n’est pas de la responsabilité de NeoDrive. On le dit calmement, sans accuser le client, et on signale le dossier au SAV.",
    ],
  },
  {
    title: "Le lien de réservation, dans chaque conversation",
    text: [
      "Dès qu’un client dit qu’il est intéressé, parle de prix, de total, de délai, de livraison, de couleur ou de paiement : on lui donne le lien de réservation " + LIEN_RESERVATION + " , en précisant que cela prend 2 minutes, sans acompte.",
      "Les vidéos de livraison (https://www.easydrive-auto.fr/videos) rassurent, mais ne remplacent jamais le lien de réservation : on envoie les deux.",
      "La forme d’une bonne réponse écrite : trois lignes courtes. La réponse précise à sa question ; un bénéfice pour lui ; le lien de réservation avec une question à choix.",
    ],
  },
  {
    title: "Quand on ne sait pas",
    text: [
      "On n’invente jamais une réponse et on ne promet rien dont on n’est pas certain : technique, panne, garantie, dépannage, délai, prix particulier, financement.",
      "« Je n’ai pas cette information avec certitude. Je la demande tout de suite et je vous réponds rapidement. » Puis on demande vraiment, et on rappelle vraiment.",
      "Client pressé : la ligne directe du responsable, " + LIGNE_DIRECTE + ", en plus du lien de réservation.",
    ],
  },
];

const SAVOIR_QUIZ: Question[] = [
  {
    q: "Comment le client paie-t-il sa Confort ?",
    options: ["Un acompte de 30 % puis le solde par chèque", "En espèces à la livraison", "Par virement instantané le jour de la livraison, après avoir vu et essayé la voiture", "Par carte bancaire sur le site"],
    answer: 2,
    why: "Uniquement par virement instantané à la livraison. Aucun acompte, pas d’espèces, pas de chèque, pas de carte.",
  },
  {
    q: "Quelle autonomie annoncez-vous pour la Confort ?",
    options: ["75 km", "Jusqu’à 70 km", "70 à 80 km", "100 km"],
    answer: 1,
    why: "Règle du fondateur : « jusqu’à 70 km » pour la Confort ; jusqu’à 80 km pour la Confort Plus+ ; jusqu’à 15 km pour l’Essentielle (batterie plus petite, tout petits trajets).",
  },
  {
    q: "Un client livré dit : « Je roule jusqu’à 48 V avant de recharger. » Que répondez-vous ?",
    options: ["« C’est très bien, vous pouvez même descendre à 42 V »", "« Il ne faut jamais descendre sous 60 V : à 48 V la batterie s’abîme. Rechargez chaque nuit jusqu’à 66 V », et j’envoie le guide de la batterie", "« Ce n’est pas grave »", "« Changez de batterie »"],
    answer: 1,
    why: "Jamais sous 60 V ; 66 V = pleine ; recharge chaque nuit ; guide de la batterie envoyé à chaque fois.",
  },
  {
    q: "Pendant la recharge, comment doit être l’interrupteur général de la voiture ?",
    options: ["Sur arrêt", "Peu importe", "Sur marche", "Débranché"],
    answer: 2,
    why: "L’interrupteur général doit être sur marche pendant la recharge, sinon la batterie ne charge pas correctement.",
  },
  {
    q: "« Ma voiture ne fait que 5 km. » Quelle est la première chose à faire vérifier ?",
    options: ["La pression des pneus", "Que le frein à main est complètement desserré", "La couleur de la carrosserie", "La radio"],
    answer: 1,
    why: "5 km est impossible en fonctionnement normal : on fait d’abord vérifier le frein à main, puis la charge (66 V), et on envoie le guide.",
  },
  {
    q: "Quand le niveau de batterie affiché est-il fiable ?",
    options: ["À l’arrêt, contact coupé", "En roulant", "Seulement la nuit", "Jamais"],
    answer: 1,
    why: "À l’arrêt, l’affichage peut montrer une batterie pleine alors qu’elle ne l’est pas : la vraie mesure se fait en roulant.",
  },
  {
    q: "« Pourquoi vous êtes moins cher que les autres ? »",
    options: ["« Parce que la qualité est un peu inférieure »", "« Parce que nous sommes en promotion »", "« Il n’y a pas d’intermédiaire : vente directe de la marque au particulier, vous achetez en première main »", "« Je ne sais pas »"],
    answer: 2,
    why: "La réponse officielle : pas d’intermédiaire, vente directe de la marque au particulier, première main.",
  },
  {
    q: "Le client compare avec la Citroën Ami. Que faites-vous ?",
    options: ["Je dis que l’Ami est une mauvaise voiture", "Je reconnais la marque, puis je compare des faits : acier contre plastique, équipement, prix, livraison à domicile et paiement à la livraison", "Je refuse d’en parler", "Je baisse le prix"],
    answer: 1,
    why: "On ne dénigre jamais : on compare des faits, et on s’arrête là.",
  },
  {
    q: "« Vous livrez le week-end ? »",
    options: ["« Non, jamais »", "« Oui, samedi prochain à 10 h, c’est promis »", "« Oui, nous livrons en semaine et aussi le samedi et le dimanche selon la tournée ; le jour est fixé avec vous après la réservation »", "« Seulement les jours fériés »"],
    answer: 2,
    why: "On ne dit jamais que nous ne livrons pas le week-end, et on ne promet jamais une date précise soi-même.",
  },
  {
    q: "Que comprend le total annoncé au client ?",
    options: ["La voiture seule", "La voiture et 150 € de carte grise, sans la livraison", "La voiture, 350 € de livraison et préparation et 150 € de carte grise", "La voiture et l’assurance"],
    answer: 2,
    why: "Toujours le total tout compris : pour la Confort, 5 990 € + 350 € + 150 € = 6 490 €, partout en France métropolitaine.",
  },
  {
    q: "D’où vient NeoDrive, quand un client le demande ?",
    options: ["« C’est une marque toulousaine »", "Je donne le pays de fabrication", "« Nous sommes le fabricant »", "« C’est un entrepôt à Toulouse »"],
    answer: 0,
    why: "« Marque toulousaine » : on ne dit jamais où les voitures sont fabriquées, on ne se présente pas comme fabricant, et on ne dit jamais « entrepôt ».",
  },
  {
    q: "Un prospect demande le temps de recharge. Que répondez-vous ?",
    options: ["« Environ 6 heures sur une prise classique, on recharge la nuit »", "« 20 minutes »", "« Deux jours »", "« Il faut une borne spéciale à installer »"],
    answer: 0,
    why: "Avec un prospect : environ 6 heures sur une prise domestique. Pour un client livré, on conseille une charge complète chaque nuit, environ 10 heures en hiver.",
  },
  {
    q: "Vous envoyez à un client intéressé le lien des vidéos de livraison. Que faut-il ajouter ?",
    options: ["Rien", "Le lien de réservation, en précisant que cela prend 2 minutes, sans acompte", "Une demande d’acompte", "La liste des concurrents"],
    answer: 1,
    why: "Les vidéos ne remplacent jamais le lien de réservation : on envoie toujours les deux.",
  },
  {
    q: "Une batterie a été abîmée parce que le client roulait régulièrement à 48 V. Que dites-vous ?",
    options: ["« NeoDrive remplace tout gratuitement, c’est certain »", "« C’est votre faute », sèchement", "Calmement : une décharge trop profonde abîme la batterie et n’est pas de la responsabilité de NeoDrive ; je rappelle les règles, j’envoie le guide et je signale le dossier au SAV", "Je ne réponds plus"],
    answer: 2,
    why: "On ne promet rien dont on n’est pas certain, on n’accuse pas le client, on rappelle la règle et on transmet au SAV.",
  },
];

export const VENTE_INTENSIVE_MODULES: Module[] = [
  {
    key: "vente-rappel",
    part: "A",
    audience: "both",
    icon: "🔥",
    title: "Rappeler un client et conclure : la méthode complète",
    summary: "La formation vente intensive pour toute l’équipe : préparer l’appel, ouvrir, découvrir, orienter vers la Confort, traiter « je vais réfléchir », conclure avec une question à choix, sécuriser, relancer, et savoir quand passer la main.",
    lessons: RAPPEL_LESSONS,
    say: [
      "« C’est [prénom] de NeoDrive. Vous nous avez écrit au sujet de la Confort, vous avez deux minutes ? »",
      "« Si je comprends bien, c’est pour… C’est bien ça ? »",
      "« La réservation ne vous coûte rien : aucun acompte, vous payez à la livraison, après avoir vu et essayé la voiture. »",
      "« C’est plutôt le prix, la confiance ou la voiture elle-même qui vous fait hésiter ? »",
      "« Vous préférez être livré en semaine ou le week-end ? »",
      "« Je vous envoie le lien maintenant, cela prend 2 minutes : nom, prénom, adresse. »",
      "« Je vous rappelle jeudi à 18 h, cela vous va ? »",
    ],
    never: [
      "« Vous êtes toujours intéressé ? »",
      "« D’accord, rappelez-nous quand vous voulez. »",
      "Laisser partir un client sur l’Essentielle sans proposer la Confort.",
      "Promettre une date de livraison précise.",
      "Donner un prix professionnel ou une remise de soi-même.",
      "Inventer une réponse technique.",
      "Écrire à un client après 22 h, ou relancer trois fois dans la journée.",
    ],
    quiz: RAPPEL_QUIZ,
  },
  {
    key: "savoir-hana",
    audience: "both",
    icon: "📚",
    title: "Les réponses officielles : tout ce que sait Hana",
    summary: "Les réponses que notre assistante automatique donne aux clients, validées par le fondateur : paiement, totaux, origine, prix, livraison, Ami, SAV, autonomie, recharge, et les règles de batterie pour un client déjà livré. À savoir par cœur.",
    lessons: SAVOIR_LESSONS,
    say: [
      "« Virement instantané le jour de la livraison, après avoir vu et essayé la voiture. Aucun acompte. »",
      "« NeoDrive est une marque toulousaine : vente directe de la marque au particulier, sans intermédiaire. »",
      "« Jusqu’à 70 km d’autonomie pour la Confort. »",
      "« Ne descendez jamais sous 60 V, et rechargez chaque nuit jusqu’à 66 V. »",
      "« Pendant la recharge, laissez l’interrupteur général sur marche. »",
      "« Je n’ai pas cette information avec certitude, je la demande et je vous réponds rapidement. »",
    ],
    never: [
      "Annoncer 75 km ou « 70 à 80 km » pour la Confort.",
      "Dire qu’on peut rouler jusqu’à 54 V, 48 V ou 42 V.",
      "Dire que nous ne livrons pas le week-end.",
      "Dire que nous ne vendons pas aux professionnels.",
      "Dire où les voitures sont fabriquées, ou dire « entrepôt ».",
      "Accepter des espèces, un chèque ou demander un acompte pour la Confort.",
      "Dénigrer un concurrent.",
    ],
    quiz: SAVOIR_QUIZ,
  },
];
