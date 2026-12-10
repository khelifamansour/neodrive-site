/**
 * Plan marketing « 100 voitures par mois » (page /marketing, réservée au fondateur).
 * Contenu côté serveur uniquement : importé par app/api/marketing-plan/route.ts, jamais par une page client.
 * Chiffres internes agrégés (aucune donnée client nominative).
 */
export type PlanSection = {
  id: string;
  title: string;
  intro?: string;
  items?: string[];
  table?: { head: string[]; rows: string[][] };
  note?: string;
};

export const MARKETING_PLAN: { title: string; updated: string; summary: string; sections: PlanSection[] } = {
  title: "Plan marketing : 100 voitures par mois",
  updated: "10/12/2026",
  summary:
    "L'argent et le produit ne sont plus la limite : 30 voitures sur le parc, 60 payées qui arrivent, 100 en production, et des conditions de paiement étalées avec l'usine. **La seule limite, c'est la visibilité.** Il faut passer d'environ 43 réservations par mois à environ 180 (une réservation sur deux à peu près est livrée). Le marché est assez grand : environ 25 000 voitures sans permis neuves et 42 000 d'occasion vendues en France en 2025, soit ~67 000 ventes par an. 100 voitures par mois, c'est moins de 2 % de ce marché. La stratégie : **être vu là où les acheteurs d'occasion cherchent, rassurer avec des voitures visibles près de chez eux, et lever les deux freins concrets : le financement et le permis AM.**",
  sections: [
    {
      id: "confiance80",
      title: "0. La stratégie à 80 % de confiance",
      intro: "Hypothèse : le stock, l'argent, la livraison, la carte grise et le SAV suivent. Pour être sûr à ~80 % d'atteindre 100 voitures livrées par mois, on ne mise pas sur un canal : on construit **un portefeuille de 10 canaux indépendants, dimensionné pour ~150 voitures**. Si trois canaux échouent, on atteint quand même 100. Règles : aucun canal ne dépasse 30 % des ventes ; on ne garde que ce qui livre à moins de ~350 € de marketing par voiture (publicité et commissions) ; on réaffecte l'argent chaque semaine.",
      table: {
        head: ["Canal (à maturité, ~9-12 mois)", "Livrées par mois (plan)", "Si ça marche mal"],
        rows: [
          ["Leboncoin : 250-300 annonces, remontées, options sur les grandes villes", "25", "15"],
          ["Points d'exposition : 40 garages en dépôt-vente (~0,6 vente par point et par mois)", "25", "10"],
          ["Google Ads + pages par ville du site", "15", "6"],
          ["Meta corrigé (rappel < 1 h, reciblage, parents d'ados, 55 ans et plus)", "15", "5"],
          ["Financement en plusieurs fois et crédit (ventes débloquées sur tous les canaux)", "15", "5"],
          ["Sites d'occasion (Marketplace, La Centrale, Autoscout24, ParuVendu)", "10", "4"],
          ["TikTok du fondateur + publicité sur les vidéos qui marchent", "10", "3"],
          ["Clients ambassadeurs et parrainage", "10", "5"],
          ["Auto-écoles permis AM (50 partenaires)", "10", "3"],
          ["Clients professionnels (flottes)", "10", "2"],
          ["Radio et presse régionales (zones fortes)", "5", "0"],
          ["**Total**", "**~150**", "**~58**"],
        ],
      },
      items: [
        "**Pourquoi 80 %** : il faudrait que presque tous les canaux tombent dans la colonne « si ça marche mal » pour rester sous 100. En visant ~150, on garde une marge de 50 %. Estimation : 100 livrées par mois atteintes d'ici 12 mois ~80 % ; d'ici 6 mois ~30-35 %.",
        "**150 par mois** : ~50 % à 12 mois, ~75-80 % à 18 mois, avec 60 points d'exposition et un budget de ~50 000 € par mois.",
        "**200 par mois** : ~80 % seulement à ~24 mois. Il faut en plus les autres produits (PMR, tricycles, scooters, pick-up) vendus par les mêmes canaux, et environ 80 points d'exposition.",
        "**Le multiplicateur commun** : rappel en moins d'une heure et financement. Ils augmentent le rendement de tous les canaux à la fois, donc ils passent en premier.",
        "**Budget** : ~350 € par voiture livrée tout compris, soit ~35 000 € par mois à 100 voitures et ~70 000 € à 200, sur ~2 000 € de marge par voiture.",
      ],
      note: "Ordres de grandeur à recalibrer tous les mois avec les vrais chiffres par canal (section 9).",
    },
    {
      id: "donnees",
      title: "1. Ce que disent nos données",
      intro: "Depuis fin avril 2026 : 93 réservations (52 livrées, 26 annulées) et 1 432 contacts. Les volumes sont petits : ce sont des tendances, pas des certitudes.",
      table: {
        head: ["Canal", "Contacts", "Réservations", "Livrées", "Délai contact → réservation"],
        rows: [
          ["Leboncoin", "1 000", "11", "9", "~30 jours"],
          ["WhatsApp", "174", "7", "2", "~2,5 jours"],
          ["Pub Meta", "161", "3", "0", "~9 jours"],
          ["Téléphone direct", "33", "1", "0", "–"],
          ["TikTok", "2", "0", "0", "–"],
          ["Sans contact rattaché (site direct, ancien)", "–", "~60", "–", "–"],
        ],
      },
      items: [
        "**Le modèle qui se vend, c'est la Confort** : 80 réservations sur 93, prix moyen payé 5 873 € (5 338 € hors livraison). L'Essentielle et la Confort Plus+ ne se vendent presque pas : elles servent d'ancre de prix (« dès 3 990 € »).",
        "**Les ventes sont dispersées dans toute la France** : aucune ville n'a plus de 2 réservations. Trois zones ressortent : le Sud-Ouest (31, 33, 40, 81, 12, 47 : 19 réservations), l'Île-de-France et sa couronne (95, 77, 60 : 10), le Sud-Est (13, 34, 30 : 10). Puis l'Alsace (67) et le Nord (59).",
        "**Leboncoin est le meilleur canal pour livrer** (9 livrées), mais il est lent : un mois entre le premier contact et la réservation. **WhatsApp est le plus rapide.** **Meta n'a encore rien livré** : il faut corriger la transformation avant d'y mettre plus d'argent.",
        "**Annulations** : sans motif 10, trouvé ailleurs ou veut attendre 5, fausses réservations 4, injoignables 4, financement 7 (2 annulés + 5 bloqués), prix 1.",
      ],
      note: "Données manquantes à corriger dès maintenant (section 9) : le département des contacts (absent pour 1 397 sur 1 432), la source de chaque réservation, la date du premier rappel, la couleur.",
    },
    {
      id: "pourquoi",
      title: "2. Pourquoi les gens achètent, et ce qui les bloque",
      intro: "Les gens achètent **un prix, un look et une assurance** : la certitude de ne pas se faire avoir. Nos clients comparent avec l'occasion (3 000 à 14 000 €), pas avec le neuf des grandes marques. Le message gagnant : **une voiture neuve, garantie, au prix d'une occasion, payée seulement à la livraison.**",
      table: {
        head: ["Ce que les clients demandent (1 656 messages WhatsApp)", "Mentions", "Réponse du plan"],
        rows: [
          ["Permis, âge, permis AM", "203", "Cible n°1 : les parents d'ados de 14 ans et plus. Partenariat auto-écoles, page et vidéos « dès 14 ans avec le permis AM »"],
          ["Prix", "194", "Comparaison avec l'occasion dans chaque annonce et chaque vidéo"],
          ["SAV, garantie, pièces", "141", "Montrer le stock de pièces, la garantie écrite, les dépositaires et le réseau de réparation"],
          ["Livraison, délai", "123", "Délai annoncé et tenu, vidéos de livraisons réelles"],
          ["Financement, crédit", "100", "Un vrai partenaire de crédit (section 6) : aujourd'hui rien n'est en place"],
          ["Autonomie, batterie", "93", "Vidéo test autonomie réelle, guide batterie"],
          ["Essai", "27", "Voitures visibles près de chez eux (section 5)"],
          ["Confiance, arnaque", "24", "Avis Google, vidéos de clients, voitures exposées, paiement à la livraison"],
        ],
      },
      items: [
        "**Qui achète** : d'abord les familles pour un ado ou un jeune (lycée, apprentissage), puis les seniors et les ruraux, puis les personnes sans permis ou avec un retrait de permis.",
        "**Saisons à prévoir** : rentrée scolaire (août-septembre) et printemps pour les ados ; toute l'année pour les seniors ; janvier calme.",
      ],
    },
    {
      id: "objectif",
      title: "3. L'objectif en chiffres",
      table: {
        head: ["", "Aujourd'hui", "Objectif (mai-juin 2027)"],
        rows: [
          ["Contacts par mois", "~620", "~2 000 à 2 500"],
          ["Réservations par mois", "~43", "~180"],
          ["Part des réservations livrées", "~55 %", "~60 % (rappel rapide, paiement cadré, financement)"],
          ["Voitures livrées par mois", "~20", "~100"],
          ["Budget publicité par mois", "quelques centaines d'euros", "15 000 € puis ~30 000 €"],
          ["Coût publicité par voiture livrée", "–", "300 € maximum (sur ~2 000 € de marge)"],
        ],
      },
      note: "La croissance n'est pas linéaire. Chaque canal finit par saturer (rendement décroissant), mais la notoriété crée un effet boule de neige : réservations directes sur le site, bouche-à-oreille, voitures vues dans la rue. On mesure chaque mois et on déplace l'argent vers ce qui livre.",
    },
    {
      id: "virtuel",
      title: "4. Visibilité virtuelle : être là où l'acheteur cherche",
      table: {
        head: ["Canal", "Action", "Contacts visés par mois"],
        rows: [
          ["Leboncoin", "Passer de 80 à ~250 annonces (une par ville), remontées chaque semaine, options « à la une » sur les grandes villes", "~500"],
          ["Sites d'occasion", "Publier la Confort comme « neuve, 0 km » sur Facebook Marketplace, La Centrale, Autoscout24, ParuVendu : c'est là que nos vrais concurrents sont vendus", "~250"],
          ["Google Ads", "Recherches « voiture sans permis pas cher », « occasion », « permis AM 14 ans » ; plus des pages par ville sur le site", "~350"],
          ["Meta (Facebook, Instagram)", "Doubler seulement après correction : rappel en moins d'une heure, reciblage des visiteurs, cible parents d'ados et 55 ans et plus", "~400"],
          ["TikTok", "Compte du fondateur : une vidéo par jour (coulisses, livraisons, réponses aux doutes) ; une vidéo qui dépasse 10 000 vues est poussée en publicité 5 jours", "~200"],
          ["Site et marque", "Avis Google après chaque livraison, réservation directe", "~150"],
        ],
      },
      items: [
        "**Un message unique partout** : « Neuve au prix d'une occasion, dès 3 990 €, payée à la livraison, livrée partout en France. »",
        "**Contenu qui rassure** : chaque livraison filmée (avec accord), réponses en vidéo aux commentaires qui doutent, comparatif « occasion de 2018 à 7 000 € contre neuve à 4 990 € ».",
      ],
    },
    {
      id: "physique",
      title: "5. Visibilité physique : des voitures près de chez les clients",
      intro: "Les ventes sont trop dispersées pour un showroom fixe rentable (aucune ville n'a plus de 2 réservations). La solution : **un réseau de voitures visibles, léger et sans loyer**, d'abord dans les trois zones fortes (Sud-Ouest, Île-de-France, Sud-Est).",
      items: [
        "**Garages en dépôt-vente : ce qui a échoué devient la solution.** Les garages refusent d'acheter, mais acceptent le dépôt. C'est exactement ce qu'il faut : une Confort exposée chez eux, qui reste à NeoDrive (contrat de dépôt), avec une commission de 300 à 500 € par vente. 20 points coûtent ~20 voitures immobilisées, finançables avec le stock actuel. Objectif : 10 points en mars, 30 en juin.",
        "**Les recruter sans appels à froid** : ce sont ceux qui viennent d'eux-mêmes qui marchent. Une page « Devenez point d'exposition », une publicité Meta et Leboncoin ciblant les garagistes, et une offre simple : voiture déposée gratuitement, commission à chaque vente, aucun achat.",
        "**Clients ambassadeurs** : un client livré montre sa voiture aux acheteurs de son secteur et reçoit 150 à 200 € par vente. Une carte « voir une NeoDrive près de chez vous » sur le site (sans adresse exacte).",
        "**Journées d'essai pendant les tournées** : quand une tournée passe dans une zone, s'arrêter 2 à 3 heures sur un parking autorisé (supermarché, concession partenaire) et inviter les contacts de la zone. Ça demande de connaître leur code postal (section 9).",
        "**Voiture habillée** aux couleurs NeoDrive (rouge et blanc), garée dans des lieux de passage, et un petit flyer avec code de parrainage remis à chaque client pour ses voisins.",
        "**Foires et salons** de la zone Sud-Ouest (foires agricoles, salons seniors) : un stand avec une Confort, tester une fois et mesurer.",
      ],
    },
    {
      id: "freins",
      title: "6. Lever les deux freins concrets",
      items: [
        "**Financement** : 100 messages en parlent, 7 ventes bloquées ou annulées, et aucun partenaire en place. Mettre en place un paiement en plusieurs fois (organisme de paiement fractionné) et un partenaire de crédit affecté. Point légal : proposer du crédit demande une immatriculation d'intermédiaire (ORIAS) ou un partenaire qui porte tout. Toute publicité qui parle de crédit doit afficher l'exemple représentatif et « Un crédit vous engage et doit être remboursé ».",
        "**Permis AM et ados** (203 messages) : partenariat avec des auto-écoles (100 à 150 € par vente recommandée, remise pour leurs élèves), page dédiée « dès 14 ans », publicité ciblant les parents d'ados à la rentrée et au printemps.",
      ],
    },
    {
      id: "pro",
      title: "7. Volumes professionnels",
      items: [
        "**Clients professionnels** qui achètent plusieurs voitures : campings, résidences seniors, loueurs, collectivités, entreprises de services à domicile. Un commercial à distance, une offre flotte.",
        "**Revendeurs** : uniquement ceux qui viennent d'eux-mêmes (page partenaires, espace revendeur), pas de prospection à froid. Le dépôt-vente (section 5) sert de porte d'entrée : un garage qui vend bien en dépôt devient revendeur.",
      ],
    },
    {
      id: "equipe",
      title: "8. L'équipe et la machine de vente",
      items: [
        "**Rappeler chaque contact en moins d'une heure**, 7 jours sur 7 : 3 à 4 personnes au téléphone à Kouba (~300 € par mois chacune), avec le script de l'Academy.",
        "**Hana** répond la nuit et le week-end, demande le code postal et la date d'achat souhaitée, et passe la main au téléphone.",
        "**Une personne pour les partenaires** (garages en dépôt, auto-écoles, ambassadeurs) et **une pour le contenu** (montage des vidéos dans le Studio).",
        "**Livraison par les transporteurs** : le fondateur ne livre plus à partir de février.",
      ],
    },
    {
      id: "mesure",
      title: "9. Mesurer avant d'accélérer (semaine 1)",
      items: [
        "Ajouter « Comment nous avez-vous connus ? » à chaque réservation et à chaque appel.",
        "Hana et l'équipe demandent le **code postal** à chaque contact : on saura enfin où sont les acheteurs.",
        "Enregistrer la **date du premier rappel** pour mesurer l'effet du rappel rapide.",
        "Rendre obligatoires le **modèle et la couleur** dans chaque réservation.",
        "Un **tableau hebdomadaire** : contacts, réservations et livrées par canal, coût par voiture livrée, points d'exposition actifs.",
      ],
    },
    {
      id: "calendrier",
      title: "10. Calendrier",
      table: {
        head: ["Période", "Actions", "Livrées visées par mois"],
        rows: [
          ["Mi-décembre – mi-janvier", "Mesure (section 9), Leboncoin à 150 annonces, Google Ads, sites d'occasion, 2 personnes au téléphone, page « point d'exposition », recherche du partenaire de paiement", "20 – 25"],
          ["Février", "Arrivée des 60 voitures, Leboncoin à 250, Meta corrigé puis doublé, 5 premiers dépôts, 10 auto-écoles, transporteurs pour toutes les livraisons", "35 – 40"],
          ["Mars", "10 points d'exposition, paiement en plusieurs fois en ligne, journées d'essai dans les 3 zones, test radio ou presse dans le Sud-Ouest", "50 – 60"],
          ["Avril", "Budget à ~15 000 €, 4 personnes au téléphone, ambassadeurs, offres flotte", "70 – 80"],
          ["Mai – juin", "30 points d'exposition, budget ~30 000 € sur les canaux qui livrent, campagne permis AM avant l'été", "90 – 110"],
        ],
      },
      note: "Stock : 30 + 60 = 90 voitures, épuisées vers fin mars dans ce scénario. Obtenir d'Adam la date des 100 en production et commander le lot suivant dès janvier (acompte ~30 %, solde à 45 jours puis à l'arrivée).",
    },
    {
      id: "risques",
      title: "11. Risques et garde-fous",
      items: [
        "**Plus de ventes, plus de SAV** : prévoir le stock de pièces, les réparateurs partenaires et une personne dédiée avant 50 voitures par mois.",
        "**Cartes grises** : 100 dossiers par mois demandent une personne et un partenaire habilité fiables.",
        "**Rupture de stock** entre deux arrivages : prendre les réservations avec une date de livraison annoncée.",
        "**Annulations** : confirmer par téléphone et cadrer le paiement avant le chargement.",
        "**Dépôts-ventes** : contrat écrit, voiture assurée, inventaire mensuel.",
        "**Publicité** : pas de superlatifs invérifiables, mention « collaboration commerciale » pour les influenceurs, mentions légales du crédit.",
      ],
    },
    {
      id: "probabilites",
      title: "12. Estimations",
      items: [
        "60 voitures livrées ou plus en avril : ~55 %.",
        "100 voitures par mois en juin : ~30 à 35 %, plus si le financement et les points d'exposition sont en place en mars.",
        "Même à 60 – 70 par mois, la marge du premier semestre dépasse ~500 000 €.",
      ],
      note: "Estimations, à revoir chaque mois avec les vrais chiffres.",
    },
  ],
};
