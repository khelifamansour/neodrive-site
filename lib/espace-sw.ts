/**
 * Service workers versionnés des applications « Mon espace » (/mon-espace-sw.js) et « NeoDrive Pro » (/espace-revendeur-sw.js).
 * - Version = identifiant du déploiement Vercel : chaque mise en ligne change le script, le navigateur installe la nouvelle version
 *   et l'application affiche « Une nouvelle version est disponible — Mettre à jour » (skipWaiting seulement au clic).
 * - Hors ligne : seulement la page d'accueil de l'application, les fichiers statiques et le guide (GET /api/espace/contenus, sans donnée personnelle).
 *   Les données du compte (POST /api/espace) ne sont JAMAIS mises en cache.
 */
export const swVersion = () => (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "dev").replace(/[^\w.-]/g, "").slice(0, 40);

export function swScript(kind: "client" | "pro") {
  const home = kind === "pro" ? "/espace-revendeur" : "/mon-espace";
  const prefix = `nd-espace-${kind}-`;
  const precache = kind === "client" ? [home, "/api/espace/contenus"] : [home];
  return `/* NeoDrive — ${kind === "pro" ? "NeoDrive Pro" : "Mon espace"} : service worker, version ${swVersion()}. Généré par lib/espace-sw.ts. */
const VERSION = ${JSON.stringify(swVersion())};
const CACHE = ${JSON.stringify(prefix)} + VERSION;
const HOME = ${JSON.stringify(home)};
const PRECACHE = ${JSON.stringify(precache)};
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).catch(() => null)); });
self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(${JSON.stringify(prefix)}) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (u.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
    return;
  }
  const key = u.pathname === HOME ? HOME : PRECACHE.includes(u.pathname) ? u.pathname : null;
  if (!key) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return res; }).catch(() => caches.match(key).then(hit => hit || Response.error())));
});
`;
}

export function swResponse(kind: "client" | "pro") {
  return new Response(swScript(kind), { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-cache, no-store, must-revalidate" } });
}
