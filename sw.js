// sw.js — mode hors-ligne de Life RPG
// Principe : « réseau d'abord, copie locale en secours ». En ligne, tu as toujours la dernière version
// (aucun numéro de version à changer à la main) ; hors-ligne, l'appli démarre depuis la copie gardée.
const CACHE = "life-rpg-v1";
const FILES = [
  "./", "index.html", "style.css", "data.js", "engine.js", "ui.js", "fx.js", "tour.js", "avatar.js", "arena.js", "pwa.js", "chart.min.js",
  "manifest.webmanifest", "fonts/inter-latin-wght-normal.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon.svg", "icons/favicon-32.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(FILES.map(f => cache.add(new Request(f, { cache: "reload" })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    // 4 s maximum : sur une connexion très lente, on préfère la copie locale
    const res = await Promise.race([
      fetch(new Request(request.url, { cache: "no-cache" })),
      new Promise((_, reject) => setTimeout(() => reject(new Error("lent")), 4000))
    ]);
    if (res && res.ok) cache.put(request.url, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request.url, { ignoreSearch: true });
    if (hit) return hit;
    if (request.mode === "navigate") {
      const page = (await cache.match("index.html")) || (await cache.match("./"));
      if (page) return page;
    }
    throw err;
  }
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});
