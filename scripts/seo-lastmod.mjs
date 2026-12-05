// Génère lib/seo-lastmod.json : date du dernier commit touchant chaque page publique (pour <lastmod> du sitemap).
// Usage : node scripts/seo-lastmod.mjs  (à relancer après une modification de contenu, puis committer le JSON).
// Sans ce fichier, le sitemap daterait toutes les pages du jour du déploiement, ce que Google finit par ignorer.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";

const last = (paths) => {
  const files = paths.filter(existsSync);
  if (!files.length) return null;
  const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...files], { encoding: "utf8" }).trim();
  return out || null;
};

const groups = {
  "@cities": ["lib/seo-cities.ts", "lib/seo-local.ts", "lib/seo-city-details.ts", "app/voiture-sans-permis/[ville]/page.tsx"],
  "@departments": ["lib/seo-local.ts", "app/voiture-sans-permis/departement/[dep]/page.tsx"],
  "@offers": ["lib/seo-commercial.ts", "app/offres/[slug]/page.tsx"],
  "@comparatif": ["lib/seo-pillars.ts", "lib/seo-landing.tsx", "app/comparatif"],
  "@pillars": ["lib/seo-pillars.ts", "lib/seo-landing.tsx"],
  "@guides": ["lib/seo-guides.ts", "lib/seo-landing.tsx"],
  "@professional": ["app/professional"],
};

const result = {};
for (const [k, v] of Object.entries(groups)) result[k] = last(v);

// Pages statiques : app/<route>/ (page, layout et composants du dossier, hors sous-routes dynamiques).
const walk = (dir, route) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith("[") || e.name.startsWith("(") || e.name.startsWith("_") || e.name === "api") continue;
    const sub = `${dir}/${e.name}`, r = `${route}/${e.name}`;
    if (existsSync(`${sub}/page.tsx`)) {
      const own = readdirSync(sub, { withFileTypes: true }).filter(f => f.isFile()).map(f => `${sub}/${f.name}`);
      result[r] = last(own);
    }
    walk(sub, r);
  }
};
result["/"] = last(["app/page.tsx", "app/HomeClient.tsx"]);
walk("app", "");

writeFileSync("lib/seo-lastmod.json", JSON.stringify(Object.fromEntries(Object.entries(result).filter(([, v]) => v).sort()), null, 1) + "\n");
console.log(`lib/seo-lastmod.json : ${Object.keys(result).length} entrées`);
