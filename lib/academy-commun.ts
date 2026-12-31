/**
 * NeoDrive Academy : modules communs à TOUS les parcours (commercial particuliers, commercial pros, support, logistique).
 * Règle du fondateur (14/12/2026) : tout le monde est formé à la technique de vente et aux bases de l’entreprise, du produit et de la logistique.
 * Rédaction : idées des formateurs reconnus (Zig Ziglar, Brian Tracy) reformulées avec nos mots, sans longue citation.
 * Le marché est donné en ordre de grandeur : aucun chiffre précis inventé.
 * Règles de vocabulaire client : « marque toulousaine » ; jamais « entrepôt » (on dit « centre logistique », en interne seulement),
 * jamais importation, jamais « fabriquée en France », jamais NeoDrive présentée comme fabricant ; jamais « pardon » ;
 * paiement : « virement instantané à la livraison », aucun acompte, ni espèces, ni chèque, ni carte.
 */
import type { Lesson, Module, Question } from "./academy";
import { EQUIPE_COMMUN_MODULES } from "./academy-commun-equipe";
import { SOCLE_MODULES } from "./academy-socle";

/* ───────────────────────────── C1 : psychologie de la vente (Ziglar, Tracy) */
const ZIGLAR_LESSONS: Lesson[] = [
  {
    title: "Pourquoi ce module est pour tout le monde",
    text: [
      "Le fondateur veut que toute l’équipe sache vendre : le commercial particuliers, le commercial pros, la coordinatrice commerciale et la coordinatrice logistique. Même si vous ne concluez pas de vente, vous parlez à des clients, à des transporteurs, à des partenaires : chaque échange est une petite vente (faire accepter une date, un prix, une solution, une idée).",
      "Ce module reprend les idées de deux grands formateurs américains, Zig Ziglar et Brian Tracy, reformulées avec nos mots et appliquées à NeoDrive. Retenez les idées, pas les auteurs : ce qui compte, c’est ce que vous faites au téléphone demain matin.",
    ],
  },
  {
    title: "Zig Ziglar : on vend en aidant",
    text: [
      "L’idée centrale de Ziglar : vous obtiendrez ce que vous voulez dans la vie si vous aidez assez de gens à obtenir ce qu’ils veulent. En vente, cela veut dire que le client n’est pas une cible : c’est une personne qui a un problème (se déplacer, rassurer ses parents, retrouver son autonomie) et vous avez une solution.",
      "Ziglar insistait aussi sur la confiance : selon lui, presque toutes les ventes ratées viennent d’un manque de besoin, d’argent, d’urgence, d’envie… ou de confiance. Chez NeoDrive, le frein le plus fréquent est la confiance (achat à distance, marque jeune). Tout ce que vous dites doit construire cette confiance.",
    ],
    list: [
      "Application : avant chaque appel, posez-vous la question « comment est-ce que je peux aider cette personne ? » et non « comment est-ce que je vais vendre ? ».",
      "Le client sent la différence. Un vendeur qui aide pose des questions et écoute ; un vendeur qui pousse parle tout le temps.",
    ],
  },
  {
    title: "L’attitude et la confiance en soi",
    text: [
      "Ziglar répétait que c’est votre attitude, plus que votre talent, qui détermine jusqu’où vous irez. Brian Tracy dit la même chose autrement : la façon dont vous vous voyez (votre « image de vous-même ») décide de vos résultats. Un vendeur qui se voit comme un dérangeur vend peu ; un vendeur qui se voit comme un conseiller utile vend beaucoup.",
    ],
    list: [
      "Commencez la journée par ce qui vous met en forme : relire 3 avis clients, regarder une vidéo de livraison, vous rappeler une vente réussie.",
      "Parlez-vous bien : « je suis quelqu’un qui aide les gens à retrouver leur liberté de déplacement ». Ce n’est pas de la magie : c’est ce qui change le ton de votre voix.",
      "Tenez-vous droit, souriez avant de décrocher : le sourire s’entend.",
      "Connaissez votre produit par cœur : la confiance vient de la compétence. Plus vous connaissez NeoDrive, moins vous avez peur des questions.",
      "Croyez au prix : une voiture neuve, garantie 2 ans, livrée chez le client, payée à la livraison, nettement moins cher que les grandes marques. Si vous trouvez le prix trop cher, le client le trouvera aussi.",
    ],
  },
  {
    title: "Brian Tracy : la vente se joue dans les questions",
    text: [
      "Tracy explique que les meilleurs vendeurs se comportent comme des médecins : un médecin n’écrit pas d’ordonnance avant d’avoir examiné le patient. Le vendeur ne présente pas la voiture avant d’avoir compris la situation du client. Présenter avant de comprendre, c’est de la « vente au hasard ».",
      "Il insiste aussi sur la proportion : le client doit parler plus que vous. Si vous parlez 80 % du temps, vous n’apprenez rien et le client s’ennuie.",
    ],
    list: [
      "« Pour qui serait la voiture ? »",
      "« Quels trajets elle ferait dans une semaine normale ? »",
      "« Comment vous faites aujourd’hui, sans voiture ? »",
      "« Qu’est-ce qui est le plus important pour vous : la sécurité, le prix, le délai, le confort ? »",
      "« Qu’est-ce qui vous a donné envie de nous appeler aujourd’hui ? »",
      "« Si on trouve la bonne solution, vous aimeriez l’avoir pour quand ? »",
    ],
  },
  {
    title: "Écouter vraiment",
    text: [
      "Tracy donne quatre règles d’écoute qu’on peut appliquer dès aujourd’hui : écouter avec attention sans interrompre ; faire une petite pause avant de répondre (le client a parfois encore quelque chose à dire, et la pause montre qu’on réfléchit à sa réponse) ; poser une question pour clarifier (« c’est-à-dire ? », « comment ça ? ») ; reformuler avec ses mots.",
    ],
    list: [
      "Client : « Ma mère a 78 ans, elle a arrêté de conduire, elle est coincée au village. » → Pause. → « Coincée, c’est-à-dire ? » → « Elle dépend des voisins pour aller à la pharmacie. » → « Si je comprends bien, ce qui compte c’est qu’elle redevienne indépendante pour ses courses et ses rendez-vous, en sécurité. C’est ça ? »",
      "Vous notez les mots exacts du client (« coincée », « indépendante ») : vous les réutiliserez au moment de conclure.",
    ],
  },
  {
    title: "Les bénéfices, pas les caractéristiques",
    text: [
      "Les deux auteurs disent la même chose : le client n’achète pas un produit, il achète ce que le produit fait pour lui. Tracy parle du « résultat » que le client achète. Une caractéristique décrit la voiture ; un bénéfice décrit la vie du client avec la voiture.",
    ],
    list: [
      "« Carrosserie et châssis en acier » → « votre fils est mieux protégé, et la voiture dure plus longtemps ».",
      "« Caméra de recul » → « vous vous garez sans stress devant la pharmacie ».",
      "« Recharge sur une prise normale, environ 6 heures » → « vous branchez le soir, elle est prête le matin, pas besoin de borne ».",
      "« Paiement à la livraison » → « vous ne prenez aucun risque : vous payez quand vous l’avez vue et essayée ».",
      "« Pièces fixées par quelques vis » → « en cas de souci, la réparation est simple et rapide ».",
      "Le lien magique : « … ce qui veut dire que… ».",
    ],
  },
  {
    title: "« Je vais réfléchir » : ne pas raccrocher",
    text: [
      "Ziglar et Tracy expliquent que « je vais réfléchir » est rarement une vraie réponse : c’est une façon polie de dire « il me reste une question » ou « je n’ai pas encore assez confiance ». Si vous raccrochez à ce moment-là, le client réfléchit… et oublie.",
      "La bonne attitude : accepter avec le sourire, puis chercher la vraie raison.",
    ],
    list: [
      "« Bien sûr, c’est normal de réfléchir pour un achat comme celui-là. Pour que je vous aide à y voir clair, c’est plutôt le prix, le délai, ou le fait d’acheter à distance qui vous fait hésiter ? »",
      "« Qu’est-ce qui vous manque aujourd’hui pour être tout à fait sûr ? »",
      "Si c’est un proche à consulter : « Très bien. Je vous propose qu’on se rappelle jeudi à 18 h, après que vous en ayez parlé ensemble. Ça vous va ? » Un rappel avec une date précise, noté dans le CRM.",
      "Rappel : la réservation est gratuite et sans acompte, le paiement se fait par virement instantané à la livraison. Réserver n’engage pas d’argent tout de suite : c’est un argument fort pour avancer.",
    ],
  },
  {
    title: "La conclusion par supposition (assumptive close)",
    text: [
      "Tracy décrit une technique simple : quand le client a dit oui à tout le reste, on parle comme si la décision était prise, et on pose une question pratique sur la suite. Ce n’est pas forcer : si le client n’est pas prêt, il le dira, et vous saurez ce qui reste à traiter.",
    ],
    list: [
      "« Parfait. La livraison, vous la préférez en semaine ou plutôt un samedi ? »",
      "« Je vous envoie le lien de réservation par SMS ou par e-mail ? »",
      "« La voiture sera pour votre mère : je mets la réservation à son nom ou au vôtre ? »",
      "Après la question : silence. On laisse le client répondre, même si le silence dure quelques secondes. Celui qui parle le premier après la question de conclusion perd souvent la vente.",
      "À ne jamais faire : inventer une fausse urgence (« il n’en reste qu’une ») ou une fausse promotion. La supposition est honnête ; la pression mensongère ne l’est pas.",
    ],
  },
  {
    title: "Le suivi et la persévérance",
    text: [
      "Beaucoup de ventes se font après plusieurs contacts, pas au premier. Tracy rappelle que la plupart des vendeurs abandonnent après un ou deux essais, alors que le client n’était simplement pas prêt. La fortune est dans le suivi.",
    ],
    list: [
      "Chaque appel se termine par une prochaine étape datée : « je vous rappelle mardi à 10 h », notée dans le CRM.",
      "Un rappel n’est pas une relance vide : apportez quelque chose (une vidéo de livraison dans sa région, un avis client, la page Financement, une réponse à sa question).",
      "On rappelle à l’heure promise. Être ponctuel, c’est déjà prouver qu’on est sérieux.",
      "On sait aussi s’arrêter : après un « non » clair et définitif, on remercie, on note, et on ne harcèle pas.",
    ],
  },
  {
    title: "Le refus n’est pas personnel",
    text: [
      "Ziglar disait en substance que l’échec est un événement, pas une personne. Un « non » vise une proposition à un moment donné, jamais vous. C’est encore plus vrai en appel à froid ou en prospection : la personne ne vous connaît pas.",
    ],
    list: [
      "Un prospect qui s’énerve au téléphone est un inconnu qui passe une mauvaise journée. Il ne vous connaît pas : sa colère ne dit rien de vous. On reste poli, on remercie, on raccroche calmement, et on passe au suivant.",
      "Après un appel difficile, prenez 2 à 3 minutes pour vous calmer : vous levez, respirez lentement, buvez un verre d’eau, notez l’appel dans le CRM. Puis vous reprenez. N’enchaînez jamais un appel en étant encore énervé : le client suivant l’entendrait.",
      "Comptez vos appels, pas vos « non » : chaque appel passé vous rapproche du prochain « oui ».",
      "Le soir, notez une chose réussie dans la journée. C’est ce qui entretient l’attitude.",
    ],
  },
  {
    title: "Exemple complet : un appel qui suit ces principes",
    list: [
      "Vous : « Bonjour Madame, c’est [votre prénom] de NeoDrive, vous nous avez laissé un message hier pour la voiture sans permis. Vous avez deux minutes ? »",
      "Cliente : « Oui, c’est pour mon père, mais j’ai peur que ce soit une arnaque, tout est sur internet. »",
      "Vous (écoute, pause, reformulation) : « Je comprends tout à fait. Si je résume, c’est pour votre père, et ce qui vous inquiète c’est d’acheter à distance. C’est bien ça ? » — « Oui. »",
      "Vous (questions) : « Il habite où, votre père ? Il se déplace comment aujourd’hui ? »",
      "Vous (bénéfices + confiance) : « Vous ne payez rien à l’avance : le paiement se fait par virement instantané à la livraison, quand la voiture est devant chez lui et qu’il l’a essayée. Vous pouvez aussi voir nos vidéos de livraison et nos avis Google. »",
      "Vous (conclusion par supposition) : « La Confort conviendrait bien pour ses courses. Je mets la réservation à son nom ou au vôtre ? »",
      "Cliente : « Je vais réfléchir. » → Vous : « Bien sûr. Qu’est-ce qui vous ferait encore hésiter ? » → « Le prix de la livraison. » → Vous traitez ce frein précis, puis vous reposez la question.",
    ],
  },
];

