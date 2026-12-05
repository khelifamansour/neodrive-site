/** Métadonnées et données structurées SEO partagées (serveur). */
import type { Metadata } from "next";

export const SITE = "https://www.easydrive-auto.fr";
export const OG_IMAGE = `${SITE}/hero.png`;
export const SOCIALS = [
  "https://www.facebook.com/profile.php?id=61591548669494",
  "https://www.instagram.com/neodrivefrance/",
  "https://www.tiktok.com/@neodrive72",
];

/** Métadonnées complètes d'une page : titre, description, canonical, Open Graph, Twitter. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  const url = `${SITE}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: "NeoDrive", locale: "fr_FR", images: [{ url: OG_IMAGE }] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE] },
  };
}

/** Pages publiques : titre, description et canonical, mais exclues de l'index (formulaires, tunnels, pages légales). */
export function noindexMeta(path: string, title: string, description: string): Metadata {
  return { ...pageMeta(path, title, description), robots: { index: false, follow: true } };
}

/**
 * Entreprise : vente directe en ligne, base logistique à Muret (Haute-Garonne), sans showroom ouvert au public.
 * Type AutoDealer (sous-type de LocalBusiness et d'Organization) : adresse réelle du siège, zone desservie France.
 * Pas d'AggregateRating : aucune note n'est stockée en base, on n'en publie pas.
 */
export const organizationLd = {
  "@type": ["Organization", "AutoDealer"],
  "@id": `${SITE}/#organization`,
  name: "NeoDrive",
  legalName: "MK HOLDING SAS",
  url: SITE,
  logo: { "@type": "ImageObject", url: `${SITE}/hero.png` },
  image: `${SITE}/hero.png`,
  description: "Vente directe de voitures sans permis électriques neuves, dès 3 990 €, livrées partout en France métropolitaine depuis Muret, près de Toulouse.",
  telephone: "+33676192234",
  email: "contact.neodrivefrance@gmail.com",
  priceRange: "3 990 € – 5 990 €",
  sameAs: SOCIALS,
  address: { "@type": "PostalAddress", streetAddress: "31 rue Jean Nougaro", addressLocality: "Muret", postalCode: "31600", addressRegion: "Occitanie", addressCountry: "FR" },
  geo: { "@type": "GeoCoordinates", latitude: 43.4614, longitude: 1.3270 },
  areaServed: { "@type": "Country", name: "France" },
  contactPoint: { "@type": "ContactPoint", telephone: "+33676192234", contactType: "sales", areaServed: "FR", availableLanguage: ["French"] },
};

/** Article de blog (Article + éditeur NeoDrive). */
export const articleLd = (a: { path: string; title: string; description?: string | null; published?: string | null; modified?: string | null; image?: string | null }) => ({
  "@type": "Article",
  "@id": `${SITE}${a.path}#article`,
  headline: a.title.slice(0, 110),
  description: a.description || undefined,
  image: [a.image || OG_IMAGE],
  datePublished: a.published || undefined,
  dateModified: a.modified || a.published || undefined,
  mainEntityOfPage: `${SITE}${a.path}`,
  inLanguage: "fr-FR",
  author: { "@type": "Organization", name: "NeoDrive", url: SITE },
  publisher: { "@id": `${SITE}/#organization` },
});

/** Vidéo réelle hébergée par NeoDrive. Sans vignette dédiée, l'image de marque sert de miniature. */
export const videoLd = (v: { name: string; description: string; contentUrl: string; uploadDate?: string | null; thumbnail?: string | null; pageUrl?: string }) => ({
  "@type": "VideoObject",
  name: v.name,
  description: v.description,
  contentUrl: v.contentUrl.startsWith("http") ? v.contentUrl : `${SITE}${v.contentUrl}`,
  thumbnailUrl: [v.thumbnail || OG_IMAGE],
  uploadDate: v.uploadDate || undefined,
  inLanguage: "fr-FR",
  publisher: { "@id": `${SITE}/#organization` },
  ...(v.pageUrl ? { url: v.pageUrl } : {}),
});

const offer = (price: number, availability: "InStock" | "PreOrder", name: string) => ({
  "@type": "Offer",
  name,
  price: String(price),
  priceCurrency: "EUR",
  availability: `https://schema.org/${availability}`,
  url: `${SITE}/produit`,
  seller: { "@id": `${SITE}/#organization` },
  itemCondition: "https://schema.org/NewCondition",
});

/** Produit NeoDrive : Confort en stock, Essentielle et Confort Plus sur commande. */
export const productLd = {
  "@type": "Product",
  "@id": `${SITE}/#neodrive-switch`,
  name: "NeoDrive Switch : voiture sans permis électrique",
  description: "Voiture sans permis électrique neuve, deux places, carrosserie en acier, recharge sur prise 220 V. Livraison partout en France, paiement à la livraison, garantie 2 ans.",
  brand: { "@type": "Brand", name: "NeoDrive" },
  image: [`${SITE}/hero.png`],
  category: "Voiture sans permis électrique (quadricycle léger L6e)",
  offers: {
    "@type": "AggregateOffer",
    lowPrice: "3990",
    highPrice: "5990",
    priceCurrency: "EUR",
    offerCount: 3,
    offers: [
      offer(4990, "InStock", "NeoDrive Confort (en stock)"),
      offer(3990, "PreOrder", "NeoDrive Essentielle (sur commande)"),
      offer(5990, "PreOrder", "NeoDrive Confort Plus (sur commande)"),
    ],
  },
};

export const graph = (...nodes: object[]) => ({ "@context": "https://schema.org", "@graph": nodes });

export const breadcrumbLd = (items: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});

export const faqLd = (qa: [string, string][]) => ({
  "@type": "FAQPage",
  mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

/** Sérialise un JSON-LD en échappant « < ». */
export const ldJson = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
