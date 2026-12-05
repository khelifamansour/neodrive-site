/**
 * Anti-cannibalisation : pages qui traitent la même intention de recherche qu'une page plus complète.
 * Elles restent accessibles (liens déjà partagés), mais leur canonical pointe vers la page de référence,
 * elles sortent du sitemap, de l'index du blog et des blocs « articles liés ».
 * Rien n'est supprimé : pour aller plus loin, une redirection 301 peut remplacer le canonical.
 */

/** Pages /offres/<slug> courtes (≈ 2 000 caractères) doublonnant une page pilier plus complète. */
export const OFFER_CANONICAL: Record<string, string> = {
  "neodrive-ou-citroen-ami": "/citroen-ami-ou-neodrive",
  "voiture-sans-permis-14-ans": "/blog/voiture-sans-permis-14-ans",
  "occasion-ou-neuve-voiture-sans-permis": "/voiture-sans-permis-occasion",
  "voiture-sans-permis-pas-cher": "/voiture-sans-permis-la-moins-chere",
  "voiture-sans-permis-livraison-france": "/livraison",
  "voiture-sans-permis-permis-am": "/blog/permis-am-voiturette-electrique",
  "voiture-sans-permis-3990-euros": "/blog/voiture-sans-permis-neuve-3990-euros",
  "recharge-voiture-sans-permis": "/blog/cout-recharge-voiture-sans-permis-electrique",
};