const ZIGLAR_QUIZ: Question[] = [
  { q: "Selon l’idée centrale de Zig Ziglar, comment réussit-on en vente ?", options: ["En aidant assez de gens à obtenir ce qu’ils veulent", "En parlant le plus possible", "En baissant les prix", "En insistant jusqu’à ce que le client cède"], answer: 0, why: "Vendre, c’est aider : le client a un problème, vous avez une solution." },
  { q: "Pour Brian Tracy, à qui le bon vendeur ressemble-t-il ?", options: ["À un médecin qui examine avant de prescrire", "À un comédien qui récite son texte", "À un caissier", "À un avocat qui contredit"], answer: 0, why: "On comprend la situation du client avant de présenter la voiture." },
  { q: "Qui doit parler le plus pendant un appel de découverte ?", options: ["Le client", "Le vendeur", "Les deux à égalité, toujours", "Personne, on envoie un SMS"], answer: 0, why: "Si vous parlez tout le temps, vous n’apprenez rien sur le client." },
  { q: "Quelle phrase transforme une caractéristique en bénéfice ?", options: ["« Carrosserie en acier, ce qui veut dire que votre fils est mieux protégé »", "« La carrosserie est en acier »", "« Notre voiture a beaucoup d’acier »", "« L’acier est un métal »"], answer: 0, why: "Le lien « ce qui veut dire que… » relie la caractéristique à la vie du client." },
  { q: "Le client dit « je vais réfléchir ». Que faites-vous ?", options: ["J’accepte avec le sourire, puis je cherche la vraie raison par une question", "Je raccroche et j’attends qu’il rappelle", "Je baisse le prix", "Je lui dis qu’il n’en reste qu’une"], answer: 0, why: "« Je vais réfléchir » cache souvent une question ou un manque de confiance." },
  { q: "Qu’est-ce que la conclusion par supposition ?", options: ["Parler comme si la décision était prise et poser une question pratique sur la suite", "Supposer que le client est riche", "Mentir sur le stock", "Envoyer la facture sans demander"], answer: 0, why: "Exemple : « La livraison, vous la préférez en semaine ou un samedi ? »" },
  { q: "Après votre question de conclusion, que faites-vous ?", options: ["Je me tais et je laisse le client répondre", "Je continue à parler pour combler le silence", "Je change de sujet", "Je raccroche"], answer: 0, why: "Le silence laisse le client décider." },
  { q: "Un prospect appelé à froid s’énerve et vous insulte. Vous…", options: ["Restez poli, raccrochez calmement et passez au suivant : c’est un inconnu, ce n’est pas personnel", "Lui répondez sur le même ton", "Arrêtez de prospecter pour la journée", "Le rappelez pour vous expliquer"], answer: 0, why: "Le refus vise une proposition, jamais votre personne." },
  { q: "Après un appel difficile, quelle est la bonne habitude ?", options: ["Prendre 2 à 3 minutes pour se calmer, noter l’appel, puis reprendre", "Enchaîner tout de suite l’appel suivant", "Arrêter la journée", "Raconter l’appel au client suivant"], answer: 0, why: "Le client suivant entendrait votre énervement." },
  { q: "Comment se termine chaque appel de suivi ?", options: ["Par une prochaine étape datée, notée dans le CRM", "Par « je vous laisse réfléchir »", "Par une promesse de remise", "Sans rien, le client rappellera"], answer: 0, why: "La fortune est dans le suivi : une date, une heure, une note." },
  { q: "Quel est le frein le plus fréquent chez NeoDrive, qu’il faut traiter en priorité ?", options: ["La confiance (achat à distance, marque jeune)", "La couleur", "La taille des roues", "La musique de la radio"], answer: 0, why: "Tout ce que vous dites doit construire la confiance." },
  { q: "Laquelle de ces pratiques est interdite ?", options: ["Inventer une fausse urgence ou une fausse promotion", "Poser des questions ouvertes", "Reformuler", "Fixer un rappel daté"], answer: 0, why: "La conclusion par supposition est honnête ; la pression mensongère ne l’est pas." },
];

const ZIGLAR_MODULE: Module = {
  key: "commun-psychologie-vente",
  part: "A",
  audience: "both",
  icon: "🧠",
  title: "Psychologie de la vente (Zig Ziglar, Brian Tracy)",
  summary: "Pour toute l’équipe : l’attitude, la confiance, les questions, l’écoute, les bénéfices, « je vais réfléchir », la conclusion par supposition, le suivi, et le refus qui n’est jamais personnel.",
  lessons: ZIGLAR_LESSONS,
  say: [
    "« Si je comprends bien, ce qui compte pour vous c’est… C’est bien ça ? »",
    "« Bien sûr, c’est normal de réfléchir. C’est plutôt le prix, le délai, ou le fait d’acheter à distance qui vous fait hésiter ? »",
    "« Parfait. La livraison, vous la préférez en semaine ou plutôt un samedi ? »",
    "« Vous ne prenez aucun risque : le paiement se fait par virement instantané à la livraison, quand vous l’avez vue et essayée. »",
    "« Je vous rappelle jeudi à 18 h, après que vous en ayez parlé ensemble. Ça vous va ? »",
  ],
  never: [
    "Présenter la voiture avant d’avoir compris la situation du client.",
    "Raccrocher sur un « je vais réfléchir » sans chercher la vraie raison ni fixer de rappel.",
    "Inventer une fausse urgence, un faux stock limité ou une fausse promotion.",
    "Répondre à un prospect énervé sur le même ton, ou prendre un refus pour soi.",
    "Enchaîner un appel en étant encore énervé par le précédent.",
    "Harceler un client qui a dit un « non » clair et définitif.",
  ],
  quiz: ZIGLAR_QUIZ,
};

