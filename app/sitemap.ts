import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { commercialPages } from "../lib/seo-commercial";
import { seoCities } from "../lib/seo-cities";
import { NEW_SEO_PATHS } from "../lib/seo-pillars";
import { NEW_GUIDE_PATHS } from "../lib/seo-guides";
import { seoDepartments, departmentPath } from "../lib/seo-local";
import { STATIC_GUIDES } from "../lib/seo-blog-static";
import { OFFER_CANONICAL, isConsolidatedArticle } from "../lib/seo-canonicals";
import { proVehicles } from "./professional/products";
import LASTMOD from "../lib/seo-lastmod.json";

// Régénéré toutes les heures : les articles publiés par le cron apparaissent sans attendre un déploiement.
export const revalidate = 3600;

const SITE = "https://www.easydrive-auto.fr";
/** Date réelle de dernière modification (dernier commit, cf. scripts/seo-lastmod.mjs) ; absente plutôt que fausse. */
const MOD = LASTMOD as Record<string, string>;
const lastmod = (key: string) => (MOD[key] ? new Date(MOD[key]) : undefined);
const supabase = createClient(
  "https://tzlsdjzcxdjaatcpwqwn.supabase.co",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "sb_publishable_FxvXFqvTpjdu3vYbCQo9qQ_lTlNrAMd",
  { auth: { persistSession: false, autoRefreshToken: false } }
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = [
    ["", "daily", 1], ["/produit", "weekly", 0.95], ["/blog", "daily", 0.9],
    ["/voiture-sans-permis", "weekly", 0.98], ["/videos", "daily", 0.9], ["/catalogue", "monthly", 0.85], ["/devenir-partenaire", "monthly", 0.7], ["/devenir-ambassadeur", "monthly", 0.6], ["/mobilite-reduite", "monthly", 0.7],
    ["/guide-voiture-sans-permis", "weekly", 0.95], ["/QuiSommesNous", "monthly", 0.85],
    ["/financement", "weekly", 0.9], ["/guide-batterie", "monthly", 0.7], ["/sav/problemes", "monthly", 0.6],
    ["/temoignage", "monthly", 0.6], ["/light-mobility", "monthly", 0.6], ["/professional", "monthly", 0.7],
    ["/voiture-sans-permis-electrique", "weekly", 0.95], ["/citroen-ami-ou-neodrive", "weekly", 0.95],
    ["/voiture-sans-permis-occasion", "weekly", 0.95], ["/quelle-voiture-sans-permis-choisir", "weekly", 0.95],
    ["/prix-voiture-sans-permis", "weekly", 0.95], ["/fiat-topolino-ou-neodrive", "weekly", 0.9],
    ["/meilleure-voiture-sans-permis-electrique", "weekly", 0.95], ["/assurance-voiture-sans-permis", "weekly", 0.9],
    ["/batterie-lithium-ou-plomb-voiture-sans-permis", "monthly", 0.9], ["/livraison", "monthly", 0.85],
    ["/carte-grise", "monthly", 0.85], ["/pieces", "weekly", 0.8], ["/sav", "weekly", 0.8],
    ["/faq", "weekly", 0.8], ["/contact", "monthly", 0.85], ["/reservation-devis", "weekly", 0.9],
    ["/cgv", "yearly", 0.4], ["/mentions-legales", "yearly", 0.3],
  ] as const;

  const base: MetadataRoute.Sitemap = routes.map(([route, changeFrequency, priority]) => ({
    url: `${SITE}${route}`, lastModified: lastmod(route || "/"), changeFrequency, priority,
  }));
  base.push(...STATIC_GUIDES.map(g => ({ url: `${SITE}${g.path}`, lastModified: lastmod(g.path), changeFrequency: "monthly" as const, priority: 0.8 })));
  base.push(...proVehicles.map(v => ({ url: `${SITE}/professional/${v.slug}`, lastModified: lastmod("@professional"), changeFrequency: "monthly" as const, priority: 0.6 })));
  // Piliers « prix », « chinoise », « aides » et comparatifs NeoDrive face aux autres marques.
  // Guides « budget 2026 » et « voiture sans permis chinoise : concession ou vente directe ».
  base.push(...NEW_GUIDE_PATHS.map(route => ({ url: `${SITE}${route}`, lastModified: lastmod("@guides"), changeFrequency: "weekly" as const, priority: 0.95 })));
  base.push(...NEW_SEO_PATHS.map(route => ({ url: `${SITE}${route}`, lastModified: lastmod(route.startsWith("/comparatif") ? "@comparatif" : "@pillars"), changeFrequency: "weekly" as const, priority: route.startsWith("/comparatif/") ? 0.85 : 0.95 })));

  const cityPages: MetadataRoute.Sitemap = seoCities.map((city) => ({
    url: `${SITE}/voiture-sans-permis/${city.slug}`,
    lastModified: lastmod("@cities"),
    changeFrequency: "weekly",
    priority: city.slug === "toulouse" ? 0.95 : 0.9,
  }));

  const departmentPages: MetadataRoute.Sitemap = seoDepartments.map((d) => ({
    url: `${SITE}${departmentPath(d)}`,
    lastModified: lastmod("@departments"),
    changeFrequency: "weekly",
    priority: d.zone === 1 ? 0.9 : 0.85,
  }));

  const [{ data: articleRows }, { data: videoRows }] = await Promise.all([
    supabase.from("seo_articles").select("slug,published_at,created_at,updated_at").eq("status", "published").order("published_at", { ascending: false }).limit(5000),
    supabase.from("social_media_assets").select("id,created_at").eq("status", "ready").eq("media_type", "video").not("storage_path", "like", "generated/%").order("created_at", { ascending: false }).limit(1000),
  ]);

    // Articles consolidés (canonical vers une page de référence) : hors sitemap.
  const articles: MetadataRoute.Sitemap = (articleRows || []).filter(a => a.slug && !isConsolidatedArticle(a.slug) && !STATIC_GUIDES.some(g => g.path === `/blog/${a.slug}`)).map(a => ({
    url: `${SITE}/blog/${a.slug}`,
    lastModified: new Date(a.updated_at || a.published_at || a.created_at || Date.now()),
    changeFrequency: "monthly",
    priority: 0.72,
  }));

  // Seule la galerie /videos est référencée : les pages vidéo individuelles redirigent vers elle.
  const videos: MetadataRoute.Sitemap = (videoRows || []).filter(() => false).map(v => ({
    url: `${SITE}/videos/${v.id}`,
    lastModified: new Date(v.created_at || Date.now()),
    changeFrequency: "monthly",
    priority: 0.65,
  }));

  const offers: MetadataRoute.Sitemap = commercialPages.filter(page => !OFFER_CANONICAL[page.slug]).map(page => ({
    url: `${SITE}/offres/${page.slug}`,
    lastModified: lastmod("@offers"),
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  return [...base, ...cityPages, ...departmentPages, ...offers, ...articles, ...videos];
}
