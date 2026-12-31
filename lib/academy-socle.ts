/**
 * NeoDrive Academy : le TRONC COMMUN ajouté le 15/12/2026 (règle du fondateur : « on est une entreprise commerciale »,
 * tout le monde, quel que soit son poste, suit d’abord le même socle, surtout tourné vers la vente).
 * Trois modules ouverts à tous les parcours (audience « both ») :
 *  - « commun-marche-vsp » : le marché de la voiture sans permis (histoire, chiffres sourcés, concurrents, location LLD
 *    comparée à l’achat, coût dans la durée : garantie, entretien, recharge) et comment le dire au téléphone ;
 *  - « commun-livraison-essentiel » : le minimum de logistique pour tous, pourquoi la livraison coûte ce qu’elle coûte,
 *    les objections « Vous êtes à Toulouse ? » et « La livraison est chère », et qui fait quoi dans l’équipe ;
 *  - « commun-confiance-droit » : paiement à la livraison, peur de l’arnaque, et ce que dit la loi (garanties, rétractation,
 *    crédit, RGPD, pratiques trompeuses), aligné sur les CGV du site (app/cgv).
 * Sources externes : recherches web du 15/12/2026 (résumés de moteur de recherche ; les pages elles-mêmes n’ont pas pu être
 * ouvertes depuis l’environnement de travail). Chaque chiffre cite sa source et sa date ; ce qui n’a pas pu être vérifié est
 * signalé comme tel. Les chiffres des concurrents changent souvent : on les présente toujours avec leur date et leur source.
 * Règles de vocabulaire client : « marque toulousaine », « vente directe de la marque au particulier, sans intermédiaire,
 * première main », « dès 3 990 € », « virement instantané à la livraison », « 1 à 4 semaines », « centre logistique » ;
 * jamais importation, pays ou lieu de fabrication, ni « entrepôt », ni « occasion », ni NeoDrive présentée comme fabricant.
 */
import type { Lesson, Module, Question } from "./academy";