/* ───────────────────────────── C2 : client mécontent ou conflictuel */
const CONFLIT_LESSONS: Lesson[] = [
  {
    title: "Pourquoi c’est important",
    text: [
      "Un client mécontent bien traité devient souvent un client fidèle, et il le raconte. Un client mécontent mal traité laisse un mauvais avis Google, et ce mauvais avis fait peur à des dizaines de futurs clients. Chez NeoDrive, où la confiance est le frein numéro un, chaque conflit compte.",
      "Tout le monde peut tomber sur un client en colère : le commercial (un retard), la coordinatrice commerciale (un SAV), la coordinatrice logistique (une date décalée), le commercial pros (un revendeur pressé). Ce module vous donne une méthode simple, la même pour tous.",
    ],
  },
  {
    title: "La méthode en 6 étapes : C.É.R.R.E.S.",
    list: [
      "1. Calme : vous respirez, vous baissez légèrement la voix et le rythme. Le calme est contagieux, la colère aussi.",
      "2. Écouter sans interrompre : le client vide son sac jusqu’au bout. Tant qu’il n’a pas fini, il n’entend rien. Vous notez les faits pendant qu’il parle.",
      "3. Reformuler : « Si je comprends bien, la livraison était prévue jeudi, personne ne vous a prévenu du changement, et vous avez pris votre journée pour rien. C’est bien ça ? »",
      "4. Reconnaître : « Je comprends que ce soit très agaçant. À votre place, je serais aussi mécontent. » Reconnaître le ressenti, ce n’est pas reconnaître une faute juridique : c’est montrer qu’on a entendu.",
      "5. Engager une étape concrète : ce que vous allez faire, et QUAND. « Je vérifie avec le transporteur et je vous rappelle aujourd’hui avant 17 h. »",
      "6. Suivre : vous rappelez à l’heure dite, même si vous n’avez pas encore toute la réponse. Et vous notez tout dans le CRM.",
    ],
  },
  {
    title: "Ce qu’on ne fait jamais",
    list: [
      "Se disputer ou chercher à avoir raison : même si le client se trompe, gagner la discussion, c’est perdre le client.",
      "Couper la parole, soupirer, dire « calmez-vous » (ça énerve encore plus).",
      "Rejeter la faute sur un collègue, un transporteur ou le client (« c’est pas moi », « c’est le livreur »). Pour le client, nous sommes NeoDrive, une seule équipe.",
      "Promettre ce qu’on ne maîtrise pas : une date ferme, un remboursement, un geste commercial, une réparation gratuite. Ces décisions appartiennent au fondateur.",
      "Répondre par écrit à chaud : un message écrit en colère reste. Si le client écrit, on l’appelle.",
      "Dire « pardon » : on dit « je suis désolé pour ce désagrément » ou « je comprends ».",
    ],
  },
  {
    title: "Les mots qui calment",
    list: [
      "« Je vous écoute. »",
      "« Je comprends, c’est normal d’être agacé dans cette situation. »",
      "« Merci de me l’avoir dit directement : ça me permet d’agir. »",
      "« Voici ce que je vais faire, et voici quand je vous rappelle. »",
      "« Je m’en occupe personnellement. »",
      "Utilisez le prénom ou « Monsieur / Madame » + nom : le client redevient une personne, pas un dossier.",
    ],
  },
  {
    title: "Script 1 : une livraison décalée",
    list: [
      "Client : « C’est inadmissible, on m’avait dit mardi, et maintenant vous me dites la semaine prochaine ! J’ai posé ma journée ! »",
      "Vous : (vous le laissez finir) « Je vous écoute, Monsieur Martin. »",
      "Client : « … et personne ne m’a prévenu avant hier soir ! »",
      "Vous : « Si je comprends bien, la livraison était annoncée mardi, vous avez posé votre journée, et le changement vous a été annoncé trop tard. C’est bien ça ? » — « Oui. »",
      "Vous : « Je comprends tout à fait que ce soit agaçant, je serais aussi mécontent à votre place. Je vérifie maintenant avec le transporteur le premier créneau possible, et je vous rappelle aujourd’hui avant 17 h avec une date. Ça vous va ? »",
      "Puis : vous rappelez avant 17 h, même si le transporteur n’a pas encore répondu (« je n’ai pas encore la confirmation, je relance et je vous rappelle demain à 10 h »). Le client se calme quand il voit qu’on tient parole.",
    ],
  },
  {
    title: "Script 2 : un problème après la livraison",
    list: [
      "Cliente : « La voiture ne charge plus depuis hier, je l’ai payée il y a deux semaines, c’est une honte ! »",
      "Vous : « Je suis désolé pour ce désagrément, Madame Petit. Je vais vous aider. Pour bien comprendre : quand vous branchez, est-ce qu’un voyant s’allume au tableau de bord ? »",
      "On applique le module SAV : questions une par une, photo ou courte vidéo, ticket sur la page SAV, référence donnée à la cliente.",
      "Vous : « Votre voiture est garantie 2 ans. J’ouvre le dossier maintenant, je transmets au technicien, et je vous rappelle demain avant midi pour vous dire la suite : diagnostic à distance, pièce envoyée, ou technicien qui se déplace. »",
      "On ne promet pas une solution précise avant le diagnostic : c’est le fondateur qui décide de la prise en charge.",
    ],
  },
  {
    title: "Script 3 : la menace (avis négatif, avocat, « arnaque »)",
    list: [
      "Client : « Si ce n’est pas réglé, je mets un avis sur Google et je dis partout que c’est une arnaque ! »",
      "Vous ne répondez ni par la peur ni par la menace : « Je comprends que vous soyez à bout. Mon objectif, c’est de régler votre problème, pas de discuter d’un avis. Voici ce que je fais tout de suite… »",
      "On revient toujours aux faits et à la prochaine étape. On ne demande jamais à un client de retirer un avis en échange de quelque chose.",
      "Si le client parle d’avocat, de plainte, de remboursement, ou insulte : on reste poli, on note mot pour mot, et on transmet tout de suite au fondateur.",
    ],
  },
  {
    title: "Quand passer la main au fondateur",
    text: ["Vous transmettez à Mansour le jour même, avec une note claire (qui, quoi, depuis quand, ce qui a déjà été fait, ce que le client demande) quand :"],
    list: [
      "le client demande un remboursement, une annulation, un geste commercial ou une prise en charge ;",
      "il parle d’avocat, de plainte, d’association de consommateurs ou de médias ;",
      "il y a un souci de sécurité (freins, fumée, batterie abîmée) ;",
      "le conflit dure depuis plus d’un échange sans solution ;",
      "vous ne savez pas quoi répondre : mieux vaut dire « je vérifie et je vous rappelle à 15 h » qu’inventer.",
      "Phrase au client : « Je transmets votre dossier à notre responsable, qui vous rappelle personnellement. Vous serez joignable plutôt le matin ou l’après-midi ? »",
    ],
  },
  {
    title: "Après l’appel : vous aussi, vous avez le droit de souffler",
    list: [
      "Notez tout dans le CRM tout de suite : faits, mots du client, promesse faite, heure du rappel.",
      "Prenez 2 à 3 minutes avant l’appel suivant : marcher, boire de l’eau, respirer.",
      "Ce n’est pas contre vous : le client est en colère contre une situation.",
      "Si un client vous insulte gravement ou de façon répétée, vous pouvez mettre fin poliment à l’appel (« Je souhaite vous aider, mais pas dans ces conditions. Je vous rappelle plus tard. ») et prévenir le fondateur.",
    ],
  },
];

const CONFLIT_QUIZ: Question[] = [
  { q: "Un client furieux commence à crier. Que faites-vous d’abord ?", options: ["Je reste calme et je le laisse finir sans l’interrompre", "Je lui dis « calmez-vous »", "Je lui coupe la parole pour expliquer", "Je raccroche"], answer: 0, why: "Tant qu’il n’a pas fini, il n’entend rien." },
  { q: "À quoi sert la reformulation ?", options: ["À montrer qu’on a compris et à vérifier les faits", "À répéter pour gagner du temps", "À corriger le client", "À rien"], answer: 0, why: "« Si je comprends bien… C’est bien ça ? »" },
  { q: "« Je comprends que ce soit agaçant » veut dire…", options: ["Qu’on reconnaît son ressenti, sans promettre ni avouer une faute", "Qu’on accepte de rembourser", "Qu’on donne raison au client sur tout", "Qu’on se moque de lui"], answer: 0, why: "Reconnaître le ressenti calme sans rien engager." },
  { q: "Quelle est la bonne fin d’un appel conflictuel ?", options: ["Une étape concrète et une heure de rappel, tenue", "« On verra »", "Une promesse de remboursement", "Un e-mail écrit à chaud"], answer: 0, why: "Le client se calme quand on tient parole." },
  { q: "Le transporteur est en retard et le client s’énerve. Vous dites…", options: ["« Je vérifie avec le transporteur et je vous rappelle avant 17 h »", "« C’est la faute du livreur, pas la nôtre »", "« Ce n’est pas mon problème »", "« Vous l’aurez demain, promis »"], answer: 0, why: "Pour le client, nous sommes une seule équipe ; et on ne promet pas une date non confirmée." },
  { q: "Un client demande un remboursement. Que faites-vous ?", options: ["Je note tout et je transmets au fondateur le jour même", "J’accepte tout de suite", "Je refuse sèchement", "Je propose une remise de moi-même"], answer: 0, why: "Remboursement, annulation, geste : c’est le fondateur qui décide." },
  { q: "Le client menace de mettre un avis négatif. Vous…", options: ["Revenez aux faits et à la prochaine étape, sans peur ni menace", "Lui offrez un cadeau s’il n’écrit rien", "Le menacez à votre tour", "Raccrochez"], answer: 0, why: "On règle le problème ; on n’achète jamais un avis." },
  { q: "Le client vous écrit un long message en colère. Le mieux est…", options: ["De l’appeler pour en parler de vive voix", "De lui répondre par écrit tout de suite, à chaud", "De ne pas répondre", "De transférer son message sur les réseaux"], answer: 0, why: "Un écrit à chaud reste ; la voix calme apaise." },
  { q: "Quel mot ne doit-on pas utiliser avec les clients ?", options: ["« Pardon »", "« Je comprends »", "« Je m’en occupe »", "« Je vous rappelle à 15 h »"], answer: 0, why: "Règle du fondateur : on dit « je suis désolé pour ce désagrément »." },
  { q: "Le client parle de freins qui fonctionnent mal. Que faites-vous ?", options: ["Il arrête d’utiliser la voiture, on ouvre un dossier et on prévient le fondateur tout de suite", "On lui dit de rouler doucement", "On attend la semaine prochaine", "On lui promet une voiture neuve"], answer: 0, why: "La sécurité passe avant tout." },
  { q: "Vous ne connaissez pas la réponse à la question du client. Vous…", options: ["Dites « je vérifie et je vous rappelle à 15 h », puis rappelez", "Inventez une réponse", "Changez de sujet", "Lui dites de chercher sur internet"], answer: 0, why: "Mieux vaut vérifier qu’inventer." },
  { q: "Un client vous insulte gravement à plusieurs reprises. Vous pouvez…", options: ["Mettre fin poliment à l’appel et prévenir le fondateur", "L’insulter aussi", "Bloquer son numéro sans rien dire", "Publier son message"], answer: 0, why: "« Je souhaite vous aider, mais pas dans ces conditions. »" },
];

