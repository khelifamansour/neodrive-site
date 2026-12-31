/**
 * NeoDrive Academy : modules propres au parcours « pros » (commercial professionnels et revendeurs, team_members.role = 'pros').
 * Les modules communs (vente, client mécontent, marché, système, produit, objections) sont dans lib/academy-commun.ts.
 * Sources : barème professionnel (lib/pro-pricing.ts), outil Prospection revendeurs (/prospection, lib/prospection.ts),
 * consignes du fondateur (14/12/2026). Les prix revendeurs sont INTERNES : jamais donnés à un particulier.
 */
import type { Audience, Lesson, Module, Question } from "./academy";

/* ───────────────────────────── P1 : le rôle, les cibles et l’offre */
const OFFRE_LESSONS: Lesson[] = [
  {
    title: "Votre mission",
    text: [
      "Vous développez la vente de NeoDrive aux professionnels : des entreprises qui achètent des voitures par lots pour les revendre ou les utiliser. Une vente pro, c’est souvent 3 voitures d’un coup, et un client pro satisfait recommande.",
      "Vous ne vendez pas aux particuliers : un particulier qui vous appelle est transmis au commercial particuliers, avec une note claire. Et un particulier n’entend jamais un prix revendeur.",
    ],
  },
  {
    title: "Les cibles",
    list: [
      "Les garages indépendants et multimarques : ils ont des clients, un atelier, de la place. Une voiture sans permis neuve complète leur offre.",
      "Les revendeurs de voitures sans permis indépendants (VSP) : ils connaissent le marché et les prix des grandes marques, ils comprennent vite la marge. Ceux liés à une marque concurrente sont marqués « concurrent » dans l’outil et sortent des listes : on n’insiste pas, sauf consigne du fondateur.",
      "Les marchands de voitures d’occasion (VO) : ils cherchent des produits à bonne marge pour une clientèle sans permis.",
      "Les magasins de motos, scooters et mobilité : leur clientèle (jeunes, seniors) est exactement la nôtre.",
      "Les loueurs : location courte ou longue durée de voitures sans permis.",
      "Les campings, villages de vacances, résidences et golfs : véhicules de service ou location aux vacanciers.",
      "Les collectivités (mairies, communautés de communes) : services techniques, véhicules de proximité, aide à la mobilité. Plus lent (procédures d’achat), mais de bons volumes.",
    ],
  },
  {
    title: "Où commencer : loin des centres logistiques",
    text: [
      "Commencez par les régions éloignées des centres de départ (Gennevilliers, Fos-sur-Mer, Toulouse). Pourquoi ? Parce que c’est là que le revendeur local a le plus de valeur à apporter : il a la voiture sur place, le client la voit et repart avec.",
      "Exemples : Bretagne, Normandie, Grand Est, Massif central, Alpes. Mais toute la France est ouverte.",
    ],
  },
  {
    title: "L’offre revendeur (INTERNE)",
    list: [
      "Prix revendeur : 3 990 € HT par voiture (Confort), pour un lot de 3, le lot le plus courant. Des lots plus gros ont un prix par voiture plus bas (barème de la page partenaires : lot de 9, lot de 13 en camion complet). Le fondateur valide chaque devis.",
      "Le revendeur vient chercher les voitures lui-même (enlèvement au centre logistique), ou paie le transport par notre transporteur partenaire.",
      "Conditions pro du barème : acompte à la commande et solde avant le départ du camion (contrairement aux particuliers, qui ne versent aucun acompte). Pièces détachées avec remise revendeur. Les conditions exactes (garantie, pièces) sont celles du barème et du devis validé par le fondateur.",
      "Ces prix ne sont JAMAIS donnés à un particulier, ni écrits dans un message qu’un particulier pourrait voir. Avec un particulier, on parle uniquement des prix publics (dès 3 990 €, Confort 5 990 € + livraison et préparation 350 € + carte grise 150 €).",
    ],
  },
  {
    title: "Parler marge à un chef d’entreprise",
    text: [
      "Un chef d’entreprise n’achète pas une voiture : il achète une marge et une rotation. Parlez son langage : prix d’achat, prix de revente, marge par voiture, marge sur le lot.",
    ],
    list: [
      "Un particulier qui achète en direct paie la Confort 5 990 € + 350 € de livraison et préparation + 150 € de carte grise, soit 6 490 € partout en France métropolitaine. Le revendeur peut donc la proposer au prix de revente conseillé, 5 990 € TTC, et rester compétitif, avec l’avantage d’avoir la voiture sur place.",
      "Il l’achète 3 990 € HT (4 788 € TTC) et la revend 5 990 € TTC (4 992 € HT) : environ 1 000 € HT de marge par voiture, avant ses frais (transport, préparation). C’est une belle marge pour un produit qui se vend bien.",
      "Sur 10 voitures, environ 1 000 € HT de marge chacune, c’est environ 10 000 € HT avant ses frais. Sur un lot de 3, c’est environ 3 000 € HT pour démarrer.",
      "Et face aux grandes marques, son client paie nettement moins cher : c’est un produit facile à vendre.",
      "Calculez toujours avec lui, à voix haute, avec SES chiffres (ses frais, son prix de revente). Ne promettez jamais un volume de ventes.",
    ],
  },
  {
    title: "Les arguments produit pour un pro",
    list: [
      "Acier (carrosserie et châssis) : moins de retours, client rassuré, réparations simples en atelier.",
      "Modulaire : batterie, contrôleur et moteur tenus par environ 4 vis chacun. Un garage répare en quelques minutes.",
      "Pas de fermeture centralisée ni de gadgets fragiles : moins de SAV pour lui.",
      "Recharge sur prise normale : pas de borne à installer chez son client.",
      "Une marque toulousaine, joignable par téléphone, avec une équipe réactive.",
      "Les mêmes règles de vocabulaire que pour les particuliers : pas d’importation, pas de « fabriquée en France », NeoDrive n’est pas présentée comme le fabricant.",
    ],
  },  {
    title: "Ce qui compte pour un revendeur (consignes du fondateur, 15/12/2026)",
    text: [
      "En France, le cadre légal est exigeant : un professionnel qui revend une voiture doit à son client la garantie légale de conformité et la garantie des vices cachés. Avant la marge, un revendeur se demande donc : « Est-ce fiable ? Est-ce que je trouverai les pièces ? Est-ce que je serai soutenu ? » Répondez d’abord à ces questions, avec des faits.",
    ],
    list: [
      "La fiabilité et la simplicité : structure et carrosserie en acier, conception modulaire (batterie, contrôleur et moteur tenus par environ 4 vis), pas de gadgets fragiles ; son atelier répare vite.",
      "Les pièces détachées : disponibles, et achetables par lots. Conditions de la page /devenir-partenaire : pièces défectueuses à −50 % pendant 2 ans, toutes les autres pièces à −40 %. Le revendeur peut commander un stock de pièces livré avec ses voitures, ou un envoi rapide depuis son espace pro (/pro/pieces). Le catalogue public des pièces est sur /pieces. Les conditions exactes sont celles du devis validé par le fondateur (côté logistique : module « Les pièces détachées »).",
      "Les livraisons par lot : enlèvement gratuit à notre dépôt (centre logistique de Gennevilliers), ou livraison par notre transporteur partenaire, à sa charge (page /devenir-partenaire, catalogue /catalogue-pro).",
      "La marge : notre prix d’achat revendeur est bas, ce qui lui laisse une marge confortable (calculez-la avec lui, avec ses chiffres : voir « Parler marge à un chef d’entreprise »). Le volume : on commence par un lot de 3, puis il recommande quand il vend.",
      "La vente : nous pouvons le former à notre méthode Leboncoin (beaucoup d’annonces locales, une par ville de son secteur) pour faire venir des clients.",
      "Le besoin : la voiture sans permis répond à un vrai problème de mobilité du quotidien, pour des trajets courts : adolescents dès 14 ans avec le permis AM, seniors, habitants des zones sans transports, personnes privées de permis. Beaucoup de gens en France en ont besoin.",
      "Les conditions pros : acompte de 30 % à la commande (jamais pour un particulier). Les prix revendeurs ne sont jamais donnés à un particulier.",
      "À éviter en prospection : les revendeurs liés à une marque concurrente (Aixam, Ligier, Microcar, Chatenet, Voltango, etc.) ; l’outil /prospection les marque « concurrent » et les retire des listes (lib/prospection.ts). On ne les démarche pas et on ne critique jamais leur marque.",
    ],
  },
  {
    title: "Script du premier appel à un revendeur",
    list: [
      "Vous : « Bonjour, c’est [votre prénom] de NeoDrive, une marque toulousaine de voitures sans permis électriques neuves. Je souhaiterais parler au gérant, s’il vous plaît. »",
      "Gérant : « C’est moi. »",
      "Vous : « Je serai bref. Nous ouvrons notre réseau de revendeurs et nous cherchons un partenaire dans votre secteur. Vos clients vous demandent parfois une voiture sans permis ? » (Vous écoutez.)",
      "Vous : « Je sais ce qui compte pour un professionnel : la fiabilité et les pièces. La voiture est en acier, très simple et modulaire : batterie, cerveau et moteur tenus par environ 4 vis, votre atelier la répare vite. Les pièces sont disponibles, vous pouvez en prendre un stock avec vos voitures, avec une remise revendeur. »",
      "Vous : « Côté marge, notre prix d’achat est bas : vous la revendez au prix du marché dans votre région en gardant une belle marge. On commence par un lot de 3, que vous venez chercher gratuitement à notre dépôt ou que notre transporteur vous livre. Et on peut vous former à notre méthode d’annonces Leboncoin pour faire venir les clients. »",
      "Vous : « Je vous envoie notre catalogue partenaires par e-mail, et on se rappelle jeudi pour faire le calcul de marge ensemble ? »",
      "Après l’appel : résultat et prochaine action dans /prospection.",
    ],
  },
];