/* ───────────────────────────── S1 : le marché de la voiture sans permis */
const MARCHE_VSP_LESSONS: Lesson[] = [
  {
    title: "Pourquoi ce module, et comment lire les chiffres",
    text: [
      "Le client connaît souvent l’Ami, une Aixam vue dans son village ou une Ligier chez un voisin. Pour être crédible, vous devez connaître l’histoire du marché, sa taille, les concurrents et leurs prix, et savoir comparer honnêtement l’achat d’une NeoDrive avec une location longue durée.",
      "Règle d’or : chaque chiffre de ce module est donné avec sa source et sa date. Si vous le citez à un client, citez aussi la date (« d’après la presse auto, en 2025… »). Un chiffre sans source, on ne le dit pas. Les prix des concurrents changent souvent : en cas de doute, « je vous laisse vérifier sur leur site, ce que je peux vous dire, c’est notre prix à nous ».",
      "On ne dénigre jamais un concurrent ni ses clients : on compare des faits (prix, ce qui est compris, propriété de la voiture, paiement).",
    ],
  },
  {
    title: "Une histoire française, depuis les années 1980",
    list: [
      "Les « voiturettes » se développent en France à la fin des années 1970 et au début des années 1980 : de toutes petites voitures à moteur de cyclomoteur, conduites sans permis B.",
      "Ligier, connue pour la Formule 1, lance en 1980 sa première voiturette, la JS4, avec un moteur Motobécane de 50 cm³ (source : fiche « Ligier JS4 », Wikipédia).",
      "Aixam naît en 1983, après la reprise de la marque Arola, pour fabriquer des voiturettes (source : fiche « Aixam », Wikipédia). Elle devient le leader historique du marché.",
      "Microcar et Ligier, longtemps concurrents, sont aujourd’hui réunis dans le même groupe (Ligier Group). Chatenet et Bellier sont d’autres marques françaises plus petites.",
      "Pendant longtemps, l’image est celle d’une voiture pour personnes âgées en campagne ou pour ceux qui ont perdu leur permis. D’après Aixam, jusqu’à la fin des années 1990, ses clients étaient surtout des personnes âgées vivant à la campagne ; les jeunes sont ensuite devenus une clientèle importante (source : fiche « Aixam », Wikipédia).",
    ],
  },
  {
    title: "La réglementation : du « sans permis » au permis AM",
    list: [
      "Aujourd’hui, la voiture sans permis est un quadricycle léger (catégorie L6e) : 45 km/h maximum, pas d’autoroute.",
      "Les personnes nées avant le 1er janvier 1988 peuvent la conduire sans aucun permis. Pour les autres, il faut le brevet de sécurité routière, devenu la catégorie AM du permis de conduire (source : Service-Public.fr, fiche F2890 « BSR, catégorie AM du permis »).",
      "Étapes clés : l’accès des jeunes aux quadricycles légers est encadré pour la première fois à partir du 1er janvier 2004 ; depuis le 19 janvier 2013 (directive européenne 2006/126/CE), le BSR est transformé en permis de catégorie AM (source : réponses ministérielles publiées par l’Assemblée nationale). Un ancien BSR reste valable.",
      "Aujourd’hui, le permis AM est accessible dès 14 ans. Depuis l’arrêté du 27 février 2024, l’option « quadricycle léger » demande une formation pratique spécifique sur quadricycle (sources : Service-Public.fr et guides assureurs ; détail des heures à vérifier sur la fiche Service-Public avant de le citer).",
      "Ce que ça change pour nous : un adolescent peut conduire une NeoDrive dès 14 ans avec le permis AM. Pour toute question précise sur un cas (âge exact, ancien BSR, option suivie), on renvoie vers Service-Public.fr ou l’auto-école : on n’improvise pas une règle de droit.",
    ],
  },
  {
    title: "Le marché aujourd’hui : des chiffres sourcés",
    list: [
      "Taille : en 2025, il s’est immatriculé en France 24 977 voitures sans permis et microcars neuves (catégories L6 et L7), en baisse de 21 % sur un an, après plusieurs années de forte hausse (source : Journal de l’Automobile, janvier 2026, d’après les données AAA Data).",
      "Ordre de grandeur à retenir : environ 25 000 voitures sans permis neuves par an en France. La France est l’un des plus grands marchés d’Europe pour ces voitures.",
      "Le leader en volume : la Citroën Ami, avec 7 408 immatriculations en 2025, soit près de 30 % du segment des quadricycles légers (même source, Journal de l’Automobile / AAA Data, janvier 2026).",
      "L’électrique a gagné : entre 2024 et 2025, les ventes de voitures sans permis thermiques ont chuté de 57 % tandis que les électriques ont progressé de 19 % (source : Automobile Propre, « Sur le marché des voitures sans permis, l’électrique a vite pris le dessus », 2026).",
      "Les jeunes : sur le premier semestre 2025, plus d’un tiers des conducteurs des 10 015 voitures sans permis immatriculées en France étaient mineurs (source : blog Yespark, 2025). Il n’existe pas, à notre connaissance, de statistique officielle publique par âge : on parle donc d’« une part importante de jeunes », sans inventer de pourcentage.",
      "Les grandes étapes récentes : la Citroën Ami arrive en 2020 et fait entrer les grandes marques sur ce marché ; la Renault Twizy (produite de 2012 à septembre 2023, source : Wikipédia) n’est plus fabriquée ; la Fiat Topolino est dévoilée en 2023.",
    ],
  },
  {
    title: "Qui achète, et pourquoi la clientèle a changé",
    list: [
      "Hier : surtout des personnes âgées en zone rurale et des personnes qui ont perdu leur permis.",
      "Aujourd’hui : beaucoup de parents qui achètent pour leur adolescent de 14 à 18 ans (aller au lycée, en apprentissage, au sport, passer ses examens, faire un petit boulot), parce que c’est plus protégé qu’un scooter, au chaud et au sec.",
      "Toujours là : les seniors qui veulent rester autonomes, les habitants des zones sans transports, les personnes privées de permis qui doivent aller travailler (on ne juge jamais).",
      "Ce qui a fait bouger le marché : l’arrivée des grandes marques (Ami, Topolino) avec un look jeune, et l’électrique, simple et économique à l’usage.",
      "Pour vous : dès les premières questions, repérez le profil (parent, senior, rural, permis perdu) et parlez de ce qui compte pour lui.",
    ],
  },
  {
    title: "Les concurrents et leurs prix (relevés en 2026)",
    text: [
      "Prix catalogue neufs relevés dans la presse auto en 2026, hors livraison et hors frais d’immatriculation. Ils changent souvent : citez toujours la date, et ne présentez jamais une fourchette comme un prix exact.",
    ],
    list: [
      "Citroën Ami : à partir de 8 190 € (tarif constructeur relevé en 2026, cité par Automobile Propre en mars 2026 et par un guide d’achat en août 2026) ; version Buggy autour de 9 590 € (Cleanrider, 2026).",
      "Fiat Topolino : la version Dolcevita est à partir de 10 490 € (commandes ouvertes le 15 septembre 2026), la version Sport à partir de 11 490 € (source : motorsactu.com, 2026).",
      "Ligier Myli : lancée en 2023 à 12 499 €, une version « LAB » est proposée à 10 999 € depuis début 2026 (sources : Cleanrider ; L’Automobiliste, 14/01/2026).",
      "Aixam (e-City, Minauto…) et Chatenet : prix neufs généralement au-dessus de 10 000 € selon les versions ; nous n’avons pas de tarif officiel vérifié à citer : « je vous laisse vérifier sur leur site ».",
      "NeoDrive : dès 3 990 € (Essentielle) ; la Confort, la plus vendue, à 5 990 €. Livrée chez le client, préparation et carte grise comprises, la Confort revient à 6 490 € partout en France métropolitaine.",
      "Comparaison honnête : une Confort livrée, carte grise comprise (6 490 €), coûte moins que le seul prix catalogue d’une Ami (8 190 €), et nettement moins qu’une Myli LAB (10 999 €) ou qu’une Topolino (dès 10 490 €). On dit « nettement moins cher », pas « 3 fois moins cher ».",
    ],
  },
  {
    title: "Pourquoi NeoDrive est moins chère : notre modèle",
    text: [
      "C’est la même explication que dans le Démarrage express (« Pourquoi vous êtes moins chers ? »), avec plus de détails pour que vous puissiez la défendre calmement.",
    ],
    list: [
      "Vente directe de la marque au particulier, sans intermédiaire : pas de concessionnaire, pas de garage revendeur entre la marque et le client. Le client est le premier propriétaire : première main.",
      "Pas de concession ni de point de vente : une concession, c’est un loyer, un showroom, des secrétaires, des vendeurs, un stock exposé… Tout cela se retrouve dans le prix de vente de la voiture. Chez nous, ces frais n’existent pas.",
      "Le volume plutôt que la marge : nous préférons vendre beaucoup de voitures au juste prix.",
      "Tout est optimisé : vente au téléphone et en ligne, livraison organisée par région, paiement à la livraison.",
      "Phrase : « Vous payez la voiture, pas la concession. Pas de showroom, pas de loyer de magasin, pas d’intermédiaire : c’est de la vente directe de la marque au particulier. »",
      "Ce qu’on ne dit jamais pour expliquer le prix : « bas de gamme », « pas cher », un pays, un lieu de fabrication, « importation », « usine ».",
    ],
  },
  {
    title: "Acheter ou louer ? La location longue durée (LLD) d’une Ami",
    text: [
      "Beaucoup de clients voient des publicités « Ami dès … € par mois ». Ce sont des locations longue durée (LLD) : le client paie des loyers pendant le contrat, puis rend la voiture. Ce n’est ni bien ni mal : c’est un autre produit. Votre rôle est d’expliquer la différence, avec des chiffres vérifiés et datés.",
    ],
    list: [
      "Offres relevées en décembre 2026 (elles changent chaque mois) : 72 € par mois après un premier loyer de 490 €, sur 36 mois et 5 000 km par an (offre affichée par le Groupe Chopard, concessionnaire, décembre 2026), soit environ 3 000 € de loyers au total ; 54 € par mois sur 36 mois et 15 000 km, présentée sans apport (relevé du site constructeur par leasingfacile.fr le 10/12/2026), soit environ 1 950 € de loyers ; 69 € par mois après 490 € de premier loyer sur 36 mois, soit 2 905 € de loyers (exemple publié par Automobile Propre en 2026).",
      "À retenir : selon l’offre, une LLD d’Ami sur 3 ans représente en général environ 2 000 à 3 000 € de loyers. L’estimation du fondateur (environ 2 400 €) est dans cette fourchette.",
      "À la fin du contrat, le client rend la voiture : il n’en est pas propriétaire et ne peut pas la revendre.",
      "Le premier loyer (parfois appelé apport) est payé dès le début ; certaines offres ajoutent des frais de livraison ou de mise à la route : il faut lire le détail de l’offre.",
      "À la restitution, le loueur compare l’état de la voiture avec l’état des lieux du départ : rayures, chocs ou usure jugée anormale peuvent être facturés (frais de remise en état), ainsi que les kilomètres au-delà du forfait, au tarif prévu par le contrat (sources : Service-Public.fr, fiche F2437 « LOA ou LLD » ; guides leasing des assureurs).",
      "L’assurance : elle est obligatoire dans tous les cas ; en location, c’est le contrat du loueur qui fixe les garanties exigées, parfois plus que le minimum légal. On ne l’affirme pas pour une offre précise sans l’avoir lu : « regardez dans le contrat quelle assurance est demandée ».",
      "Avec NeoDrive : le client achète. La voiture est à lui, neuve, première main. Il peut la garder aussi longtemps qu’il veut, la revendre plus tard, et il choisit librement son assureur. Pas de forfait kilométrique, pas d’état des lieux de restitution.",
      "La LLD a aussi des avantages pour certains (petite mensualité, pas de revente à gérer) : on le reconnaît. Puis on rappelle notre différence : « au bout de 3 ans, avec une location, vous avez payé vos loyers et vous rendez la voiture ; avec nous, vous l’avez payée une fois et elle est à vous ».",
    ],
  },
  {
    title: "Le coût dans la durée : utilisation, garantie, entretien",
    list: [
      "Une voiture neuve, première main : pas de surprise liée à un ancien propriétaire, et pas de frais de fin de contrat comme en location (remise en état, kilomètres en plus), puisque le client est propriétaire.",
      "Garantie 2 ans à partir de la livraison, sans frais pour le client : c’est la garantie légale de conformité décrite dans nos CGV (article 11), complétée par une garantie commerciale NeoDrive de 2 ans sur le châssis et les éléments structurels de la carrosserie (article 12).",
      "Comment ça se passe en cas de souci (CGV, article 13) : le client ouvre une demande sur la page SAV (description, photos ou vidéos) ou appelle. Un technicien NeoDrive étudie la demande et fait un diagnostic à distance (par exemple en vidéo). Pour un souci mineur, on envoie la pièce au client ; sinon, NeoDrive envoie un technicien chez lui. Prise en charge à 100 % par NeoDrive pendant la garantie.",
      "Ce que la garantie ne couvre pas (CGV) : les dégâts après la livraison (accident, choc, surcharge), une utilisation contraire au manuel (notamment recharge et stockage de la batterie), une modification non autorisée, et l’usure normale des pièces d’usure (pneus, plaquettes de frein, ampoules, fusibles, balais d’essuie-glace).",
      "Comment le dire : « pendant 2 ans, si un défaut couvert par la garantie apparaît, c’est pris en charge par NeoDrive, sans frais pour vous : pour une petite chose on vous envoie la pièce, sinon on vous envoie un technicien ». On ne promet pas de délai précis.",
      "Pas d’entretien lourd, seulement les pièces d’usure. Sur une voiture sans permis thermique (à essence ou diesel), il faut en général une révision chaque année chez le concessionnaire : vidange (l’huile vieillit même si la voiture roule peu), filtre à huile, filtre à air, souvent autour de 300 à 350 € par an (ordre de grandeur donné par le fondateur, variable selon le garage), plus l’usure de la courroie de variateur. La NeoDrive électrique n’a pas d’huile : pas de vidange, pas de filtre à huile ni à air, pas de révision annuelle obligatoire. Il reste seulement les pièces d’usure (plaquettes, pneus, ampoules…), que le client peut acheter sur notre site, page /pieces, et faire monter par le garage de son choix. On ne dit jamais « zéro entretien ».",
      "La recharge : sur une prise électrique classique de la maison, en 6 h environ. Le calcul (interne) : la batterie fait 60 V × 58 Ah = 3,48 kWh (donnée du fondateur, 15/12/2026). Au prix réglementé de l’électricité (tarif bleu EDF, option Base : 20,01 centimes d’euro TTC par kWh depuis le 1er août 2026, source : EDF, page « Prix du kWh »), une recharge complète, batterie vide, coûte 3,48 × 0,2001 ≈ 0,70 €. En ajoutant les pertes de la recharge (environ 10 à 15 %), on arrive à environ 0,80 €. Au client, on dit simplement : « moins d’1 € pour une recharge complète ». On ne le convertit pas en coût au kilomètre.",
    ],
  },
  {
    title: "Comment le dire au téléphone",
    list: [
      "Le client compare avec l’Ami : « Vous avez raison de comparer. L’Ami est une bonne voiture connue, son prix catalogue est de 8 190 € en 2026. Chez nous, la Confort est à 5 990 €, et livrée chez vous avec la carte grise, c’est 6 490 €, partout en France métropolitaine. »",
      "Le client parle d’une Ami en location à … € par mois : « C’est une location : sur 3 ans, selon les offres, on paie en général entre 2 000 et 3 000 € de loyers, et à la fin on rend la voiture. Avec nous, vous l’achetez une fois, elle est à vous, vous pouvez la garder ou la revendre, et vous choisissez votre assurance. »",
      "Le client demande pourquoi c’est moins cher : « Parce que c’est de la vente directe de la marque au particulier, sans intermédiaire : pas de concession, pas de showroom, pas de loyer de magasin. Vous payez la voiture, pas la concession. »",
      "Le parent d’un adolescent : « Dès 14 ans avec le permis AM, votre enfant va au lycée ou en apprentissage au chaud, au sec, dans une voiture neuve garantie 2 ans. »",
      "Le client demande l’entretien : « Pas d’entretien lourd : pas d’huile, donc pas de vidange ni de révision chaque année comme sur une sans permis à essence. Seulement les pièces d’usure, comme les plaquettes, que vous trouvez sur notre site et que n’importe quel garage peut monter. »",
      "Le client demande ce que coûte la recharge : « Moins d’1 € pour une recharge complète, sur une prise normale de la maison. »",
      "Le client demande un chiffre que vous n’avez pas (part de jeunes, coût exact d’une recharge, prix d’un concurrent) : « Je préfère vous donner une information exacte : je vérifie et je vous rappelle. »",
    ],
  },
];