const CONFLIT_MODULE: Module = {
  key: "commun-client-mecontent",
  part: "A",
  audience: "both",
  icon: "🧯",
  title: "Gérer un client mécontent ou conflictuel",
  summary: "La méthode en 6 étapes (calme, écoute, reformulation, reconnaissance, étape concrète, suivi), les mots qui calment, trois scripts et quand passer la main au fondateur.",
  lessons: CONFLIT_LESSONS,
  say: [
    "« Je vous écoute. »",
    "« Si je comprends bien, … C’est bien ça ? »",
    "« Je comprends que ce soit agaçant, je serais aussi mécontent à votre place. »",
    "« Voici ce que je fais maintenant, et je vous rappelle aujourd’hui avant 17 h. »",
    "« Je transmets votre dossier à notre responsable, qui vous rappelle personnellement. »",
  ],
  never: [
    "Se disputer, couper la parole ou dire « calmez-vous ».",
    "Rejeter la faute sur un collègue, un transporteur ou le client.",
    "Promettre une date ferme, un remboursement, un geste commercial ou une réparation gratuite.",
    "Répondre par écrit à chaud.",
    "Proposer quelque chose en échange d’un avis ou du retrait d’un avis.",
    "Dire « pardon ».",
  ],
  quiz: CONFLIT_QUIZ,
};

/* ───────────────────────────── C3 : le marché de la voiture sans permis */
const MARCHE_LESSONS: Lesson[] = [
  {
    title: "Avant tout : des ordres de grandeur",
    text: [
      "Les chiffres de ce module sont des ordres de grandeur, des chiffres approximatifs, pour que vous compreniez le marché. On ne les présente jamais au client comme des statistiques précises, et on n’invente jamais un chiffre exact (« 27 412 voitures », « 32 % des clients ») : si un client demande une statistique, on répond qu’on n’a pas le chiffre exact sous les yeux.",
    ],
  },
  {
    title: "Un marché de niche, mais solide",
    list: [
      "Ordre de grandeur : il se vend en France environ 25 000 à 30 000 voitures sans permis neuves par an (chiffres approximatifs, qui varient selon les années).",
      "C’est peu comparé aux voitures classiques, mais c’est un marché stable, avec des clients qui ont un vrai besoin : se déplacer sans permis B.",
      "La France est l’un des plus grands marchés d’Europe pour ces voitures.",
      "Le marché devient électrique : de plus en plus de modèles électriques, qui coûtent très peu à l’usage.",
      "Les prix des grandes marques ont beaucoup monté ces dernières années : c’est l’espace dans lequel NeoDrive arrive, avec une voiture neuve nettement moins chère (comparaison sourcée dans le module « Le marché de la voiture sans permis : histoire, chiffres… »).",
    ],
  },
  {
    title: "Qui achète une voiture sans permis ?",
    list: [
      "Les seniors sans permis, ou qui ne veulent plus conduire une grande voiture : ils veulent rester autonomes (courses, médecin, famille). Souvent, ce sont leurs enfants qui appellent. Ce qui compte : sécurité, simplicité, confort, chauffage.",
      "Les parents pour leurs adolescents, dès 14 ans avec le permis AM (l’ancien BSR est valable) : plus sûr qu’un scooter, au chaud et au sec, pour aller au lycée, au sport, au travail d’été. Ce qui compte : sécurité (acier), prix, coût d’usage.",
      "Les habitants des zones rurales, sans bus ni train : la voiture sans permis est la seule solution pour travailler, faire les courses, aller chez le médecin. Ce qui compte : fiabilité, autonomie, prix.",
      "Les personnes qui ont perdu leur permis (retrait, suspension, annulation) : elles doivent continuer à aller travailler. Souvent pressées. Ce qui compte : délai, prix. On ne juge jamais : on aide.",
      "D’autres profils plus rares : personnes qui n’ont jamais passé le permis, petits trajets urbains, deuxième véhicule pour un foyer, professionnels (campings, résidences, collectivités).",
    ],
  },
  {
    title: "Les saisons : quand les clients achètent",
    list: [
      "La rentrée (fin août à octobre) est forte : les parents équipent les adolescents pour le lycée.",
      "Le printemps (mars à juin) est fort aussi : beaux jours, envie de mobilité, préparation de l’été et de la rentrée suivante.",
      "Décembre et janvier sont plus calmes : fêtes, budgets serrés, froid. Certains clients veulent quand même la voiture « avant Noël » : on ne promet jamais une date avant la confirmation du transporteur.",
      "Ce que ça change pour vous : en période calme, on travaille le suivi des anciens contacts et la prospection des professionnels ; en période forte, on répond vite et on organise bien les livraisons (la logistique est sous pression).",
    ],
  },
  {
    title: "Les concurrents : les grandes marques",
    text: [
      "Vous devez connaître les concurrents, parce que le client les connaît. Les prix ci-dessous sont des fourchettes approximatives pour des voitures neuves (ils varient selon les versions et les options) : en gros de 8 000 à 18 000 € et plus chez les marques connues.",
    ],
    list: [
      "Aixam : le leader historique, très présent en concessions. Prix neufs élevés (souvent bien au-delà de 10 000 €). Notre argument : le client paie aussi la concession, le réseau et la publicité.",
      "Ligier / Microcar : autre grand nom, même logique de réseau de concessionnaires et de prix élevés.",
      "Citroën Ami — à connaître, sans la critiquer. Ses avantages : grande marque connue, réseau de concessions, électrique, design reconnaissable. Ses inconvénients pour le client : prix neuf autour de 8 000 € et plus (ou une location avec loyers, frais de mise à la route et de restitution), panneaux de carrosserie en plastique, équipement volontairement minimaliste, petit rangement. Chez NeoDrive : carrosserie et châssis en acier, équipement de série, 6 490 € livrée avec la carte grise, et la voiture appartient au client. On présente les deux colonnes, le client conclut lui-même.",
      "Fiat Topolino : proche de l’Ami dans l’esprit (petite électrique très simple), prix du même ordre ou plus. Même logique d’arguments : prix élevé pour un équipement limité.",
      "Chatenet : marque positionnée haut de gamme, avec des prix parmi les plus élevés du marché.",
      "Règle : on ne dénigre jamais une marque ni ses clients. On compare calmement, avec des faits : prix total, matériaux, équipement, paiement à la livraison.",
    ],
  },
  {
    title: "Comment se positionner face à eux",
    list: [
      "Le prix : une NeoDrive Confort livrée chez le client, carte grise comprise, revient à 6 490 €, partout en France métropolitaine. C’est nettement moins cher qu’une voiture neuve d’une grande marque.",
      "La matière : carrosserie et châssis en acier, là où plusieurs concurrents utilisent beaucoup de plastique ou d’aluminium.",
      "L’équipement : caméra de recul, Bluetooth, chauffage, toit ouvrant sur la Confort. Pas de gadgets inutiles.",
      "Le risque : chez nous, aucun acompte, paiement par virement instantané à la livraison, après avoir vu et essayé la voiture.",
      "Phrase type : « Vous avez raison de comparer. L’Ami est une bonne voiture de grande marque, mais c’est plus de 8 000 €, avec une carrosserie en plastique et un équipement simple. Chez nous, la Confort en acier, bien équipée, livrée chez vous avec la carte grise, c’est 6 490 €, et vous ne payez qu’à la livraison. »",
    ],
  },
  {
    title: "Les autres alternatives du client",
    list: [
      "Une voiture sans permis qui a déjà roulé : moins chère à l’achat, mais sans garantie, avec des frais (batterie, entretien, réparations). Avec le client, on ne dit jamais « occasion » : on parle de « vieille voiture sans permis qui a déjà beaucoup roulé » et on rappelle notre garantie de 2 ans.",
      "Le scooter pour un adolescent : moins cher, mais exposé au froid, à la pluie et aux chutes. La voiture sans permis protège.",
      "Le taxi, les proches, le transport à la demande : ça coûte, ça dépend des autres. La voiture rend l’autonomie.",
      "Repasser le permis B : long et cher, et pas toujours possible tout de suite.",
    ],
  },
  {
    title: "Ce que le marché veut dire pour chaque poste",
    list: [
      "Commercial particuliers : adapter son discours au profil (senior, parent, rural, permis perdu) dès les premières questions.",
      "Commercial pros : un garage ou un revendeur connaît les prix des grandes marques ; il comprend vite la marge possible avec NeoDrive.",
      "Coordinatrice commerciale : analyser d’où viennent les demandes, et à quelle saison, pour préparer les campagnes et les annonces.",
      "Coordinatrice logistique : anticiper les pics (rentrée, printemps) pour avoir du stock et des transporteurs disponibles au bon endroit.",
    ],
  },
];

