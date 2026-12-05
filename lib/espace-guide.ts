/**
 * Contenus éditables des espaces « NeoDrive — Mon espace » et « NeoDrive Pro ».
 * ⚠️ Textes de départ (V1) à relire et compléter par le fondateur : il suffit de modifier ce fichier.
 * Règles : signature « L'équipe NeoDrive » ; jamais les mots « entrepôt » ni « pardon ».
 */

export const CONTACT_PHONE = "06 89 78 17 10";
export const CONTACT_TEL = "+33689781710";
export const SIGNATURE = "L'équipe NeoDrive";

export type GuideSection = { key: string; icon: string; title: string; intro: string; steps: string[]; tip?: string };

/** Guide d'utilisation (client). Chaque section = un titre, une intro, des étapes, un conseil. */
export const GUIDE: GuideSection[] = [
  {
    key: "premiers-pas", icon: "🚗", title: "Premiers pas",
    intro: "Les gestes de base pour prendre en main votre NeoDrive en toute sécurité.",
    steps: [
      "Réglez le siège et les rétroviseurs avant de démarrer.",
      "Mettez la clé sur ON et attendez que l'écran s'allume complètement.",
      "Appuyez sur la pédale de frein, puis sélectionnez D (marche avant) ou R (marche arrière).",
      "Desserrez le frein à main et accélérez doucement.",
      "À l'arrêt : sélectionnez N, serrez le frein à main, puis mettez la clé sur OFF.",
    ],
    tip: "Les premiers kilomètres, roulez sur un parking ou une rue calme pour vous habituer au freinage et à la direction.",
  },
  {
    key: "charge", icon: "🔌", title: "Recharger la batterie",
    intro: "Votre NeoDrive se recharge sur une prise domestique 220 V classique.",
    steps: [
      "Branchez d'abord le câble sur une prise 220 V reliée à la terre, puis sur la voiture.",
      "Évitez les rallonges trop longues ou enroulées ; si besoin, utilisez une rallonge adaptée (section 2,5 mm²).",
      "Une charge complète prend plusieurs heures : idéalement la nuit.",
      "Rechargez régulièrement, sans attendre que la batterie soit complètement vide.",
      "Débranchez d'abord côté voiture, puis côté prise.",
    ],
    tip: "En hiver, l'autonomie baisse : rechargez plus souvent et garez la voiture à l'abri si possible.",
  },
  {
    key: "retroviseurs", icon: "🪞", title: "Montage des rétroviseurs",
    intro: "Pour le transport, les rétroviseurs peuvent être livrés démontés. Le montage prend quelques minutes.",
    steps: [
      "Repérez le rétroviseur gauche et le rétroviseur droit (forme du support).",
      "Présentez le rétroviseur sur son support, côté portière.",
      "Vissez les vis fournies sans forcer, puis serrez fermement.",
      "Réglez l'angle en position assise, avant de rouler.",
    ],
    tip: "Une vidéo de montage sera ajoutée ici. En cas de doute, appelez-nous : nous vous guidons au téléphone.",
  },
  {
    key: "entretien", icon: "🧰", title: "Entretien courant",
    intro: "Quelques vérifications simples gardent votre voiture en bon état.",
    steps: [
      "Vérifiez la pression des pneus une fois par mois (valeur indiquée dans le manuel).",
      "Contrôlez le bon fonctionnement des feux, clignotants et essuie-glace.",
      "Nettoyez la carrosserie à l'eau et au savon doux ; pas de nettoyeur haute pression près des parties électriques.",
      "Faites contrôler les freins si vous entendez un bruit ou sentez une différence au freinage.",
    ],
    tip: "Pour toute pièce d'usure, consultez le catalogue des pièces détachées dans votre espace.",
  },
  {
    key: "securite", icon: "⚠️", title: "Sécurité",
    intro: "Les bons réflexes en cas de problème.",
    steps: [
      "En cas de fumée, d'odeur de brûlé ou de chaleur anormale : arrêtez la voiture, coupez le contact et éloignez-vous.",
      "Ne démontez jamais la batterie ni les câbles électriques.",
      "En cas de voyant ou de code d'erreur à l'écran, notez-le et faites une demande SAV avec une photo.",
    ],
  },
];

/** Documents PDF déjà en ligne (dossier public/ : documentation générale, sans données client). */
export const GUIDE_PDFS = [
  { href: "/manuel-utilisateur-neodrive.pdf", label: "Manuel d'utilisation (PDF)" },
  { href: "/guide-batterie-neodrive.pdf", label: "Guide de la batterie (PDF)" },
  { href: "/Guide-SAV-et-diagnostic-rapide.pdf", label: "Diagnostic rapide (PDF)" },
];

/** Vidéos tutoriels. ⚠️ À compléter : ajouter l'adresse de chaque vidéo (YouTube, TikTok ou /videos/…) quand elle est prête. */
export const GUIDE_VIDEOS: { title: string; href: string | null }[] = [
  { title: "Prise en main en 3 minutes", href: null },
  { title: "Recharger sa NeoDrive", href: null },
  { title: "Monter les rétroviseurs", href: null },
  { title: "Toutes nos vidéos de livraison et d'essai", href: "/videos" },
];

/** Kit marketing revendeur (fichiers et pages déjà publics, sans prix d'achat). */
export const PRO_MARKETING = [
  { href: "/catalogue-neodrive-2026.pdf", icon: "📘", label: "Catalogue NeoDrive 2026 (PDF)", hint: "À remettre à vos clients" },
  { href: "/catalogue-pro", icon: "🗂️", label: "Catalogue pro en ligne", hint: "Versions, équipements, photos" },
  { href: "/photos_livraisons_neodrive.zip", icon: "📸", label: "Photos de livraisons (ZIP)", hint: "Pour vos annonces et réseaux sociaux" },
  { href: "/videos", icon: "🎬", label: "Vidéos réelles", hint: "Essais, livraisons, intérieur" },
  { href: "/manuel-utilisateur-neodrive.pdf", icon: "📖", label: "Manuel d'utilisation (PDF)", hint: "À remettre à chaque client" },
  { href: "/Guide-SAV-et-diagnostic-rapide.pdf", icon: "🛠️", label: "Guide SAV et diagnostic (PDF)", hint: "Pour votre atelier" },
];

export const REVIEW_URL = "https://g.page/r/CY-pd6eO0lLtEBM/review";
export const REFERRAL_URL = "/devenir-ambassadeur";