const MARCHE_VSP_QUIZ: Question[] = [
  { q: "Combien de voitures sans permis et microcars neuves se sont immatriculées en France en 2025 ?", options: ["24 977, en baisse de 21 % (Journal de l’Automobile, d’après AAA Data)", "Environ 500", "Environ 2 millions", "Exactement 100 000"], answer: 0, why: "Ordre de grandeur à retenir : environ 25 000 par an ; on cite la source et l’année." },
  { q: "Quel modèle a été le plus immatriculé parmi les quadricycles légers en 2025 ?", options: ["La Citroën Ami (7 408, près de 30 % du segment)", "La Renault Twizy", "La Fiat Topolino", "Aucun modèle ne dépasse 100 ventes"], answer: 0, why: "Source : Journal de l’Automobile / AAA Data, janvier 2026. La Twizy n’est plus fabriquée depuis 2023." },
  { q: "Depuis quand le BSR est-il devenu la catégorie AM du permis de conduire ?", options: ["Depuis le 19 janvier 2013", "Depuis 1950", "Depuis 2025", "Il n’existe pas de permis AM"], answer: 0, why: "Directive européenne 2006/126/CE ; un ancien BSR reste valable." },
  { q: "Qui peut conduire une voiture sans permis sans aucun permis ?", options: ["Les personnes nées avant le 1er janvier 1988", "Tout le monde, à tout âge", "Personne", "Seulement les plus de 70 ans"], answer: 0, why: "Les autres ont besoin du permis AM (ancien BSR), dès 14 ans." },
  { q: "Comment la clientèle a-t-elle évolué ?", options: ["D’abord surtout des seniors ruraux et des personnes privées de permis, aujourd’hui aussi beaucoup de parents pour leurs adolescents", "Uniquement des retraités, comme toujours", "Uniquement des entreprises", "Elle n’a jamais changé"], answer: 0, why: "Sur le 1er semestre 2025, plus d’un tiers des conducteurs étaient mineurs (Yespark)." },
  { q: "Quel est le prix catalogue de la Citroën Ami relevé en 2026 ?", options: ["À partir de 8 190 €", "3 990 €", "25 000 €", "Elle est gratuite"], answer: 0, why: "Prix catalogue, hors livraison et immatriculation ; on cite toujours la date." },
  { q: "Comment compare-t-on honnêtement la Confort livrée et l’Ami ?", options: ["6 490 € livrée, carte grise comprise, contre 8 190 € de prix catalogue pour l’Ami : « nettement moins cher », sans exagérer", "« Trois fois moins cher que l’Ami »", "« L’Ami est une mauvaise voiture »", "On ne compare jamais"], answer: 0, why: "Une comparaison doit être exacte et vérifiable ; on ne dénigre pas." },
  { q: "Pourquoi NeoDrive est-elle moins chère ?", options: ["Vente directe de la marque au particulier, sans intermédiaire : pas de concession, pas de showroom ni de loyer de magasin, le volume plutôt que la marge", "Parce que c’est du bas de gamme", "Parce que c’est importé", "Parce que ce sont des voitures qui ont déjà roulé"], answer: 0, why: "Vous payez la voiture, pas la concession." },
  { q: "En décembre 2026, combien représentent environ les loyers d’une LLD d’Ami sur 36 mois ?", options: ["Environ 2 000 à 3 000 € selon l’offre, et on rend la voiture à la fin", "0 €", "Environ 20 000 €", "8 190 €, et la voiture est à vous"], answer: 0, why: "Offres relevées en décembre 2026 : de 54 € à 72 € par mois, avec ou sans premier loyer." },
  { q: "Quelle phrase sur la location est juste et loyale ?", options: ["« Avec une location, vous payez des loyers et vous rendez la voiture à la fin ; avec nous, vous l’achetez, elle est à vous et vous pouvez la revendre »", "« La location, c’est une arnaque »", "« En location, l’assurance n’est pas obligatoire »", "« En location, vous ne payez rien »"], answer: 0, why: "On explique la différence sans dénigrer." },
  { q: "Que risque un client à la fin d’une LLD ?", options: ["Des frais de remise en état et de kilomètres en plus, selon le contrat et l’état des lieux", "Rien du tout, jamais", "De devoir racheter une voiture neuve", "Une amende de l’État"], answer: 0, why: "Source : Service-Public.fr (fiche LOA / LLD) et guides des assureurs." },
  { q: "Comment présente-t-on la garantie au téléphone ?", options: ["« Pendant 2 ans, si un défaut couvert par la garantie apparaît, c’est pris en charge par NeoDrive, sans frais pour vous »", "« Un technicien vient chez vous sous 24 h »", "« Tout est garanti à vie, même les pneus »", "« Il n’y a pas de garantie »"], answer: 0, why: "Diagnostic à distance, pièce envoyée pour un souci mineur, sinon technicien envoyé chez le client ; pas de promesse de délai." },
  { q: "Que dit-on de l’entretien ?", options: ["Pas d’entretien lourd (ni vidange ni courroie), seulement les pièces d’usure, disponibles sur /pieces et montables par n’importe quel garage", "« Zéro entretien, jamais rien à changer »", "« Il faut revenir à Toulouse chaque année »", "« Il faut une vidange tous les 5 000 km »"], answer: 0, why: "On ne dit jamais « zéro entretien »." },
  { q: "Un client demande combien coûte une recharge. Que répondez-vous aujourd’hui ?", options: ["« Moins d’1 € pour une recharge complète, sur une prise normale »", "« 10 centimes, exactement »", "« 15 € »", "« Ça fait 1 centime du kilomètre »"], answer: 0, why: "3,48 kWh × 20,01 c€/kWh ≈ 0,70 €, environ 0,80 € avec les pertes ; on ne convertit pas en coût au kilomètre." },
  { q: "Ce que la garantie ne couvre pas, selon nos CGV :", options: ["Les dégâts après livraison (accident, choc), une mauvaise utilisation et l’usure normale des pièces d’usure (pneus, plaquettes, ampoules…)", "Tout défaut de fabrication", "Le châssis", "Rien n’est exclu"], answer: 0, why: "CGV, articles 11 et 12." },
  { q: "D’où vient « moins d’1 € pour une recharge complète » ?", options: ["Batterie de 3,48 kWh (60 V × 58 Ah) × 20,01 c€/kWh (tarif bleu EDF, août 2026) ≈ 0,70 €, environ 0,80 € avec les pertes", "C’est une estimation au hasard", "Du prix de l’essence", "De l’autonomie en kilomètres"], answer: 0, why: "Calcul interne ; au client, on garde la phrase simple." },
  { q: "Pourquoi la NeoDrive n’a-t-elle pas de révision annuelle comme une sans permis à essence ?", options: ["Elle est électrique, sans huile : ni vidange, ni filtre à huile ou à air ; il reste seulement les pièces d’usure", "Parce que la garantie l’interdit", "Parce qu’elle ne roule pas", "Parce qu’on ne peut pas l’entretenir"], answer: 0, why: "Une sans permis thermique demande en général une révision par an (vidange, filtres), souvent 300 à 350 €, plus la courroie de variateur. On dit « pas d’entretien lourd », jamais « zéro entretien »." },
];