const MARCHE_QUIZ: Question[] = [
  { q: "Combien de voitures sans permis neuves se vendent en France chaque année, en ordre de grandeur ?", options: ["Environ 25 000 à 30 000 (chiffres approximatifs)", "Environ 500", "Environ 2 millions", "Exactement 27 412"], answer: 0, why: "C’est un ordre de grandeur : on ne donne jamais de chiffre précis inventé." },
  { q: "Un client vous demande une statistique précise que vous n’avez pas. Vous…", options: ["Dites que vous n’avez pas le chiffre exact sous les yeux", "Inventez un chiffre crédible", "Donnez un pourcentage au hasard", "Changez de sujet sans répondre"], answer: 0, why: "Aucun chiffre inventé." },
  { q: "À partir de quel âge un adolescent peut-il conduire une voiture sans permis ?", options: ["14 ans, avec le permis AM (l’ancien BSR est valable)", "10 ans", "18 ans seulement", "16 ans sans aucun permis"], answer: 0, why: "Dès 14 ans avec le permis AM." },
  { q: "Quelles sont les périodes fortes de l’année ?", options: ["La rentrée et le printemps", "Décembre et janvier", "Seulement l’été", "Il n’y a pas de saison"], answer: 0, why: "Décembre et janvier sont plus calmes." },
  { q: "Quelle fourchette de prix neufs approximative chez les grandes marques ?", options: ["En gros de 8 000 à 18 000 € et plus", "500 à 1 000 €", "40 000 à 60 000 €", "Exactement 9 999 €"], answer: 0, why: "Des fourchettes approximatives, qui varient selon les versions." },
  { q: "Quels arguments utilise-t-on face à la Citroën Ami ?", options: ["Une comparaison factuelle : grande marque et réseau d’un côté ; de l’autre, prix de plus de 8 000 €, panneaux en plastique et équipement minimaliste, face à notre acier, notre équipement et 6 490 € livrée", "Elle ne roule pas", "Elle est interdite en France", "Ses clients sont mal informés"], answer: 0, why: "On compare avec des faits, sans dénigrer." },
  { q: "Combien coûte une NeoDrive Confort livrée, carte grise comprise ?", options: ["6 490 €, partout en France métropolitaine", "3 990 €", "12 000 €", "15 000 €"], answer: 0, why: "5 990 € + 350 € de livraison et préparation + 150 € de carte grise." },
  { q: "Un client a perdu son permis et doit aller travailler. Quelle attitude ?", options: ["On aide sans juger, en parlant délai et prix", "On lui fait la morale", "On refuse de lui vendre", "On lui demande pourquoi il a perdu son permis"], answer: 0, why: "On ne juge jamais : on aide." },
  { q: "Que dit-on d’une vieille voiture sans permis qui a déjà roulé ?", options: ["Moins chère à l’achat, mais sans garantie et avec des frais ; et on ne dit jamais « occasion »", "C’est toujours une arnaque", "C’est la meilleure solution", "Nous en vendons aussi"], answer: 0, why: "Nous ne vendons que du neuf, garanti 2 ans." },
  { q: "Quelle règle face aux concurrents ?", options: ["Comparer calmement avec des faits, sans dénigrer la marque ni ses clients", "Dire que leurs voitures sont dangereuses", "Inventer leurs prix", "Ne jamais en parler"], answer: 0, why: "Le client connaît les concurrents : on compare honnêtement." },
  { q: "Pour la coordinatrice logistique, que veut dire la saisonnalité ?", options: ["Anticiper les pics pour avoir stock et transporteurs au bon endroit", "Rien du tout", "Fermer en décembre", "Augmenter les prix au printemps"], answer: 0, why: "La logistique doit suivre la demande." },
];

const MARCHE_MODULE: Module = {
  key: "commun-marche",
  part: "B",
  audience: "both",
  icon: "📊",
  title: "Le marché de la voiture sans permis en France",
  summary: "Ordres de grandeur (chiffres approximatifs), les profils d’acheteurs, les saisons, les concurrents (Aixam, Ligier/Microcar, Citroën Ami, Fiat Topolino, Chatenet) et comment NeoDrive se positionne.",
  lessons: MARCHE_LESSONS,
  say: [
    "« Vous avez raison de comparer. L’Ami est une bonne voiture de grande marque, mais c’est plus de 8 000 €, avec une carrosserie en plastique et un équipement simple. Chez nous, la Confort en acier, bien équipée, livrée avec la carte grise, c’est 6 490 €. »",
    "« Dès 14 ans avec le permis AM, votre fils est au chaud, au sec et protégé par une carrosserie en acier : c’est plus sûr qu’un scooter. »",
    "« Le prix des grandes marques comprend la concession, le réseau et la publicité. Nous vendons en direct, sans intermédiaire. »",
  ],
  never: [
    "Donner une statistique précise inventée (nombre exact de ventes, pourcentage).",
    "Dénigrer une marque concurrente ou ses clients.",
    "Inventer le prix exact d’un modèle concurrent : on parle de fourchettes approximatives.",
    "Juger un client qui a perdu son permis.",
    "Dire « occasion » au client.",
  ],
  quiz: MARCHE_QUIZ,
};

/* ───────────────────────────── C4 : comment fonctionne NeoDrive */
const SYSTEME_LESSONS: Lesson[] = [
  {
    title: "Le modèle en une phrase",
    text: [
      "NeoDrive vend ses voitures en direct de la marque au particulier, sans intermédiaire, sans concession, sans revendeur entre les deux. Le client est le premier propriétaire de sa voiture neuve.",
      "C’est ce modèle qui explique tout le reste : le prix bas, la livraison à domicile, le paiement à la livraison, l’équipe joignable par téléphone.",
      "Origine : on dit toujours « NeoDrive est une marque toulousaine ». On ne parle ni de pays, ni de lieu de fabrication, ni d’importation, et on ne présente pas NeoDrive comme le fabricant de la voiture.",
    ],
  },
  {
    title: "Où sont les voitures (interne)",
    text: [
      "Les voitures neuves attendent leur livraison dans des centres logistiques partenaires. Ce vocabulaire est interne : avec un client, on ne dit jamais « entrepôt », on ne cite pas de port et on ne parle pas de conteneur. On dit simplement : « votre voiture est en préparation, nous vous appelons pour fixer le jour de livraison ».",
    ],
    list: [
      "Fos-sur-Mer (près de Marseille) : centre logistique pour le Sud.",
      "Gennevilliers (près de Paris) : le plus grand centre, pour le Nord et l’Île-de-France.",
      "Toulouse : le siège de l’entreprise, d’où partent les livraisons du Sud-Ouest.",
      "Le choix du centre de départ dépend de la région du client et du stock disponible : c’est le travail de la coordinatrice logistique.",
    ],
  },
  {
    title: "Comment la voiture arrive chez le client",
    list: [
      "Avec la remorque de l’entreprise : au maximum 2 voitures par trajet. Utile pour les livraisons proches ou pour deux clients sur le même trajet.",
      "Avec des transporteurs partenaires, comme Rabouin : camion porte-voitures, à la voiture ou en camion complet pour plusieurs clients d’une même région.",
      "Dans les deux cas, c’est un vrai transport sur plateau jusqu’à la porte du client, et la voiture lui est expliquée à la remise.",
      "Délai pour la Confort en stock : 1 à 4 semaines selon la région et la période. On ne promet jamais une date ferme avant la confirmation du transporteur.",
    ],
  },
  {
    title: "Le paiement : la règle d’or",
    list: [
      "Paiement par virement instantané à la livraison, après avoir vu et essayé la voiture.",
      "Aucun acompte, aucune avance, aucune coordonnée bancaire demandée avant.",
      "Ni espèces, ni chèque, ni carte bancaire.",
      "Le client reçoit le RIB quelques jours avant la livraison pour l’ajouter en bénéficiaire (certaines banques demandent jusqu’à 48 h) et vérifie son plafond de virement.",
      "Les clés et les documents ne sont remis qu’une fois le virement reçu et vérifié.",
      "Pour le client, c’est zéro risque : c’est notre meilleur argument contre la peur de l’arnaque.",
    ],
  },
  {
    title: "Hana, notre assistante WhatsApp",
    list: [
      "Hana est une assistante d’intelligence artificielle qui répond aux prospects sur WhatsApp, jour et nuit : prix, délais, fonctionnement, vidéos, liens utiles.",
      "Elle fait aussi le service après-vente simple (premières questions, conseils de base, ouverture d’une demande).",
      "Elle ne remplace pas l’équipe : les clients chauds, les cas compliqués et les conflits sont repris par une vraie personne. C’est l’équipe qui conclut, au téléphone.",
      "Si un client cite une réponse de Hana, on vérifie dans le CRM ce qu’elle a dit avant de répondre, pour rester cohérent.",
    ],
  },
  {
    title: "Le CRM : la mémoire de l’entreprise",
    list: [
      "Chaque client a une fiche : d’où il vient (Leboncoin, TikTok, site, Hana…), ses questions, ses appels, sa réservation, sa livraison.",
      "Un seul responsable par client : jamais deux personnes qui appellent le même client.",
      "Tout appel, tout message, toute promesse est noté. Ce qui n’est pas dans le CRM n’existe pas.",
      "Les données des clients restent dans les outils NeoDrive : aucun export, aucune capture.",
    ],
  },
  {
    title: "La carte grise : on s’en occupe",
    list: [
      "NeoDrive fait la carte grise pour le client : c’est la ligne « Carte grise » (150 € pour les nouvelles commandes). La préparation de la voiture par un technicien et l’essai routier sont dans la ligne « Livraison et préparation » (350 €).",
      "Le client n’a aucune démarche à faire. Il reçoit un certificat provisoire pour rouler en attendant la carte grise définitive, envoyée par l’administration (on ne promet pas de délai).",
      "Le dossier doit être complet (pièce d’identité, justificatif de domicile, documents signés, certificat de conformité) : c’est un point que la logistique et le support suivent de près.",
    ],
  },
  {
    title: "Le prix : 3 990 € pour faire appeler, la Confort pour équiper",
    text: [
      "Le « dès 3 990 € » de nos annonces correspond à l’Essentielle, le modèle d’entrée de gamme. C’est ce prix qui fait appeler les gens et leur fait découvrir la marque.",
      "Dans la réalité, la plupart des ventes sont des Confort à 5 990 €, la version en stock et la mieux équipée pour le prix, plus la livraison et préparation (350 €) et la carte grise (150 €) : 6 490 € partout en France métropolitaine. L’Essentielle a une batterie plus petite (jusqu’à 15 km, pour les tout petits trajets) ; la Confort va jusqu’à 70 km.",
    ],
    list: [
      "Le bon réflexe : amener la conversation vers le coût total, tôt et calmement. « Avec la livraison chez vous, la préparation et la carte grise, la Confort revient à 6 490 € tout compris, partout en France métropolitaine. »",
      "Le client ne doit jamais avoir l’impression d’une surprise : un total annoncé clairement inspire confiance.",
      "Puis on compare : même tout compris, c’est nettement moins cher qu’une voiture neuve d’une grande marque.",
      "On ne cache jamais l’Essentielle : si le client la veut, elle existe, fabriquée sur commande (délai de 6 à 8 mois environ). Mais on explique pourquoi la plupart des clients choisissent la Confort (équipement, disponibilité).",
    ],
  },
  {
    title: "Le parcours du client, de bout en bout",
    list: [
      "1. Il voit une annonce, une vidéo ou le site, et nous contacte (téléphone, Leboncoin, WhatsApp avec Hana).",
      "2. Le commercial l’appelle, découvre son besoin, présente la Confort et le total.",
      "3. Le client réserve (gratuit, sans acompte) et signe lui-même sa réservation.",
      "4. Confirmation ferme : modèle et total acceptés, présence le jour J, virement instantané prêt.",
      "5. La logistique choisit le centre de départ et le transport, puis on fixe la date avec le client.",
      "6. Livraison : vérification, prise en main, essai, puis virement instantané ; remise des clés et documents.",
      "7. Carte grise, appel de satisfaction, demande d’avis Google, SAV si besoin.",
    ],
  },
];

