/* NeoDrive Livraison : service worker (portée /chauffeur/livraison).
 * - L'application s'ouvre sans réseau après une première visite : page, scripts et styles gardés sur le téléphone.
 *   Page : réseau d'abord (toujours à jour), sinon la copie gardée. Fichiers /_next/static (noms uniques) : copie d'abord.
 * - Envoi automatique des livraisons enregistrées hors connexion dès que le réseau revient, même page fermée
 *   (Background Sync, Chrome Android) : même file que la page (/livraison-outbox.js). Sur iPhone, l'envoi se fait à
 *   l'ouverture de l'appli ou au retour du réseau, page ouverte. */
importScripts("/livraison-outbox.js");
var CACHE = "nd-livraison-v1";
var HOME = "/chauffeur/livraison";
var SHELL = [HOME, "/livraison-outbox.js", "/livraison.webmanifest", "/app-icon-192.png", "/app-icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: "reload" })).catch(function () { return null; }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("nd-livraison-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});

function timeout(p, ms) { return new Promise(function (ok, ko) { var t = setTimeout(function () { ko(new Error("timeout")); }, ms); p.then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); ko(err); }); }); }

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0 || url.pathname.indexOf("/studio-upload/") === 0 || url.searchParams.has("_rsc") || req.headers.get("RSC")) return;
  // Page de l'application (avec ou sans ?k=) : réseau d'abord, sinon la copie gardée.
  if (req.mode === "navigate") {
    if (url.pathname.indexOf(HOME) !== 0) return;
    e.respondWith(timeout(fetch(req), 8000).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(HOME, copy); }); }
      return res;
    }).catch(function () { return caches.match(HOME).then(function (r) { return r || new Response("<h1>Pas de réseau</h1><p>Ouvrez l'application une première fois avec du réseau.</p>", { headers: { "content-type": "text/html; charset=utf-8" } }); }); }));
    return;
  }
  // Fichiers de l'application aux noms uniques : copie d'abord.
  if (url.pathname.indexOf("/_next/static/") === 0) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) { if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copy); }); } return res; });
    }));
    return;
  }
  // Le reste (icônes, manifeste, file d'envoi, polices) : réseau d'abord, sinon la copie.
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok && res.type === "basic") { var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copy); }); }
    return res;
  }).catch(function () { return caches.match(req, { ignoreSearch: url.pathname === HOME }).then(function (r) { return r || Response.error(); }); }));
});

// La page envoie la liste de ses fichiers (chargés avant que ce service worker ne la contrôle) : gardés pour le hors-ligne.
self.addEventListener("message", function (e) {
  var d = e.data || {};
  if (d.type === "cache" && Array.isArray(d.urls)) {
    e.waitUntil(caches.open(CACHE).then(function (c) {
      return Promise.all(d.urls.filter(function (u) { try { var x = new URL(u, self.location.origin); return x.origin === self.location.origin && x.pathname.indexOf("/api/") !== 0; } catch (err) { return false; } })
        .map(function (u) { var x = new URL(u, self.location.origin); var key = x.pathname === HOME ? HOME : x.href; return c.match(key).then(function (hit) { return hit || fetch(x.href, { credentials: "same-origin" }).then(function (res) { if (res.ok) return c.put(key, res); }).catch(function () { return null; }); }); }));
    }));
  }
  if (d.type === "sync") e.waitUntil(self.NDLivraison.sync({ force: !!d.force }));
});
self.addEventListener("sync", function (e) { if (e.tag === "nd-livraison") e.waitUntil(self.NDLivraison.sync().then(function (r) { if (r && r.offline) throw new Error("hors connexion"); })); });