const MARCHE_VSP_MODULE: Module = {
  key: "commun-marche-vsp",
  part: "B",
  audience: "both",
  icon: "📈",
  title: "Le marché de la voiture sans permis : histoire, chiffres, concurrents, location et coût dans la durée",
  summary: "L’histoire des voiturettes (Ligier, Aixam, Microcar, Chatenet) et du permis AM, les chiffres 2025 sourcés, la clientèle qui rajeunit, les prix des concurrents relevés en 2026, pourquoi NeoDrive est moins chère, la location longue durée d’une Ami comparée à l’achat, garantie, entretien et recharge, et comment le dire au téléphone.",
  lessons: MARCHE_VSP_LESSONS,
  say: [
    "« L’Ami est une voiture connue, à partir de 8 190 € au catalogue en 2026. La Confort, c’est 5 990 €, et livrée chez vous avec la carte grise, 6 490 €, partout en France métropolitaine. »",
    "« Une location, c’est des loyers pendant 3 ans, puis on rend la voiture. Avec nous, vous l’achetez une fois : elle est à vous, vous pouvez la revendre, et vous choisissez votre assurance. »",
    "« C’est de la vente directe de la marque au particulier, sans intermédiaire : pas de concession, pas de showroom. Vous payez la voiture, pas la concession. »",
    "« Pas d’entretien lourd : pas de vidange, pas de révision chaque année, seulement les pièces d’usure. »",
    "« Moins d’1 € pour une recharge complète, sur une prise normale de la maison. »",
  ],
  never: [
    "Citer un chiffre sans sa source et sa date, inventer un pourcentage (part de jeunes…) ou un coût au kilomètre.",
    "Exagérer une comparaison (« 3 fois moins cher que l’Ami ») ou dénigrer un concurrent, la location ou leurs clients.",
    "Dire « zéro entretien », promettre un technicien sur place dans un délai précis, ou une garantie plus large que les CGV.",
    "Expliquer le prix par « bas de gamme », un pays, une « usine » ou l’« importation ».",
    "Dire « occasion » au client.",
  ],
  quiz: MARCHE_VSP_QUIZ,
};