const SYSTEME_QUIZ: Question[] = [
  { q: "Comment NeoDrive vend-elle ses voitures ?", options: ["En direct de la marque au particulier, sans intermédiaire", "Par un réseau de concessions", "Aux enchères", "Uniquement aux garages"], answer: 0, why: "Le client est le premier propriétaire, sans intermédiaire." },
  { q: "Comment présente-t-on l’origine de NeoDrive au client ?", options: ["« NeoDrive est une marque toulousaine »", "« Fabriquée en France »", "« Nous fabriquons nos voitures »", "On cite le pays et l’usine"], answer: 0, why: "Ni pays, ni lieu de fabrication, ni importation." },
  { q: "Quel est le plus grand centre logistique ?", options: ["Gennevilliers", "Fos-sur-Mer", "Toulouse", "Lyon"], answer: 0, why: "Gennevilliers est le plus grand ; Fos pour le Sud, Toulouse au siège." },
  { q: "Un client demande où est sa voiture. Que répondez-vous ?", options: ["« Votre voiture est en préparation, nous vous appelons pour fixer le jour de livraison »", "« Elle est à l’entrepôt de Gennevilliers »", "« Elle est encore dans un conteneur »", "« Je ne sais pas »"], answer: 0, why: "Jamais « entrepôt », port ou conteneur avec un client." },
  { q: "Combien de voitures la remorque de l’entreprise peut-elle transporter au maximum ?", options: ["2", "5", "13", "1 seule, toujours"], answer: 0, why: "Au-delà, on passe par un transporteur partenaire." },
  { q: "Comment le client paie-t-il ?", options: ["Par virement instantané à la livraison, sans acompte", "Par chèque à la commande", "En espèces au livreur", "Par carte bancaire en ligne"], answer: 0, why: "Ni espèces, ni chèque, ni carte, aucun acompte." },
  { q: "Quand remet-on les clés ?", options: ["Une fois le virement reçu et vérifié", "Avant l’essai", "La veille", "Quand le client promet de payer"], answer: 0, why: "Paiement vérifié avant la remise des clés." },
  { q: "Quel est le délai de livraison de la Confort en stock ?", options: ["1 à 4 semaines selon la région et la période", "24 heures", "6 à 8 mois", "1 an"], answer: 0, why: "Sans date ferme avant la confirmation du transporteur." },
  { q: "Que fait Hana ?", options: ["Elle répond aux prospects sur WhatsApp et fait le SAV simple ; l’équipe reprend les cas chauds et compliqués", "Elle livre les voitures", "Elle encaisse les paiements", "Elle signe les réservations"], answer: 0, why: "C’est l’équipe qui conclut, au téléphone." },
  { q: "À quoi sert le « dès 3 990 € » ?", options: ["C’est le prix d’appel de l’Essentielle, qui fait appeler et découvrir la marque", "C’est le prix de toutes les versions", "C’est le prix de la Confort livrée", "C’est un faux prix"], answer: 0, why: "La plupart des ventes sont des Confort à 5 990 € + livraison et préparation + carte grise." },
  { q: "Quel est le bon réflexe sur le prix pendant l’appel ?", options: ["Amener tôt la conversation vers le coût total, clairement", "Ne jamais parler de la livraison", "Annoncer seulement 3 990 €", "Donner le total après la signature"], answer: 0, why: "Un total clair évite la surprise et inspire confiance." },
  { q: "Qui fait les démarches de carte grise ?", options: ["NeoDrive, pour le client", "Le client seul", "Le transporteur", "Le garage du client"], answer: 0, why: "Ligne « Carte grise » : le client n’a aucune démarche." },
];

const SYSTEME_MODULE: Module = {
  key: "commun-systeme",
  part: "B",
  audience: "both",
  icon: "⚙️",
  title: "Comment fonctionne NeoDrive (le système)",
  summary: "La vente directe, les centres logistiques (interne), la remorque et les transporteurs, le paiement à la livraison, Hana, le CRM, la carte grise, et le prix : de « dès 3 990 € » au coût total.",
  lessons: SYSTEME_LESSONS,
  say: [
    "« NeoDrive est une marque toulousaine. Nous vendons en direct, sans intermédiaire : vous êtes le premier propriétaire de votre voiture neuve. »",
    "« Votre voiture est en préparation. Dès que le transporteur confirme, nous vous appelons pour fixer le jour. »",
    "« Le paiement se fait par virement instantané à la livraison, après avoir vu et essayé la voiture. Aucun acompte. »",
    "« Avec la livraison chez vous et la carte grise, la Confort revient à … € tout compris. C’est nettement moins cher qu’une grande marque. »",
    "« La carte grise, on s’en occupe : vous n’avez aucune démarche à faire. »",
  ],
  never: [
    "Dire « entrepôt », citer un port ou parler de conteneur à un client.",
    "Parler d’importation, dire « fabriquée en France » ou présenter NeoDrive comme le fabricant.",
    "Demander un acompte, accepter espèces, chèque ou carte.",
    "Remettre les clés avant d’avoir vérifié le virement.",
    "Annoncer seulement 3 990 € et laisser le client découvrir le total à la fin.",
    "Promettre une date ferme avant la confirmation du transporteur.",
  ],
  quiz: SYSTEME_QUIZ,
};

/* ───────────────────────────── C5 : le produit et ses arguments */
const PRODUIT_LESSONS: Lesson[] = [
  {
    title: "L’acier : notre premier argument",
    image: { src: "/neodrive-switch/photos/confort-exterieur-avant.jpg", alt: "Vue avant réelle de la NeoDrive SWITCH Confort", caption: "Carrosserie et châssis en acier", width: 1536, height: 1152 },
    text: [
      "La NeoDrive a une carrosserie en acier et un châssis en acier. Pas de plastique, pas d’aluminium. C’est un choix volontaire, et c’est l’argument qui rassure le plus les parents et les seniors.",
    ],
    list: [
      "Sécurité : l’acier protège mieux les occupants.",
      "Fiabilité : une structure solide, qui vieillit bien.",
      "Durée de vie plus longue.",
      "Réparation plus facile et moins chère : l’acier se répare chez n’importe quel carrossier, là où une pièce en plastique se change souvent en entier.",
      "Phrase : « Elle est en acier, carrosserie et châssis. Ce n’est pas du plastique : votre fils est mieux protégé, et la voiture dure plus longtemps. »",
    ],
  },
  {
    title: "La simplicité volontaire",
    text: [
      "La NeoDrive est volontairement simple. Moins il y a de gadgets électroniques, moins il y a de pannes. C’est une philosophie, pas un manque.",
    ],
    list: [
      "Exemple : pas de fermeture centralisée. Pourquoi ? Parce que c’est une source fréquente de pannes, et que si la batterie est à plat, on peut avoir du mal à ouvrir la voiture. Avec une vraie clé, on ouvre toujours.",
      "Mais l’essentiel est là : caméra de recul, Bluetooth, chauffage, radio, toit ouvrant, assistance en côte sur la Confort. Une voiture bien équipée, sans le superflu.",
      "Phrase : « On a gardé tout ce qui sert vraiment au quotidien, et on a retiré les gadgets qui tombent en panne. »",
    ],
  },
  {
    title: "Une conception modulaire, très facile à réparer",
    text: [
      "La voiture est construite en grands modules : la batterie, le contrôleur (le « cerveau » de la voiture, qui gère le moteur et l’énergie) et le moteur. Chacun est tenu par environ 4 vis.",
    ],
    list: [
      "En cas de problème sur un module, on le change rapidement, sans démonter la moitié de la voiture.",
      "C’est ce qui rend le SAV simple, rapide et peu coûteux.",
      "Phrase : « La batterie, le cerveau et le moteur sont chacun tenus par quatre vis environ. Si un jour il y a un souci, on change la pièce et c’est réglé. »",
    ],
  },
  {
    title: "Les pannes sont rares, et on a une solution",
    list: [
      "Les pannes sont rares : conception simple, peu de composants, structure en acier.",
      "En cas de problème, trois solutions : un diagnostic à distance (questions, photos, vidéo) ; l’envoi de la pièce ; ou un technicien qui se déplace sur place.",
      "Garantie 2 ans.",
      "Pas d’entretien particulier : pas de vidange, pas de courroie. Les plaquettes de frein et les pneus se changent chez n’importe quel garage.",
      "Les pièces sont disponibles sur notre site, page « Pièces » (/pieces).",
      "Avec un client en phase de vente, on ne parle pas de « pannes » : on parle de fiabilité, de garantie et de solutions. Le vocabulaire des pannes, c’est pour le SAV.",
    ],
  },
  {
    title: "La recharge : simple comme un téléphone",
    list: [
      "Commercialement, on dit toujours : « environ 6 heures » de recharge, c’est-à-dire une nuit. Le client branche le soir, la voiture est prête le matin.",
      "Sur une prise électrique normale de la maison (220 V). Pas besoin d’installer une borne.",
      "Le coût : moins d’1 € pour une recharge complète (batterie de 3,48 kWh au tarif bleu EDF ; calcul dans le module « Le marché de la voiture sans permis »). C’est le coût d’usage le plus bas qu’on puisse imaginer pour une voiture.",
      "Sur les bornes publiques : avec un adaptateur Type 2, peu cher et disponible en ligne (on peut envoyer un lien au client). Certaines bornes ont aussi une prise 220 V classique.",
      "On n’invente jamais de chiffre précis sur la batterie (durée de vie, prix de remplacement) : « un conseiller vous précise ».",
    ],
  },
  {
    title: "Transformer chaque point en bénéfice",
    list: [
      "Acier → « Vous êtes protégé, et la voiture dure. »",
      "Pas de fermeture centralisée → « Vous ouvrez toujours votre voiture, même batterie à plat. »",
      "Modules à 4 vis → « Une réparation rapide et pas chère. »",
      "Pas d’entretien → « Pas de facture de garage tous les ans. »",
      "Recharge environ 6 heures sur prise normale → « Vous branchez le soir comme un téléphone, moins d’1 € la recharge complète. »",
      "Garantie 2 ans + technicien qui peut se déplacer → « Vous n’êtes jamais seul. »",
      "Caméra de recul + Bluetooth → « Vous vous garez sans stress et vous téléphonez en sécurité. »",
    ],
  },
  {
    title: "Dialogue type : la cliente inquiète pour la fiabilité",
    list: [
      "Cliente : « C’est pas cher, donc ça doit tomber en panne tout le temps, non ? »",
      "Vous : « C’est une très bonne question. Le prix est bas parce que nous vendons en direct, sans intermédiaire, pas parce que la voiture est fragile. Elle est en acier, carrosserie et châssis, et elle est volontairement simple : moins de gadgets, moins de pannes. »",
      "Cliente : « Et s’il y a un problème ? »",
      "Vous : « Elle est garantie 2 ans. La batterie, le moteur et le cerveau de la voiture sont chacun tenus par quatre vis environ : on fait d’abord un diagnostic à distance, et selon le cas on vous envoie la pièce ou un technicien vient sur place. Et pour les plaquettes ou les pneus, n’importe quel garage peut le faire. »",
      "Cliente : « Et la recharge ? » — Vous : « Sur une prise normale, environ 6 heures : vous branchez le soir, c’est prêt le matin, pour moins d’1 €. »",
    ],
  },
];