const OFFRE_QUIZ: Question[] = [
  { q: "Par où commencer la prospection ?", options: ["Les régions éloignées des centres logistiques, où avoir la voiture sur place compte le plus", "Uniquement autour de Toulouse", "Uniquement Paris", "Les pays étrangers"], answer: 0, why: "Le revendeur local y a le plus de valeur à apporter." },
  { q: "Quel est le prix revendeur pour un lot de 3 Confort ?", options: ["3 990 € HT par voiture", "5 990 € TTC", "6 490 € TTC", "1 000 € HT"], answer: 0, why: "Des lots plus gros ont un prix par voiture plus bas ; le fondateur valide chaque devis." },
  { q: "Un particulier vous demande le prix revendeur. Vous…", options: ["Ne le donnez jamais, et le transmettez au commercial particuliers", "Le lui donnez s’il est gentil", "Lui faites le prix revendeur s’il achète 2 voitures", "Le publiez sur Leboncoin"], answer: 0, why: "Les prix revendeurs sont internes, jamais pour un particulier." },
  { q: "À quel prix la Confort arrive-t-elle chez le client final en direct, en France métropolitaine ?", options: ["6 490 €, partout", "3 990 €", "12 000 €", "5 990 €"], answer: 0, why: "5 990 € + 350 € de livraison et préparation + 150 € de carte grise." },
  { q: "Un revendeur fait environ 1 000 € HT de marge par voiture, avant ses frais, sur 10 voitures. Combien cela fait-il ?", options: ["Environ 10 000 € HT", "1 000 € HT", "100 000 € HT", "3 990 € HT"], answer: 0, why: "10 × 1 000 € = 10 000 €. Achat 3 990 € HT, revente 5 990 € TTC, soit 4 992 € HT." },
  { q: "Comment le revendeur récupère-t-il les voitures ?", options: ["Il vient les chercher lui-même, ou paie le transport par notre transporteur", "On les livre gratuitement partout", "Par la poste", "Il doit aller à l’usine"], answer: 0, why: "Enlèvement au centre logistique ou transport payé par le partenaire." },
  { q: "Quel est le langage d’un chef d’entreprise ?", options: ["Prix d’achat, prix de revente, marge par voiture et sur le lot", "Les couleurs de la voiture", "La musique de la radio", "La météo"], answer: 0, why: "Il achète une marge et une rotation." },
  { q: "Un revendeur lié en exclusivité à une marque concurrente apparaît marqué « concurrent ». Vous…", options: ["N’insistez pas, sauf consigne du fondateur", "L’appelez dix fois", "Critiquez sa marque", "Lui envoyez nos prix publics"], answer: 0, why: "L’outil les sort des listes." },
  { q: "Peut-on promettre un volume de ventes au revendeur ?", options: ["Non, jamais", "Oui, 50 par an", "Oui, s’il commande 13 voitures", "Oui, par écrit"], answer: 0, why: "On calcule avec ses chiffres, on ne promet pas de résultat." },
  { q: "Les conditions de paiement pro sont-elles les mêmes que pour un particulier ?", options: ["Non : pour les pros, acompte à la commande et solde avant le départ du camion, selon le barème et le devis validé", "Oui, virement à la livraison sans acompte", "Paiement en espèces", "Paiement après revente"], answer: 0, why: "La règle « aucun acompte » concerne les particuliers." },
  { q: "Qui valide chaque devis pro ?", options: ["Le fondateur", "Le revendeur", "Le transporteur", "Personne"], answer: 0, why: "Aucun devis ni remise sans validation du fondateur." },
  { q: "Qu’est-ce qu’un revendeur regarde en premier, avant la marge ?", options: ["La fiabilité du produit et la disponibilité des pièces, car il doit les garanties légales à ses clients", "La couleur du logo", "Le nombre de nos annonces", "Rien, seulement le prix"], answer: 0, why: "En France, le cadre légal et les garanties sont exigeants." },
  { q: "Que dit-on à un revendeur sur les pièces détachées ?", options: ["Elles sont disponibles, achetables par lots ou en stock avec ses voitures, avec une remise revendeur (−50 % sur les pièces défectueuses pendant 2 ans, −40 % sur les autres)", "Il n’y a pas de pièces", "Il doit les chercher lui-même ailleurs", "Elles sont gratuites à vie"], answer: 0, why: "Conditions de la page /devenir-partenaire ; le devis validé par le fondateur fait foi." },
  { q: "Comment le revendeur reçoit-il son lot ?", options: ["Enlèvement gratuit à notre dépôt, ou livraison par notre transporteur à sa charge", "Livraison gratuite partout", "Par la poste", "Il doit aller chez le fabricant"], answer: 0, why: "Page /devenir-partenaire et catalogue /catalogue-pro." },
  { q: "Quel service pouvez-vous proposer pour l’aider à vendre ?", options: ["Le former à notre méthode d’annonces Leboncoin locales", "Lui donner nos clients particuliers", "Baisser nos prix publics", "Lui promettre 20 ventes par mois"], answer: 0, why: "On aide à vendre, on ne promet jamais de volume." },
  { q: "Un garage est concessionnaire Aixam. Vous…", options: ["Ne le démarchez pas : l’outil le marque « concurrent » et le retire des listes", "L’appelez pour critiquer Aixam", "Lui envoyez nos prix revendeurs quand même", "Insistez jusqu’à ce qu’il accepte"], answer: 0, why: "Aixam, Ligier, Microcar, Chatenet, Voltango… sont filtrés par /prospection." },
];