/* ───────────────────────────── S2 : le minimum de logistique pour tous */
const LIVRAISON_LESSONS: Lesson[] = [
  {
    title: "Pourquoi tout le monde doit comprendre la livraison",
    text: [
      "La livraison est la question numéro deux des clients, juste après le prix. Le commercial, la coordinatrice commerciale et la coordinatrice logistique doivent tous répondre de la même façon : d’où part la voiture, combien de temps ça prend, et pourquoi la livraison coûte ce qu’elle coûte.",
    ],
  },
  {
    title: "Le trajet d’une voiture, en interne",
    list: [
      "Les voitures neuves arrivent par lots dans nos centres logistiques partenaires : surtout à Gennevilliers (près de Paris), aussi à Fos-sur-Mer (près de Marseille), et un dépôt près de Toulouse (Muret), au siège de la marque.",
      "Elles y sont contrôlées, préparées (rétroviseurs, essuie-glaces, nettoyage, recharge) et rangées dans le stock, avec leur numéro de châssis (VIN) et leur couleur.",
      "Quand un client a réservé et confirmé, la coordinatrice logistique choisit le centre de départ et le moyen de transport : la remorque de l’entreprise (2 voitures au maximum par trajet, souvent conduite par le fondateur) ou un transporteur partenaire avec camion porte-voitures ou dépanneuse plateau.",
      "Délai à annoncer pour la Confort en stock : 1 à 4 semaines selon la région et la période. Une date ferme n’est donnée qu’après confirmation du transporteur.",
      "Avec un client, on ne parle jamais de port, de conteneur, d’importation ni d’entrepôt : « votre voiture part de notre centre logistique » ou « votre voiture est en préparation ».",
    ],
  },
  {
    title: "Ce que coûte vraiment une livraison",
    text: [
      "Un client trouve parfois la livraison chère (350 € de livraison et préparation pour la Confort et la Confort Plus, partout en France métropolitaine ; 450 à 890 € selon la zone pour l’Essentielle). Il faut savoir expliquer, calmement et avec des ordres de grandeur, ce qu’elle coûte vraiment. Ces chiffres sont des ordres de grandeur : on dit « au moins », « environ », jamais un montant précis inventé.",
    ],
    list: [
      "Le chauffeur : un salaire d’au moins 12 € de l’heure environ, plus les cotisations sociales que l’entreprise paie en plus du salaire. Une livraison loin, c’est souvent une journée entière, parfois deux.",
      "Le carburant : un véhicule qui tracte une remorque ou un camion porte-voitures consomme beaucoup, avec un carburant qui coûte cher (près de 2 € le litre selon les périodes).",
      "Le matériel : la remorque ou le plateau, sa location ou son entretien, l’assurance du transport.",
      "Les péages, et parfois une nuit d’hôtel.",
      "Le retour à vide : le chauffeur doit revenir, et ce trajet-là ne rapporte rien.",
      "Repère interne (ne jamais citer un tarif de partenaire au client) : un transporteur professionnel nous facture couramment plus de 400 € HT pour une seule voiture sur quelques centaines de kilomètres (tarifs reçus en décembre 2026). Le prix payé par le client ne couvre pas plus que ce coût : notre prix est juste, nous ne gagnons pas d’argent sur la livraison.",
    ],
  },
  {
    title: "Les objections « Vous êtes à Toulouse ? » et « La livraison est chère »",
    list: [
      "« Vous êtes à Toulouse ? L’annonce est dans ma ville… » : « Oui, NeoDrive est une marque toulousaine, et nous livrons partout en France. L’annonce est dans votre ville parce que nous venons jusqu’à chez vous : la voiture part de chez nous, de notre centre logistique, et arrive sur une remorque jusqu’à votre porte. C’est ce trajet que couvre la livraison. »",
      "« La livraison est chère » : « Je comprends. Une livraison, c’est un chauffeur pendant une journée ou plus, avec ses charges, le carburant, la remorque, les péages, et le trajet du retour. Un transporteur facture couramment plus de 400 € pour une seule voiture. Chez nous, la livraison et la préparation de la Confort sont à 350 €, partout en France métropolitaine, sans marge cachée. Et vous n’avez pas à vous déplacer : la voiture arrive chez vous, vous l’essayez, et vous ne payez qu’à ce moment-là. »",
      "Puis on revient au total : « Avec la livraison et la carte grise, la Confort revient à 6 490 € chez vous. Ça reste nettement moins cher qu’une voiture neuve en concession. »",
      "Le ton : calme et transparent. On ne s’excuse pas du prix de la livraison : on l’explique.",
      "Pour aller plus loin sur le prix et le modèle de vente directe : le Démarrage express (« Pourquoi vous êtes moins chers ? ») et le module « Le marché de la voiture sans permis ».",
    ],
  },
  {
    title: "Qui fait quoi : un aperçu des métiers",
    list: [
      "Le commercial particuliers (closer) : il appelle, découvre le besoin, présente la Confort et le total, conclut la réservation et la confirmation ferme, et reste l’interlocuteur du client jusqu’à la livraison payée.",
      "Le commercial pros et revendeurs : il ouvre des garages, revendeurs et clients professionnels partout en France.",
      "La coordinatrice commerciale et support (SAV) : elle prépare le terrain du commercial, suit les clients livrés, la satisfaction, les avis et le SAV (page /sav, assistant /neodiag, pièces /pieces).",
      "La coordinatrice logistique : stock, centres logistiques, transporteurs, tarifs, factures, dates de livraison, pièces détachées.",
      "La carte grise : NeoDrive la fait pour le client avec un prestataire spécialisé ; le dossier doit être complet (pièce d’identité, justificatif de domicile, documents signés, certificat de conformité).",
      "Le fondateur, Mansour : il fixe les règles et les prix, décide des cas particuliers, et livre lui-même certaines tournées.",
      "La règle commune : un seul responsable par client, tout est noté dans le CRM.",
    ],
  },
  {
    title: "Les questions du client sur la livraison, le paiement et la carte grise",
    list: [
      "Livraison : par nous ou par un transporteur, selon la distance. Prise en main : la vidéo et le manuel sont envoyés avant, puis un appel en cas de question (pas de visio obligatoire).",
      "Paiement : le RIB NeoDrive est envoyé avant ; le client l’enregistre comme bénéficiaire quelques jours à l’avance et vérifie son plafond de virement instantané. Virement instantané le jour de la remise des clés ; les clés sont remises une fois l’argent reçu.",
      "Carte grise : jamais avant le paiement. Le client reçoit la voiture avec le certificat de conformité (COC), puis un lien pour envoyer le mandat signé, sa pièce d’identité et un justificatif de domicile. Certificat provisoire en 1 à 3 jours : il permet de rouler, d’assurer et de faire les plaques (environ 15 € en centre auto).",
      "Facture au nom du père et carte grise au nom du fils : possible, avec l’attestation du père et les pièces des deux. Fils mineur : faire vérifier par la direction qui est titulaire avant de répondre.",
      "Assurance, prix indicatifs par mois et variables selon le profil : au tiers environ 35 à 42 € (Macif environ 42 €), tous risques environ 85 €.",
      "« Mon assureur ne trouve pas la voiture » : marque DOUYA, type HB15W01A, CNIT L6EXFL4M000P002, réception e13*168/2013*02123*01, quadricycle léger L6e électrique (ces références sont sur son devis).",
      "Ne jamais envoyer le certificat provisoire ou le COC d’un autre client : ce sont des données personnelles. Le contrat définitif d’assurance attend le certificat provisoire ; certains assureurs acceptent avant avec le numéro de série. Le client ne roule qu’une fois assuré.",
      "Après la réservation, c’est la direction qui répond au client : l’équipe n’appelle pas une personne qui a réservé.",
    ],
  },
];