const PRODUIT_QUIZ: Question[] = [
  { q: "En quoi sont la carrosserie et le châssis de la NeoDrive ?", options: ["En acier", "En plastique", "En aluminium", "En fibre de carbone"], answer: 0, why: "Acier : sécurité, fiabilité, durée de vie, réparation facile et moins chère." },
  { q: "Pourquoi n’y a-t-il pas de fermeture centralisée ?", options: ["Parce que c’est une source de pannes et qu’on peut avoir du mal à ouvrir quand la batterie est à plat", "Parce qu’on a oublié", "Parce que c’est interdit", "Pour faire baisser le prix de 1 000 €"], answer: 0, why: "Simplicité volontaire : moins de gadgets, moins de pannes." },
  { q: "Quels sont les trois grands modules de la voiture ?", options: ["La batterie, le contrôleur (le « cerveau ») et le moteur", "Le volant, la radio et les sièges", "Le toit, les portes et les roues", "Le GPS, la climatisation et l’alarme"], answer: 0, why: "Chacun est tenu par environ 4 vis : très facile à réparer." },
  { q: "Que dit-on commercialement du temps de recharge ?", options: ["« Environ 6 heures », c’est-à-dire une nuit", "« 30 minutes »", "« 24 heures »", "« Ça dépend, on ne sait pas »"], answer: 0, why: "Le client branche le soir, c’est prêt le matin." },
  { q: "Combien coûte une recharge, en ordre d’idée ?", options: ["Moins d’1 € pour une recharge complète", "Environ 50 €", "Environ 20 €", "C’est gratuit partout"], answer: 0, why: "3,48 kWh × 20,01 c€/kWh (tarif bleu EDF) ≈ 0,70 €, environ 0,80 € avec les pertes." },
  { q: "Comment recharger sur une borne publique ?", options: ["Avec un adaptateur Type 2, peu cher et disponible en ligne, ou sur une prise 220 V si la borne en a une", "C’est impossible", "Il faut changer la batterie", "Avec un câble spécial vendu 2 000 €"], answer: 0, why: "On peut envoyer un lien vers l’adaptateur au client." },
  { q: "Quelle est la durée de la garantie ?", options: ["2 ans", "6 mois", "10 ans", "Aucune"], answer: 0, why: "Garantie 2 ans." },
  { q: "En cas de problème, quelles sont les solutions ?", options: ["Diagnostic à distance, envoi de la pièce, ou technicien sur place", "Le client se débrouille", "On rembourse toujours la voiture", "Le client la ramène à Toulouse"], answer: 0, why: "C’est le fondateur qui décide de la solution selon le cas." },
  { q: "Où le client change-t-il plaquettes et pneus ?", options: ["Dans n’importe quel garage", "Uniquement chez NeoDrive", "C’est impossible", "Chez un concessionnaire Aixam"], answer: 0, why: "Pas d’entretien particulier ; les pièces sont sur /pieces." },
  { q: "Un prospect demande la durée de vie exacte de la batterie. Vous…", options: ["N’inventez pas de chiffre : « un conseiller vous précise »", "Dites « 20 ans »", "Dites « 2 ans seulement »", "Donnez un chiffre au hasard"], answer: 0, why: "Aucun chiffre inventé." },
  { q: "Pendant la vente, parle-t-on de « pannes » ?", options: ["Non : on parle de fiabilité, de garantie et de solutions", "Oui, pour être honnête, on cite toutes les pannes possibles", "Oui, pour faire peur", "On dit que la voiture ne tombe jamais en panne, garanti à vie"], answer: 0, why: "Le vocabulaire des pannes, c’est pour le SAV." },
  { q: "Lequel est un bon bénéfice de la conception modulaire ?", options: ["« Une réparation rapide et pas chère »", "« Plus de gadgets »", "« Une voiture plus lourde »", "« Une voiture plus rapide »"], answer: 0, why: "On change la pièce, et c’est réglé." },
];

const PRODUIT_MODULE: Module = {
  key: "commun-produit",
  part: "B",
  audience: "both",
  icon: "🔩",
  title: "Le produit et ses arguments",
  summary: "Acier (carrosserie et châssis), simplicité volontaire, modules à 4 vis, pannes rares et solutions, garantie 2 ans, pas d’entretien, pièces sur le site, recharge environ 6 heures sur prise normale ou borne avec adaptateur Type 2.",
  lessons: PRODUIT_LESSONS,
  say: [
    "« Elle est en acier, carrosserie et châssis : vous êtes mieux protégé, et la voiture dure plus longtemps. »",
    "« On a gardé tout ce qui sert vraiment, et on a retiré les gadgets qui tombent en panne. »",
    "« La batterie, le cerveau et le moteur sont chacun tenus par quatre vis environ : une réparation rapide et pas chère. »",
    "« Vous branchez le soir sur une prise normale, environ 6 heures, et c’est prêt le matin, pour moins d’1 €. »",
    "« Elle est garantie 2 ans, et pour les plaquettes ou les pneus, n’importe quel garage peut le faire. »",
  ],
  never: [
    "Dire que la voiture est en plastique ou en aluminium.",
    "Parler de « pannes » pendant la vente.",
    "Inventer un chiffre sur la batterie (durée de vie, prix de remplacement, autonomie au-delà de ce qui est annoncé).",
    "Promettre une réparation gratuite ou un technicien sous 24 h : c’est le fondateur qui décide.",
    "Annoncer un autre temps de recharge que « environ 6 heures » pour la Confort.",
  ],
  quiz: PRODUIT_QUIZ,
};