const OFFRE_MODULE: Module = {
  key: "pros-offre",
  audience: "pros",
  icon: "🏢",
  title: "Vendre aux professionnels : les cibles, l’offre et la marge",
  summary: "Votre mission, les cibles (garages, revendeurs VSP, marchands VO, loueurs, campings, collectivités), commencer loin des centres, l’offre revendeur interne (3 990 € HT, lots de 3), parler marge, ce qui compte pour un revendeur (fiabilité, pièces, livraisons par lot, formation Leboncoin) et le script du premier appel.",
  lessons: OFFRE_LESSONS,
  say: [
    "« Un particulier qui achète en direct paie la voiture 6 490 € livrée. Vous, vous l’avez sur place et vous la vendez 5 990 €. »",
    "« Avec environ 1 000 € HT de marge par voiture avant vos frais, sur 10 voitures, c’est environ 10 000 € HT. »",
    "« On démarre avec un petit lot de 3 pour que vous testiez votre marché. »",
    "« Votre client paie nettement moins cher qu’une grande marque : c’est un produit facile à vendre. »",
  ],
  never: [
    "Donner un prix revendeur à un particulier, ou l’écrire dans un message public.",
    "Promettre un volume de ventes ou une exclusivité sans accord du fondateur.",
    "Faire une remise ou envoyer un devis sans validation du fondateur.",
    "Parler d’importation, dire « fabriquée en France » ou présenter NeoDrive comme le fabricant.",
    "Garder pour soi un particulier qui appelle : il va au commercial particuliers.",
  ],
  quiz: OFFRE_QUIZ,
};