/** Articles de la table seo_articles (slug) en doublon d'une page de référence (chemin). */
export const ARTICLE_CANONICAL: Record<string, string> = {
  // Citroën Ami / Fiat Topolino : pages comparatifs dédiées.
  "comparatif-citroen-ami-ou-neodrive-choisissez-la-voiture-sans-permis-qui-vous-convient-2026-09-14": "/citroen-ami-ou-neodrive",
  "neodrive-vs-citroen-ami-que-recevez-vous-reellement-pour-votre-budget-2026-10-06": "/citroen-ami-ou-neodrive",
  "neodrive-ou-citroen-ami-comment-choisir-2026-10-31": "/citroen-ami-ou-neodrive",
  "fiat-topolino-ou-voiture-sans-permis-moins-chere-comment-choisir-2026-10-21": "/fiat-topolino-ou-neodrive",
  "comparatif-des-voitures-sans-permis-electriques-en-2026-citroen-ami-fiat-topolino-mobilize-2026-11-08": "/meilleure-voiture-sans-permis-electrique",
  "quel-est-le-meilleur-rapport-qualite-prix-en-voiturette-electrique-2026-10-30": "/blog/meilleur-rapport-qualite-prix-voiturette-electrique",
  // Prix et budget.
  "voiture-sans-permis-electrique-quel-prix-en-2026-2026-09-11": "/prix-voiture-sans-permis",
  "combien-coute-reellement-une-voiture-sans-permis-neuve-2026-10-27": "/prix-voiture-sans-permis",
  "voiture-sans-permis-neuve-livree-chez-vous-quels-frais-faut-il-vraiment-comparer-2026-10-14": "/blog/prix-voiture-sans-permis-neuve-livree",
  "les-couts-annexes-a-prevoir-lors-de-l-achat-d-une-neodrive-2026-12-01": "/blog/prix-voiture-sans-permis-neuve-livree",
  "voiture-sans-permis-pas-chere-comment-payer-moins-sans-sacrifier-l-essentiel-2026-09-04": "/voiture-sans-permis-la-moins-chere",
  "aixam-ligier-ou-electrique-d-entree-de-gamme-quelle-voiture-sans-permis-pour-un-budget-de--2026-11-11": "/offres/voiture-sans-permis-moins-de-5000-euros",
  "pourquoi-un-prix-bas-ne-veut-pas-dire-une-voiture-au-rabais-2026-10-10": "/blog/pourquoi-neodrive-est-moins-chere-qu-une-voiture-sans-permis-classique-2026-10-18",
  "voiture-sans-permis-faut-il-payer-plus-cher-pour-avoir-confiance-2026-10-15": "/blog/pourquoi-neodrive-est-moins-chere-qu-une-voiture-sans-permis-classique-2026-10-18",
  "pas-de-concession-pas-de-showroom-comment-neodrive-reduit-ses-couts-2026-10-19": "/blog/pourquoi-neodrive-est-moins-chere-qu-une-voiture-sans-permis-classique-2026-10-18",
  // Neuf ou occasion.
  "voiture-sans-permis-neuve-pas-chere-ou-occasion-quel-choix-faire-2026-10-23": "/voiture-sans-permis-occasion",
  "voiture-sans-permis-neuve-ou-occasion-les-bonnes-questions-2026-11-02": "/voiture-sans-permis-occasion",
  // Âge, permis AM.
  "voiture-sans-permis-a-14-ans-quelles-conditions-2026-09-07": "/blog/voiture-sans-permis-14-ans",
  // Assurance, carte grise.
  "assurance-voiture-sans-permis-ce-qu-il-faut-verifier-2026-10-22": "/blog/assurance-voiture-sans-permis-ce-quil-faut-verifier",
  "comment-assurer-une-voiture-sans-permis-guide-complet-pour-les-nouveaux-acheteurs-2026-11-04": "/assurance-voiture-sans-permis",
  "guide-complet-pour-immatriculer-une-voiture-sans-permis-2026-08-21": "/blog/carte-grise-voiture-sans-permis-electrique",
  "carte-grise-d-une-voiture-sans-permis-electrique-demarches-et-documents-a-connaitre-2026-10-25": "/blog/carte-grise-voiture-sans-permis-electrique",
  // Livraison.
  "livraison-d-une-voiture-sans-permis-partout-en-france-le-guide-complet-2026-09-03": "/blog/livraison-voiture-sans-permis",
  "livraison-d-une-voiture-sans-permis-partout-en-france-comment-ca-marche-2026-10-24": "/blog/livraison-voiture-sans-permis",
  "ce-qu-un-agent-neodrive-vous-explique-lors-de-la-livraison-2026-10-05": "/blog/livraison-neodrive-ce-qui-se-passe-exactement-le-jour-ou-la-voiture-arrive-2026-09-18",
  "delai-de-livraison-d-une-voiture-sans-permis-neodrive-ce-que-vous-devez-savoir-2026-11-16": "/blog/delai-de-livraison-voiture-sans-permis-guide-complet-pour-eviter-les-attentes-2026-11-07",
  // Guides généraux d'achat.
  "guide-d-achat-tout-savoir-sur-la-voiture-sans-permis-electrique-2026-08-21": "/guide-voiture-sans-permis",
  "quelles-questions-poser-avant-d-acheter-une-voiture-sans-permis-2026-09-03": "/blog/5-questions-avant-acheter-voiture-sans-permis-electrique",
  // Carrosserie et réparabilité.
  "carrosserie-acier-abs-ou-composite-quelles-differences-pour-votre-voiture-sans-permis-2026-08-25": "/blog/acier-aluminium-plastique-ou-composite-quel-materiau-choisir-pour-une-voiture-sans-permis-2026-10-11",
  "pourquoi-choisir-une-voiturette-avec-carrosserie-en-acier-2026-11-03": "/blog/acier-aluminium-plastique-ou-composite-quel-materiau-choisir-pour-une-voiture-sans-permis-2026-10-11",
  "voiture-sans-permis-carrosserie-acier-ou-plastique-quelles-differences-2026-11-15": "/blog/acier-aluminium-plastique-ou-composite-quel-materiau-choisir-pour-une-voiture-sans-permis-2026-10-11",
  "reparer-plutot-que-remplacer-pourquoi-la-reparabilite-compte-sur-une-vsp-2026-10-17": "/blog/chassis-acier-neodrive-quels-avantages-pour-la-reparation-2026-10-16",
  // Batterie, gamme, financement, usages.
  "batterie-lithium-ou-plomb-que-choisir-pour-une-voiture-sans-permis-2026-11-05": "/batterie-lithium-ou-plomb-voiture-sans-permis",
  "batterie-des-voitures-sans-permis-neodrive-type-autonomie-et-entretien-2026-11-26": "/blog/quelle-est-l-autonomie-reelle-d-une-neodrive-selon-les-modeles-2026-11-18",
  "comparatif-des-versions-neodrive-essentiel-confort-et-confort-2026-11-20": "/blog/comparatif-des-modeles-neodrive-essentiel-confort-et-confort-2026-11-24",
  "gamme-de-voitures-sans-permis-neodrive-modeles-caracteristiques-et-options-2026-12-02": "/blog/comparatif-des-modeles-neodrive-essentiel-confort-et-confort-2026-11-24",
  "loa-credit-ou-achat-comptant-comment-payer-une-voiture-sans-permis-2026-11-13": "/blog/acheter-ou-louer-une-voiture-sans-permis-le-cout-total-compte-plus-que-la-mensualite-2026-10-09",
  "peut-on-payer-une-neodrive-en-plusieurs-fois-2026-11-17": "/financement",
  "deux-places-en-voiture-sans-permis-usages-du-quotidien-2026-09-03": "/blog/voiture-sans-permis-deux-places-pour-quels-usages-2026-10-26",
  "voiture-sans-permis-pour-les-seniors-criteres-de-choix-2026-12-05": "/blog/voiture-sans-permis-pour-senior-laquelle-choisir-et-quelles-aides-2026-11-12",
  "une-voiture-sans-permis-simple-est-elle-plus-facile-a-entretenir-2026-10-13": "/blog/guide-complet-sur-l-entretien-et-la-reparation-d-une-voiture-sans-permis-neodrive-2026-11-23",
};

/** Pages entièrement retirées de l'index (noindex) : rien à consolider, mais à ne pas référencer. */
export const NOINDEX_PATHS = new Set(["/blog/voiture-sans-permis-cadeau-noel"]);

export const articleCanonical = (slug: string) => ARTICLE_CANONICAL[slug] || null;
export const isConsolidatedArticle = (slug: string) => slug in ARTICLE_CANONICAL;