const LIVRAISON_QUIZ: Question[] = [
  { q: "Quel délai annonce-t-on pour une Confort en stock ?", options: ["1 à 4 semaines selon la région et la période", "24 heures", "6 mois", "On ne dit rien"], answer: 0, why: "Et pas de date ferme avant la confirmation du transporteur." },
  { q: "Un client demande d’où part sa voiture. Que répondez-vous ?", options: ["« Elle part de notre centre logistique et arrive sur une remorque jusqu’à votre porte »", "« Du port, dans un conteneur »", "« De notre entrepôt »", "« De l’usine »"], answer: 0, why: "Jamais port, conteneur, entrepôt, usine ni importation avec un client." },
  { q: "Combien de voitures la remorque de l’entreprise transporte-t-elle au maximum ?", options: ["2", "6", "13", "10"], answer: 0, why: "Au-delà, on passe par un transporteur partenaire." },
  { q: "Un client trouve la livraison chère. Que mettez-vous en avant ?", options: ["Le coût réel : chauffeur et charges, carburant, remorque, péages, trajet retour ; un transporteur facture couramment plus de 400 € pour une seule voiture", "« C’est le prix, c’est tout »", "« On vous fait la livraison gratuite »", "Le tarif exact de notre transporteur"], answer: 0, why: "On explique avec des ordres de grandeur, sans montrer de tarif partenaire." },
  { q: "Quels chiffres peut-on donner sur le coût d’une livraison ?", options: ["Des ordres de grandeur (« au moins », « environ »), jamais un montant précis inventé", "Le salaire exact du chauffeur", "La facture du transporteur", "Aucun chiffre, jamais"], answer: 0, why: "Pas de fausse précision." },
  { q: "« Vous êtes à Toulouse ? » Quelle réponse ?", options: ["« Oui, marque toulousaine, nous livrons partout en France : la voiture part de chez nous et arrive jusqu’à votre porte, c’est ce que couvre la livraison »", "« Non, nous sommes partout »", "« La voiture est dans votre ville »", "« Venez la chercher à Toulouse »"], answer: 0, why: "Et on revient au total livré." },
  { q: "Qui s’occupe des transporteurs, des tarifs et des factures de transport ?", options: ["La coordinatrice logistique", "Le client", "Hana", "Le commercial pros"], answer: 0, why: "Chacun son rôle, un seul responsable par client." },
  { q: "Qui fait la carte grise du client ?", options: ["NeoDrive, avec un prestataire spécialisé, à partir d’un dossier complet", "Le client seul", "Le transporteur", "Personne"], answer: 0, why: "Le client n’a aucune démarche à faire." },
];