/* ───────────────────────────── P2 : la prospection (listes, appel à froid) */
const PROSPECTION_LESSONS: Lesson[] = [
  {
    title: "Construire ses listes",
    list: [
      "Google Maps : chercher « garage », « voiture sans permis », « moto scooter », « camping », « location voiture » ville par ville, dans les régions éloignées. Noter le nom, le téléphone, la ville, la note et le nombre d’avis.",
      "Leboncoin : les pages des vendeurs professionnels (garages et marchands qui publient beaucoup d’annonces) sont de très bons prospects.",
      "Les annuaires professionnels (pages jaunes, annuaires de campings, sites des collectivités).",
      "Tout prospect va dans l’outil « Prospection revendeurs » (/prospection) : on n’a jamais de liste sur un fichier personnel.",
      "Priorité : les petites structures qui décident vite (garage indépendant, magasin de scooters, marchand VO), avec une bonne note et pas contactées récemment.",
    ],
  },
  {
    title: "Préparer l’appel en 30 secondes",
    list: [
      "Que vend-il ? (garage, scooters, VO, camping…)",
      "Où est-il ? Rappel : une Confort livrée en direct coûte 6 490 € au particulier, partout en France métropolitaine.",
      "Qui décider ? En général le gérant : demandez-le par son prénom si vous l’avez.",
      "Quel est mon objectif ? Pas vendre au premier appel : obtenir un intérêt, envoyer le catalogue, fixer un rappel.",
    ],
  },
  {
    title: "Script d’appel à froid",
    list: [
      "Vous : « Bonjour, c’est [votre prénom] de NeoDrive, une marque toulousaine de voitures sans permis électriques. Je souhaiterais parler au gérant, s’il vous plaît. »",
      "Gérant : « C’est moi, c’est pour quoi ? »",
      "Vous : « Je serai bref. Nous cherchons un partenaire dans votre secteur pour revendre nos voitures sans permis neuves. Aujourd’hui, vos clients qui en veulent une paient 10 000 € et plus chez les grandes marques. Vous, vous pourriez la proposer autour de 6 000 €, avec une belle marge. Vous vendez déjà des voitures sans permis, ou c’est un marché que vous ne touchez pas encore ? »",
      "(Vous écoutez. Une question à la fois.)",
      "Vous : « Combien de clients vous demandent une voiture sans permis dans l’année, à peu près ? » — « Comment vous faites aujourd’hui quand on vous en demande une ? »",
      "Vous : « Concrètement, vous l’achetez 3 990 € HT par lot de 3, vous la revendez autour de 6 000 €. Même après vos frais, il vous reste une belle marge par voiture. Je vous envoie notre catalogue revendeurs par e-mail, et on se rappelle jeudi pour en parler ? »",
      "Conclusion : un e-mail confirmé, un rappel daté, noté dans /prospection.",
    ],
  },
  {
    title: "Les réponses aux objections des pros",
    list: [
      "« Je n’ai pas le temps » → « Je comprends, je vous prends 30 secondes : je vous envoie le catalogue et je vous rappelle quand ça vous arrange. Plutôt le matin ou l’après-midi ? »",
      "« Je ne connais pas la marque » → « C’est normal, nous vendons surtout en direct aux particuliers. Nos vidéos de livraison et nos avis Google sont en ligne, et vous pouvez commencer par un petit lot de 3. »",
      "« Et si je ne les vends pas ? » → « C’est pour ça qu’on commence petit. Un particulier la paie 6 490 € livrée en direct : à 5 990 €, vous êtes moins cher et vous l’avez sur place. »",
      "« Et le SAV ? » → « Voiture en acier, modulaire : batterie, cerveau et moteur tenus par quatre vis environ. Votre atelier la répare en quelques minutes, et les pièces sont disponibles avec une remise revendeur. »",
      "« C’est fabriqué où ? » → « NeoDrive est une marque toulousaine. » Puis les faits : neuve, homologuée, en acier.",
      "« Je travaille déjà avec Aixam / Ligier » → on respecte, on n’insiste pas, on note « concurrent ».",
    ],
  },
  {
    title: "Le refus, en prospection",
    list: [
      "Vous aurez beaucoup de « non » : c’est normal en appel à froid. Un gérant pressé ou désagréable est un inconnu qui ne vous connaît pas : ce n’est pas personnel.",
      "Vous remerciez, vous notez « pas intéressé » dans l’outil, et vous passez au suivant.",
      "Après un appel difficile, 2 à 3 minutes de pause, puis vous reprenez.",
      "Comptez vos appels de la journée : c’est la régularité qui fait les résultats.",
    ],
  },  {
    title: "La stratégie revendeurs NeoDrive (expérience du fondateur)",
    text: [
      "Tous les professionnels ne se valent pas. Le fondateur a appelé beaucoup de revendeurs : voici où vous avez le plus de chances, et comment choisir. Dans l’outil /prospection, chaque prospect a une catégorie (moto-scooter, réseau franchise, VO, multimarque, VSP multimarque, camping, location, marchand).",
    ],
    list: [
      "1. Les revendeurs spécialisés en voitures sans permis (catégorie « VSP multimarque ») : priorité basse, approche prudente. Ils sont souvent fermés, surtout ceux qui vendent des modèles thermiques ; ils sont habitués à une ou deux marques, et l’électrique comme les marques récentes ont parfois mauvaise réputation chez eux. On reste poli et factuel, on n’insiste pas.",
      "2. Les petits magasins de mobilité (vélos, trottinettes et scooters électriques, mobilité douce ; catégorie « moto-scooter ») : cible intéressante. Leurs clients cherchent déjà une solution électrique, et le gérant comprend l’électrique.",
      "3. Les garages traditionnels, surtout multimarques (catégories « multimarque », « VO », « marchand ») : ça dépend, au cas par cas. Un garage dynamique qui cherche un nouveau produit peut devenir un excellent revendeur.",
      "Les critères de choix : de bons avis Google ; une entreprise solide, qui existe depuis longtemps ; et surtout un gérant motivé, qui a envie de développer la voiture sans permis. Un gérant enthousiaste vaut mieux qu’un grand garage indifférent.",
      "Les régions à viser en premier (indiquées par le fondateur d’après nos ventes) : la Bretagne (secteur de Brest), l’Alsace (Strasbourg), l’Occitanie et la Nouvelle-Aquitaine (proches de Toulouse), la région PACA (Toulon, Marseille) et la Normandie.",
      "La méthode : des appels réguliers (repère : environ 50 par jour), des e-mails de présentation et de relance depuis /prospection, un suivi sur plusieurs semaines ; pour une proposition sérieuse à un prospect très intéressé, un courrier recommandé peut montrer que l’offre est formelle (avec l’accord du fondateur).",
      "Le repère de résultat : environ 3 comptes revendeurs ouverts par mois. C’est un repère pour vous situer, pas un quota imposé.",
      "Les conditions pros : un professionnel verse un acompte de 30 % à la commande (ce n’est jamais le cas pour un particulier). Les prix revendeurs ne sont jamais donnés à un particulier ni écrits dans un message public.",
      "Exercice : écrivez votre propre stratégie dans « ✍️ Ma stratégie pros » (catégories, critères, régions, méthode de la semaine) et faites-la corriger par l’IA.",
    ],
  },
];

