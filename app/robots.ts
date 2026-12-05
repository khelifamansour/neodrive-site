import type { MetadataRoute } from "next";
import { PRIVATE_PREFIXES } from "../lib/seo-private";

// Pages publiques (commerciales, locales, articles, vidéos) explorables ; outils internes et espaces privés exclus.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PREFIXES },
    sitemap: "https://www.easydrive-auto.fr/sitemap.xml",
    host: "https://www.easydrive-auto.fr",
  };
}