const LIVRAISON_MODULE: Module = {
  key: "commun-livraison-essentiel",
  part: "B",
  audience: "both",
  icon: "🚛",
  title: "La livraison pour tous : d’où part la voiture, combien de temps, combien ça coûte, et qui fait quoi",
  summary: "Le minimum de logistique que tout le monde doit connaître : le trajet d’une voiture jusqu’au client, le délai de 1 à 4 semaines, le coût réel d’une livraison, les objections « Vous êtes à Toulouse ? » et « La livraison est chère », et un aperçu des métiers de l’équipe.",
  lessons: LIVRAISON_LESSONS,
  say: [
    "« NeoDrive est une marque toulousaine : la voiture part de notre centre logistique et arrive sur une remorque jusqu’à votre porte. »",
    "« Une livraison, c’est un chauffeur pendant une journée ou plus, le carburant, la remorque, les péages et le retour : notre forfait couvre ce coût réel, sans marge cachée. »",
    "« Votre Confort est livrée en 1 à 4 semaines ; on vous appelle pour fixer le jour dès que le transporteur confirme. »",
  ],
  never: [
    "Parler de port, de conteneur, d’importation, d’usine ou d’entrepôt à un client.",
    "Montrer ou citer le tarif d’un transporteur partenaire.",
    "Donner un chiffre précis inventé sur le coût d’une livraison.",
    "Promettre une date ferme avant la confirmation du transporteur.",
  ],
  quiz: LIVRAISON_QUIZ,
};

/* ───────────────────────────── S3 : le client, la confiance et le droit */
const CONFIANCE_LESSONS: Lesson[] = [
  {
    title: "Le paiement à la livraison : pourquoi il rassure",
    list: [
      "Le client paie par virement instantané le jour de la livraison, après avoir vu et essayé la voiture. Aucun acompte pour un particulier, aucune coordonnée bancaire demandée avant ; ni espèces, ni chèque, ni carte.",
      "Pourquoi ça rassure : le client ne paie rien tant qu’il n’a pas la voiture devant lui. Il ne prend aucun risque d’arnaque.",
      "Pourquoi le virement instantané : l’argent arrive en quelques secondes, on peut vérifier la réception avant de remettre les clés, et le client n’a pas à transporter d’argent liquide.",
      "Le client prépare son virement à l’avance (bénéficiaire ajouté, plafond vérifié) grâce à la page /preparer-ma-livraison.",
    ],
  },
  {
    title: "La peur de l’arnaque : rassurer honnêtement, sans pression",
    text: [
      "Beaucoup de clients ont peur des arnaques sur internet, et ils ont raison d’être prudents. On ne se vexe jamais : on donne des faits vérifiables, et on laisse le client vérifier lui-même.",
    ],
    list: [
      "L’identité de l’entreprise : NeoDrive est une marque de MK HOLDING SAS, SIREN 908 645 393, siège à Muret (31). Le client peut vérifier l’entreprise lui-même sur les sites officiels.",
      "Les avis Google de nos clients, et les vidéos de vraies livraisons sur le site.",
      "Un appel en vidéo si le client veut voir une voiture ou parler à quelqu’un en face.",
      "Le bon de commande (sa réservation) qu’il signe lui-même, avec le total, et nos CGV en ligne.",
      "Sa page de livraison personnelle et la page /preparer-ma-livraison, qui expliquent chaque étape.",
      "Et toujours : aucun acompte, paiement à la livraison après l’essai.",
      "Jamais de pression : pas de fausse urgence (« plus que 2 voitures », « l’offre se termine ce soir ») si ce n’est pas vrai. Si le client veut réfléchir, on fixe un rappel. Une vente forcée finit souvent en annulation ou en mauvais avis.",
    ],
  },
  {
    title: "Ce que dit la loi (1/2) : les garanties et la rétractation",
    list: [
      "Garantie légale de conformité : 2 ans à partir de la livraison (Code de la consommation, articles L217-3 et suivants). C’est elle qui correspond à notre « garantie 2 ans » (CGV, articles 11 et 12). Le client a droit à la réparation ou au remplacement, sans frais.",
      "Garantie des vices cachés : articles 1641 à 1649 du Code civil, pendant 2 ans à partir de la découverte du défaut.",
      "Droit de rétractation : comme pour tout achat à distance, le client a 14 jours pour se rétracter sans donner de motif (articles L221-18 et suivants). Selon nos CGV (article 10), le délai commence le jour où il prend possession de la voiture ; il peut aussi se rétracter avant la livraison. Il rend la voiture dans les 14 jours, les frais de retour sont à sa charge (au plus le forfait de livraison de sa zone si NeoDrive organise l’enlèvement), et NeoDrive le rembourse dans les 14 jours.",
      "Cas particulier (CGV 10.5) : si le client a demandé que la carte grise soit faite avant la fin du délai et qu’elle est terminée, le forfait carte grise reste dû.",
      "Ce qu’on dit : « Comme pour tout achat à distance, vous avez 14 jours de rétractation. » On ne promet pas plus que les CGV, et on ne cache pas ce droit.",
    ],
  },
  {
    title: "Ce que dit la loi (2/2) : crédit, données, publicité",
    list: [
      "Le crédit : NeoDrive ne fait pas de crédit et n’est pas intermédiaire en crédit. Le client fait sa demande lui-même à l’organisme partenaire via /financement ; c’est l’organisme qui décide. On ne donne ni taux ni mensualité de crédit, et on ne promet jamais l’accord.",
      "Toute publicité pour un crédit doit contenir un exemple représentatif (montant, durée, taux, coût total) et la phrase « Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. » (Code de la consommation). Donc : jamais de « crédit à … € par mois » dans une annonce, un message ou un post que vous écrivez vous-même.",
      "Les données des clients (RGPD) : elles servent uniquement à la réservation, la livraison, la carte grise, le financement et le SAV. On ne les copie pas, on ne les exporte pas, on ne les envoie pas à une autre personne, on ne fait pas de capture d’écran. Le lien personnel d’un client n’est envoyé qu’à lui.",
      "Pas de pratique commerciale trompeuse : chaque affirmation (prix, délai, équipement, comparaison avec un concurrent) doit être exacte et vérifiable. Une comparaison avec une autre marque doit porter sur des faits, sans dénigrement.",
      "En cas de doute sur une règle : « je vérifie et je vous rappelle », puis on demande au fondateur.",
    ],
  },
];