const PROSPECTION_QUIZ: Question[] = [
  { q: "Où trouver des prospects pros ?", options: ["Google Maps, pages pro de Leboncoin, annuaires professionnels", "Dans la liste des clients particuliers", "Sur un fichier acheté sans vérification", "Nulle part, ils appellent seuls"], answer: 0, why: "Et tout prospect va dans l’outil /prospection." },
  { q: "Où sont rangés les prospects ?", options: ["Dans l’outil « Prospection revendeurs » (/prospection)", "Sur un fichier Excel personnel", "Dans le téléphone personnel", "Sur un carnet"], answer: 0, why: "Jamais de liste sur un fichier personnel." },
  { q: "Quel est l’objectif d’un premier appel à froid ?", options: ["Obtenir un intérêt, envoyer le catalogue et fixer un rappel daté", "Vendre 13 voitures tout de suite", "Donner tous les prix par téléphone", "Raconter l’histoire de l’entreprise pendant 20 minutes"], answer: 0, why: "Une vente pro se construit en plusieurs contacts." },
  { q: "À qui demande-t-on à parler ?", options: ["Au gérant, le décideur", "Au premier mécanicien venu", "Au client du garage", "À personne"], answer: 0, why: "C’est lui qui décide d’acheter un lot." },
  { q: "Le gérant dit « je n’ai pas le temps ». Vous…", options: ["Proposez d’envoyer le catalogue et un rappel au moment qui l’arrange", "Insistez pendant 10 minutes", "Raccrochez sans rien proposer", "Le rappelez 5 minutes après"], answer: 0, why: "Respecter son temps, c’est gagner sa confiance." },
  { q: "« Et si je ne les vends pas ? » Votre réponse…", options: ["On commence petit (lot de 3), et dans sa région il est moins cher que le direct en ayant la voiture sur place", "On reprend les voitures sans condition", "On lui promet 20 ventes par mois", "On lui fait un prix à 2 000 €"], answer: 0, why: "Aucune promesse de reprise ni de volume." },
  { q: "Un gérant travaille déjà avec Aixam. Vous…", options: ["Respectez, n’insistez pas, notez « concurrent »", "Critiquez Aixam", "Le harcelez", "Lui donnez nos prix d’achat usine"], answer: 0, why: "On ne dénigre jamais un concurrent." },
  { q: "Un gérant vous raccroche au nez. Vous…", options: ["Notez le résultat, faites une courte pause si besoin, et passez au suivant", "Le rappelez pour lui dire ce que vous pensez", "Arrêtez la journée", "Écrivez un avis négatif sur son garage"], answer: 0, why: "Le refus n’est pas personnel." },
  { q: "Comment présenter l’origine de NeoDrive à un pro ?", options: ["« Une marque toulousaine »", "« Importée de l’étranger »", "« Fabriquée en France »", "« Nous sommes le fabricant »"], answer: 0, why: "Mêmes règles de vocabulaire que pour les particuliers." },
  { q: "Quel argument SAV parle le plus à un garage ?", options: ["Les modules tenus par environ 4 vis : son atelier répare en quelques minutes", "La couleur des sièges", "La radio Bluetooth", "Le toit ouvrant"], answer: 0, why: "Un pro pense à son temps d’atelier." },
  { q: "Quelle catégorie de prospects est la plus intéressante selon l’expérience du fondateur ?", options: ["Les petits magasins de mobilité électrique (vélos, trottinettes, scooters)", "Les revendeurs spécialisés en voitures sans permis thermiques", "Les particuliers", "Les concessions d’une grande marque"], answer: 0, why: "Les revendeurs VSP purs sont souvent fermés : priorité basse ; les garages multimarques, au cas par cas." },
  { q: "Quel est le critère le plus important pour choisir un revendeur ?", options: ["Un gérant motivé qui veut développer la voiture sans permis (avec de bons avis et une entreprise solide)", "La taille du parking", "Le prix de ses voitures", "Qu’il vende déjà des modèles thermiques"], answer: 0, why: "Un gérant enthousiaste vaut mieux qu’un grand garage indifférent." },
  { q: "Combien de comptes revendeurs ouverts par mois sert de repère ?", options: ["Environ 3, comme repère et non comme quota imposé", "50", "Aucun", "1 par an"], answer: 0, why: "Le repère d’activité : environ 50 appels par jour." },
  { q: "Un professionnel commande un lot. Quel paiement ?", options: ["Un acompte de 30 % à la commande", "Aucun acompte, comme un particulier", "100 % en espèces", "Rien avant un an"], answer: 0, why: "L’acompte de 30 % concerne les pros ; un particulier ne verse jamais d’acompte." },
];