/* ───────────────────────────── C6 : répondre aux objections */
const OBJECTIONS_LESSONS: Lesson[] = [
  {
    title: "La méthode pour toutes les objections",
    list: [
      "1. Accueillir : « C’est une très bonne question », « Je comprends ». On ne contredit jamais de front.",
      "2. Creuser : « Qu’est-ce qui vous fait dire ça ? », « Par rapport à quoi ? » L’objection cache souvent une autre question.",
      "3. Répondre avec des faits simples, et un bénéfice.",
      "4. Vérifier : « Est-ce que ça répond à votre question ? »",
      "5. Avancer : une question de conclusion ou une prochaine étape datée.",
    ],
  },
  {
    title: "« Pourquoi c’est moins cher ? »",
    text: [
      "Le client pense : « si c’est moins cher, il y a un piège ». Il faut expliquer simplement d’où vient le prix.",
    ],
    list: [
      "Réponse : « Parce qu’il n’y a pas d’intermédiaire. Vous achetez en direct de la marque : pas de concession, pas de revendeur qui prend sa marge, pas de publicité télé à plusieurs millions. Tout ça, chez les grandes marques, c’est vous qui le payez. »",
      "Puis : « La voiture est neuve, en acier, garantie 2 ans, et vous ne payez qu’à la livraison. »",
      "On ne donne jamais de prix d’achat, de marge ni de prix revendeur.",
    ],
  },
  {
    title: "« Et la qualité ? »",
    list: [
      "Réponse : « Carrosserie et châssis en acier, une conception volontairement simple : moins de gadgets, moins de pannes. Et elle est garantie 2 ans. »",
      "« Le prix bas vient de la vente directe, pas de la qualité. »",
      "Preuve : « Regardez nos vidéos de livraison et nos avis Google : ce sont de vrais clients. »",
      "Et surtout : « Vous la voyez et vous l’essayez chez vous avant de payer. Si elle ne vous plaît pas, vous ne payez pas. »",
    ],
  },
  {
    title: "« Et le service après-vente ? »",
    list: [
      "Réponse : « Garantie 2 ans. S’il y a un souci, on fait d’abord un diagnostic à distance ; selon le cas, on vous envoie la pièce ou un technicien vient sur place. »",
      "« La voiture est modulaire : la batterie, le moteur et le cerveau sont chacun tenus par quatre vis environ. C’est très simple à réparer. »",
      "« Pas d’entretien particulier : les plaquettes et les pneus, n’importe quel garage peut les faire, et nos pièces sont sur notre site. »",
    ],
  },
  {
    title: "« C’est une arnaque ? » La peur d’acheter à distance",
    text: [
      "C’est l’objection la plus importante. Le client a souvent déjà été trompé, ou connaît quelqu’un qui l’a été. On ne se vexe pas : on rassure avec des preuves.",
    ],
    list: [
      "Le paiement : « Vous ne payez rien à l’avance. Aucun acompte. Le paiement se fait par virement instantané à la livraison, quand la voiture est chez vous et que vous l’avez essayée. »",
      "Le site : « Toutes nos informations sont sur notre site. »",
      "Les vidéos : « Nous avons des vidéos de vraies livraisons chez nos clients. »",
      "Les avis : « Vous pouvez lire nos avis Google. »",
      "Une vraie personne : « Vous parlez avec moi, au téléphone, et vous pouvez nous rappeler quand vous voulez. »",
      "Ce qu’on ne propose JAMAIS : venir voir la voiture dans un magasin ou un showroom. Il n’y en a pas. On n’invente pas de point de vente : le client voit la voiture chez lui, le jour de la livraison, avant de payer.",
      "Phrase de conclusion : « Si vous voyez la voiture chez vous et que vous ne payez qu’à ce moment-là, qu’est-ce qui vous retiendrait encore ? »",
    ],
  },
  {
    title: "« Le transport, c’est trop cher »",
    text: [
      "Le client compare avec un colis livré gratuitement. Il faut lui faire voir ce qu’est vraiment une livraison de voiture, sans se justifier lourdement.",
    ],
    list: [
      "« Je comprends. Ce n’est pas un colis Amazon : c’est une voiture qu’on charge sur un plateau et qu’on remorque jusque chez vous, parfois sur des centaines de kilomètres. »",
      "« En France, le carburant coûte cher, et il faut louer et payer le matériel de transport, le chauffeur, son temps, les péages. C’est du travail et une responsabilité : on vous amène une voiture neuve, sans une rayure. »",
      "« La bonne nouvelle : la voiture, elle, ne consomme presque rien. Moins d’1 € pour une recharge complète. Le transport, vous le payez une fois ; les économies, vous les faites tous les jours. »",
      "« Et même avec la livraison et la carte grise, le total reste nettement moins cher qu’une voiture neuve d’une grande marque. »",
      "On ne promet jamais une livraison gratuite ni une remise sur le transport.",
    ],
  },
  {
    title: "Les autres objections fréquentes, en bref",
    list: [
      "« Je veux la voir avant » → « Vous la voyez et vous l’essayez chez vous, le jour de la livraison, avant de payer. Et nos vidéos montrent tout. »",
      "« C’est trop cher pour moi » → on donne le total, on rappelle le coût d’usage très faible, et on propose la simulation de financement sur la page Financement (sans promettre l’acceptation).",
      "« Je dois en parler à mon mari / ma fille » → « Bien sûr. On se rappelle jeudi à 18 h, après que vous en ayez parlé ? »",
      "« Elle vient d’où ? » → « NeoDrive est une marque toulousaine. » Puis les faits : neuve, homologuée, en acier, garantie 2 ans.",
      "« C’est long ? » → « La Confort est en stock : 1 à 4 semaines selon votre région. On vous appelle pour fixer le jour dès que le transporteur confirme. »",
    ],
  },
  {
    title: "Dialogue type : deux objections dans le même appel",
    list: [
      "Client : « 350 € de livraison et de préparation, c’est du vol ! »",
      "Vous : « Je comprends, c’est une somme. Ce n’est pas un colis : on charge votre voiture sur un plateau et on la remorque jusqu’à chez vous, avec le carburant, le chauffeur et le matériel, après environ 2 heures de préparation par un technicien. Et la voiture, elle, ne vous coûtera que moins d’1 € par recharge complète. »",
      "Client : « Et qui me dit que ce n’est pas une arnaque ? »",
      "Vous : « Vous avez raison de vous poser la question. Vous ne payez rien avant : le paiement se fait par virement instantané à la livraison, quand vous l’avez vue et essayée. Je vous envoie le lien de nos vidéos de livraison et nos avis Google ? »",
      "Client : « Oui. » — Vous : « Parfait. Et pendant que vous regardez, je vous réserve la Confort gratuitement, sans acompte : je l’envoie par SMS ou par e-mail ? »",
    ],
  },
];

const OBJECTIONS_QUIZ: Question[] = [
  { q: "« Pourquoi c’est moins cher ? » Quelle est la réponse ?", options: ["Pas d’intermédiaire : vente directe de la marque, sans concession ni revendeur ni grosse publicité", "Parce que la voiture est d’occasion", "Parce qu’il n’y a pas de garantie", "Parce que c’est une promotion"], answer: 0, why: "Le prix bas vient du modèle de vente, pas de la qualité." },
  { q: "Un client a peur de l’arnaque. Que pouvez-vous lui proposer ?", options: ["Le site, les vidéos de livraison, les avis Google, une vraie personne au téléphone, et le paiement seulement à la livraison", "Venir voir la voiture dans notre magasin", "Payer un petit acompte pour réserver", "Nous envoyer ses coordonnées bancaires"], answer: 0, why: "Il n’y a pas de magasin : on ne propose jamais de visite." },
  { q: "Un client demande à voir la voiture dans un showroom. Vous…", options: ["Expliquez qu’il la voit et l’essaie chez lui le jour de la livraison, avant de payer", "Lui donnez une adresse de magasin", "Lui dites de venir au centre logistique", "Inventez un point de vente"], answer: 0, why: "Il n’existe aucun point de vente physique." },
  { q: "« Le transport c’est trop cher. » Quel argument est juste ?", options: ["Ce n’est pas un colis : on remorque une voiture sur un plateau, avec carburant, matériel loué et chauffeur ; et la voiture consomme très peu", "La livraison est gratuite", "On vous fait une remise de 50 %", "Venez la chercher vous-même"], answer: 0, why: "On explique le vrai coût du transport, puis le coût d’usage très bas." },
  { q: "Pour la qualité, quelle preuve la plus forte ?", options: ["Le client la voit et l’essaie chez lui avant de payer", "On lui jure qu’elle est parfaite", "On lui montre une brochure", "On lui dit que tout le monde l’achète"], answer: 0, why: "Zéro risque : s’il n’est pas satisfait, il ne paie pas." },
  { q: "« Et le SAV ? » Que répondez-vous ?", options: ["Garantie 2 ans ; diagnostic à distance, pièce envoyée ou technicien sur place ; voiture modulaire facile à réparer", "Il n’y a pas de SAV", "Le client doit trouver un garage seul", "On remplace la voiture à chaque souci"], answer: 0, why: "Le SAV repose sur la simplicité de la voiture." },
  { q: "Quelle est la première étape face à une objection ?", options: ["Accueillir sans contredire : « Je comprends »", "Contredire tout de suite", "Changer de sujet", "Baisser le prix"], answer: 0, why: "Puis creuser, répondre, vérifier, avancer." },
  { q: "Un client vous demande votre marge. Vous…", options: ["Ne donnez jamais de marge, de prix d’achat ni de prix revendeur", "La donnez pour être transparent", "Inventez un chiffre", "Lui donnez le prix revendeur"], answer: 0, why: "Règle du fondateur." },
  { q: "Que dit-on de l’origine ?", options: ["« NeoDrive est une marque toulousaine »", "« Elle est fabriquée en France »", "« Elle est importée »", "« Nous la fabriquons dans notre usine »"], answer: 0, why: "Jamais d’importation, jamais « fabriquée en France », jamais NeoDrive fabricant." },
  { q: "Après avoir répondu à une objection, que faites-vous ?", options: ["Je vérifie que ça répond à la question, puis j’avance vers une conclusion ou une prochaine étape", "Je raccroche", "J’attends que le client rappelle", "Je recommence toute la présentation"], answer: 0, why: "Chaque objection traitée rapproche de la décision." },
  { q: "Le client trouve la livraison chère. Peut-on la lui offrir ?", options: ["Non : on explique le coût réel et le total, sans promettre de gratuité ni de remise", "Oui, toujours", "Oui, s’il insiste", "Oui, mais seulement le week-end"], answer: 0, why: "Aucune remise sans accord écrit du fondateur." },
];

const OBJECTIONS_MODULE: Module = {
  key: "commun-objections",
  part: "B",
  audience: "both",
  icon: "🛡️",
  title: "Répondre aux objections : prix, qualité, SAV, confiance, transport",
  summary: "La méthode en 5 temps et les réponses aux objections clés : pourquoi moins cher, la qualité, le SAV, la peur de l’arnaque (sans jamais proposer de magasin) et « le transport c’est trop cher ».",
  lessons: OBJECTIONS_LESSONS,
  say: [
    "« Il n’y a pas d’intermédiaire : vous achetez en direct de la marque, sans concession ni revendeur. »",
    "« Vous ne payez rien avant : virement instantané à la livraison, quand vous l’avez vue et essayée. »",
    "« Vous pouvez voir nos vidéos de livraison et lire nos avis Google, et vous me parlez à moi, au téléphone. »",
    "« Ce n’est pas un colis : on remorque votre voiture sur un plateau jusque chez vous. Et elle, elle ne consomme presque rien. »",
    "« Si vous voyez la voiture chez vous et que vous ne payez qu’à ce moment-là, qu’est-ce qui vous retiendrait encore ? »",
  ],
  never: [
    "Proposer de venir voir la voiture dans un magasin, un showroom ou un centre logistique : il n’y en a pas pour les clients.",
    "Donner une marge, un prix d’achat ou un prix revendeur.",
    "Promettre une livraison gratuite ou une remise sur le transport.",
    "Contredire le client de front ou se vexer quand il parle d’arnaque.",
    "Parler d’importation, dire « fabriquée en France » ou « entrepôt ».",
  ],
  quiz: OBJECTIONS_QUIZ,
};

/** Modules communs à tous les parcours (l’ordre de chaque parcours est dans PARCOURS_TRACKS). */
export const COMMUN_MODULES: Module[] = [ZIGLAR_MODULE, CONFLIT_MODULE, MARCHE_MODULE, SYSTEME_MODULE, PRODUIT_MODULE, OBJECTIONS_MODULE, ...EQUIPE_COMMUN_MODULES, ...SOCLE_MODULES];