const CONFIANCE_QUIZ: Question[] = [
  { q: "Pourquoi le paiement par virement instantané à la livraison rassure-t-il le client ?", options: ["Il ne paie rien tant qu’il n’a pas vu et essayé la voiture chez lui", "Parce qu’il paie avant, c’est plus simple", "Parce qu’il peut payer en espèces", "Parce qu’il y a un acompte"], answer: 0, why: "Aucun acompte pour un particulier, ni espèces, ni chèque, ni carte." },
  { q: "Un client a peur d’une arnaque. Que lui proposez-vous de vérifier ?", options: ["L’entreprise MK HOLDING SAS (SIREN 908 645 393), les avis Google, les vidéos de livraison, un appel vidéo, son bon de commande et nos CGV", "Rien : « faites-moi confiance »", "Il doit verser un acompte pour être rassuré", "Le numéro personnel du commercial seulement"], answer: 0, why: "Des faits vérifiables, jamais de pression." },
  { q: "Peut-on dire « il ne reste que 2 voitures, décidez-vous ce soir » pour pousser un client ?", options: ["Non, sauf si c’est vrai et vérifié : pas de fausse urgence ni de pression", "Oui, toujours", "Oui, si le client hésite", "Oui, c’est une technique comme une autre"], answer: 0, why: "Une fausse urgence est une pratique trompeuse, et une vente forcée finit souvent en annulation." },
  { q: "Combien de temps dure la garantie légale de conformité ?", options: ["2 ans à partir de la livraison", "3 mois", "10 ans", "Il n’y en a pas"], answer: 0, why: "Code de la consommation ; c’est notre « garantie 2 ans » (CGV art. 11 et 12)." },
  { q: "Selon nos CGV, quand commence le délai de rétractation de 14 jours ?", options: ["Le jour où le client prend possession de la voiture (il peut aussi se rétracter avant la livraison)", "Le jour de l’appel", "Un mois après la livraison", "Il n’y a pas de rétractation"], answer: 0, why: "CGV article 10, comme pour tout achat à distance." },
  { q: "Qui décide d’un crédit pour le client ?", options: ["L’organisme de crédit, à qui le client fait lui-même sa demande via /financement", "Le commercial", "NeoDrive", "Le transporteur"], answer: 0, why: "NeoDrive n’est pas intermédiaire en crédit : ni taux, ni mensualité, ni promesse d’accord." },
  { q: "Vous écrivez une annonce. Pouvez-vous écrire « financement possible à 49 € par mois » ?", options: ["Non : une publicité pour un crédit exige un exemple représentatif et la mention légale ; on n’écrit pas de mensualité de crédit", "Oui, c’est attractif", "Oui, si on met une étoile", "Oui, sans condition"], answer: 0, why: "Règles du Code de la consommation sur la publicité du crédit." },
  { q: "Un ami vous demande le numéro d’un client pour lui vendre une assurance. Vous…", options: ["Refusez : les données des clients ne sortent jamais des outils NeoDrive (RGPD)", "Le donnez, c’est un ami", "Faites une capture d’écran", "Le donnez si le client est d’accord oralement"], answer: 0, why: "Aucun export, aucune copie, aucune capture." },
];

const CONFIANCE_MODULE: Module = {
  key: "commun-confiance-droit",
  part: "B",
  audience: "both",
  icon: "🛡️",
  title: "Le client : paiement, peur de l’arnaque et ce que dit la loi",
  summary: "Pourquoi le virement instantané à la livraison rassure, comment répondre honnêtement à la peur de l’arnaque (sans pression), et les règles de droit que tout le monde doit connaître : garantie légale de conformité, vices cachés, rétractation de 14 jours (selon nos CGV), crédit, données des clients, pratiques trompeuses.",
  lessons: CONFIANCE_LESSONS,
  say: [
    "« Vous ne payez rien avant : vous voyez la voiture chez vous, vous l’essayez, et vous payez seulement à ce moment-là, par virement instantané. »",
    "« Vous avez raison d’être prudent. NeoDrive, c’est MK HOLDING SAS, SIREN 908 645 393 : vous pouvez vérifier, lire nos avis Google et regarder les vidéos de livraison. »",
    "« Comme pour tout achat à distance, vous avez 14 jours de rétractation. »",
    "« Pour le crédit, vous faites votre demande depuis notre page Financement : c’est l’organisme qui décide. Un crédit vous engage et doit être remboursé. »",
  ],
  never: [
    "Demander un acompte, des coordonnées bancaires ou un paiement avant la livraison à un particulier.",
    "Mettre la pression (fausse urgence, fausse rareté) ou promettre plus que les CGV.",
    "Donner un taux, une mensualité de crédit ou promettre l’accord d’un crédit.",
    "Copier, exporter ou transmettre les données d’un client.",
    "Affirmer quelque chose d’inexact ou d’invérifiable sur nous ou sur un concurrent.",
  ],
  quiz: CONFIANCE_QUIZ,
};

/** Les modules du tronc commun ajoutés le 15/12/2026, dans l’ordre où ils sont définis. */
export const SOCLE_MODULES: Module[] = [MARCHE_VSP_MODULE, LIVRAISON_MODULE, CONFIANCE_MODULE];