const PROSPECTION_MODULE: Module = {
  key: "pros-prospection",
  audience: "pros",
  icon: "📞",
  title: "Prospecter les professionnels : listes et appel à froid",
  summary: "Construire ses listes (Google Maps, pages pro Leboncoin, annuaires), préparer l’appel, le script d’appel à froid, les objections des pros et la gestion du refus.",
  lessons: PROSPECTION_LESSONS,
  say: [
    "« Bonjour, c’est … de NeoDrive, une marque toulousaine de voitures sans permis électriques. Je souhaiterais parler au gérant, s’il vous plaît. »",
    "« Vos clients paient 10 000 € et plus chez les grandes marques. Vous pourriez la proposer autour de 6 000 €, avec une belle marge. »",
    "« Je vous envoie notre catalogue revendeurs, et on se rappelle jeudi pour en parler ? »",
    "« On commence petit, avec un lot de 3, pour que vous testiez votre marché. »",
  ],
  never: [
    "Garder des listes de prospects hors de l’outil /prospection.",
    "Insister auprès d’un revendeur lié à une marque concurrente, ou dénigrer cette marque.",
    "Promettre une reprise des voitures, un volume de ventes ou une exclusivité.",
    "Répondre sèchement à un gérant désagréable.",
  ],
  quiz: PROSPECTION_QUIZ,
};

