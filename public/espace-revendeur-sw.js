/* NeoDrive : service worker de l'espace /espace-revendeur (installation sur l'écran d'accueil).
 * Aucune mise en cache : les données personnelles ne sont jamais gardées hors ligne et l'espace reste toujours à jour. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