/* ───────────────────────────── P3 : le suivi, le premier lot, l’outil */
const SUIVI_LESSONS: Lesson[] = [
  {
    title: "Une vente pro prend plusieurs semaines",
    text: [
      "Un chef d’entreprise ne commande presque jamais au premier appel : il réfléchit, compare, en parle à son associé ou à son comptable. Votre force, c’est un suivi régulier, utile et poli. La plupart des ventes pro se font au troisième, quatrième ou cinquième contact.",
    ],
  },
  {
    title: "Le plan de suivi sur plusieurs semaines",
    list: [
      "Jour 0 : appel à froid. Si intérêt, e-mail avec le catalogue revendeurs et la page partenaires, le jour même.",
      "Jour 2 à 3 : rappel. « Vous avez pu regarder le catalogue ? Qu’est-ce qui vous a intéressé ? » On répond aux questions, on calcule la marge avec lui.",
      "Semaine 2 : on envoie une preuve utile (vidéo de livraison, avis Google, fiche produit) et on propose le premier lot de 3.",
      "Semaine 3 : rappel pour le devis. Le devis est préparé et validé par le fondateur avant envoi.",
      "Semaine 4 à 6 : relances espacées si besoin (une par semaine, puis toutes les deux semaines), toujours avec quelque chose de nouveau.",
      "Après un « non » clair : on note « pas intéressé » et on arrête. Un « pas maintenant » : on note une date de rappel (par exemple avant la saison du printemps ou de la rentrée).",
    ],
  },
  {
    title: "Le premier lot",
    list: [
      "Objectif : un premier lot de 3 voitures. C’est le lot le plus courant, et il permet au revendeur de tester son marché sans gros risque.",
      "On l’aide à réussir ses premières ventes : photos, arguments (acier, simplicité, recharge environ 6 heures sur prise normale), prix de revente conseillé.",
      "On l’appelle après ses premières ventes : un revendeur qui vend bien recommande vite un deuxième lot, plus gros.",
      "On ne promet jamais un délai de livraison sans l’accord de la coordinatrice logistique : la date dépend du stock et du transporteur.",
    ],
  },
  {
    title: "L’outil « Prospection revendeurs » (/prospection)",
    list: [
      "Chaque semaine, l’outil prépare votre liste de prospects (tables pro_prospects pour les entreprises, pro_prospect_actions pour l’historique de chaque action).",
      "Après chaque appel, vous enregistrez le résultat : pas de réponse, à rappeler (avec une date), intéressé, devis envoyé, pas intéressé, client. L’outil propose la prochaine action automatiquement.",
      "Les e-mails de présentation et de relance partent depuis l’outil, avec un plafond quotidien : on ne fait pas d’envoi de masse depuis sa boîte personnelle.",
      "Les prospects concurrents sont marqués et sortent des listes.",
      "Chaque note doit permettre à un collègue de reprendre le dossier : qui est le décideur, ce qui l’intéresse, ses objections, la prochaine étape.",
      "Exemple de note : « Gérant : Didier. Garage multimarque, 2 demandes VSP par mois. Intéressé par la marge, a peur du SAV. Catalogue envoyé. Rappel jeudi 10 h. »",
    ],
  },
  {
    title: "Le reporting au fondateur",
    list: [
      "Chaque semaine : nombre d’appels, d’intéressés, de devis envoyés, de lots vendus, par région.",
      "Les objections les plus fréquentes et ce qui a marché.",
      "Les devis à valider : le fondateur décide des prix et des conditions.",
      "Les idées : nouvelles cibles, régions qui répondent bien.",
    ],
  },
];

const SUIVI_QUIZ: Question[] = [
  { q: "En combien de contacts se fait souvent une vente pro ?", options: ["Plusieurs : souvent au 3e, 4e ou 5e contact", "Toujours au premier appel", "Jamais", "Seulement par e-mail"], answer: 0, why: "D’où l’importance d’un suivi régulier et utile." },
  { q: "Que faites-vous le jour même d’un appel avec intérêt ?", options: ["J’envoie le catalogue revendeurs et la page partenaires", "J’attends une semaine", "J’envoie un devis sans validation", "Rien"], answer: 0, why: "Le prospect doit recevoir l’information tant qu’il s’en souvient." },
  { q: "Quel est l’objectif du premier achat ?", options: ["Un premier lot de 3 voitures", "Un camion de 13 voitures obligatoirement", "Une seule voiture au prix public", "Une voiture gratuite"], answer: 0, why: "Le lot de 3 permet de tester sans gros risque." },
  { q: "Qui valide un devis avant envoi ?", options: ["Le fondateur", "Le prospect", "Personne", "Le transporteur"], answer: 0, why: "Le fondateur décide des prix et des conditions." },
  { q: "Un prospect dit « pas maintenant, au printemps ». Vous…", options: ["Notez une date de rappel avant le printemps dans l’outil", "Le supprimez", "Le rappelez tous les jours", "Le notez « client »"], answer: 0, why: "Un « pas maintenant » n’est pas un « non »." },
  { q: "Un prospect dit un « non » clair et définitif. Vous…", options: ["Notez « pas intéressé » et arrêtez", "Le relancez chaque semaine", "Lui envoyez 10 e-mails", "Le mettez en « intéressé »"], answer: 0, why: "On ne harcèle pas." },
  { q: "Dans quelles tables sont rangés les prospects et leurs actions ?", options: ["pro_prospects et pro_prospect_actions", "reservations et receipts", "Un fichier sur votre bureau", "team_members"], answer: 0, why: "L’outil /prospection s’appuie sur ces tables." },
  { q: "Que doit permettre une bonne note de prospect ?", options: ["À un collègue de reprendre le dossier : décideur, intérêt, objections, prochaine étape", "Rien de particulier", "De se souvenir de la couleur du garage", "De publier sur les réseaux"], answer: 0, why: "Ce qui n’est pas noté n’existe pas." },
  { q: "Un revendeur demande une date de livraison pour son lot. Vous…", options: ["Vérifiez avec la coordinatrice logistique avant de promettre quoi que ce soit", "Promettez demain", "Inventez une date", "Dites « jamais avant un an »"], answer: 0, why: "La date dépend du stock et du transporteur." },
  { q: "Comment envoie-t-on les e-mails de prospection ?", options: ["Depuis l’outil /prospection, avec un plafond quotidien", "En masse depuis sa boîte personnelle", "Par SMS à tout le monde", "On n’envoie jamais d’e-mail"], answer: 0, why: "Pas d’envoi de masse hors de l’outil." },
];

const SUIVI_MODULE: Module = {
  key: "pros-suivi",
  audience: "pros",
  icon: "📈",
  title: "Le suivi des pros, le premier lot et l’outil Prospection",
  summary: "Le plan de suivi sur plusieurs semaines, le premier lot de 3, l’outil « Prospection revendeurs » (/prospection) et le reporting au fondateur.",
  lessons: SUIVI_LESSONS,
  say: [
    "« Vous avez pu regarder le catalogue ? Qu’est-ce qui vous a le plus intéressé ? »",
    "« On fait le calcul ensemble avec vos chiffres : votre prix de revente, vos frais, votre marge. »",
    "« Je vous prépare un devis pour un premier lot de 3, et je vous l’envoie dès qu’il est validé. »",
    "« Je vous rappelle mardi à 10 h, ça vous va ? »",
  ],
  never: [
    "Envoyer un devis ou une remise sans validation du fondateur.",
    "Promettre une date de livraison sans la coordinatrice logistique.",
    "Relancer sans rien apporter de nouveau, ou relancer après un « non » clair.",
    "Laisser un prospect sans note ni prochaine action dans l’outil.",
  ],
  quiz: SUIVI_QUIZ,
};

/** Modules propres au parcours pros, dans l’ordre où ils sont définis (l’ordre du parcours est dans PARCOURS_TRACKS). */
export const PROS_MODULES: Module[] = [OFFRE_MODULE, PROSPECTION_MODULE, SUIVI_MODULE];

/** Récapitulatif du parcours pros. */
export const PROS_CHECKLISTS: { title: string; items: string[]; audience?: Audience }[] = [
  {
    title: "Chaque jour (commercial pros)",
    audience: "pros",
    items: [
      "Ma liste de la semaine est ouverte dans /prospection ; je commence par les rappels prévus aujourd’hui.",
      "Je prépare chaque appel en 30 secondes : activité, ville, prix livré en direct (6 490 €), décideur.",
      "Après chaque appel : résultat et prochaine action notés dans l’outil.",
      "Catalogue envoyé le jour même à chaque prospect intéressé.",
      "Aucun prix revendeur donné à un particulier ; les particuliers vont au commercial particuliers.",
      "Aucun devis, remise ni date de livraison sans validation (fondateur, coordinatrice logistique).",
    ],
  },
];
