// sw.js — mode hors-ligne de Life RPG
// Principe : « réseau d'abord, copie locale en secours ». En ligne, tu as toujours la dernière version
// (aucun numéro de version à changer à la main) ; hors-ligne, l'appli démarre depuis la copie gardée.
const CACHE = "life-rpg-v11";
const NOTIFY_CACHE = "life-rpg-notify-v1";
const NOTIFY_STATE_KEY = "./__notify_state__";
const FILES = [
  "./", "index.html", "style.css", "payments.js", "data.js", "engine.js", "notifications.js", "ui.js", "fx.js", "tour.js", "avatar.js", "arena.js", "cloud.js", "pwa.js", "chart.min.js",
  "vendor/firebase/firebase-app.js", "vendor/firebase/firebase-auth.js", "vendor/firebase/firebase-firestore.js",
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
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== NOTIFY_CACHE).map(k => caches.delete(k))))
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
  if (url.pathname.startsWith("/api/") || url.pathname.endsWith("/__notify_state__")) return;
  event.respondWith(networkFirst(req));
});

function pad2(n) { return n < 10 ? "0" + n : String(n); }
function swTodayKey(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function isPastTime(d, timeStr) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || "19:00"));
  const h = m ? Number(m[1]) : 19, min = m ? Number(m[2]) : 0;
  return (d.getHours() * 60 + d.getMinutes()) >= (h * 60 + min);
}

async function saveNotifyState(state) {
  const cache = await caches.open(NOTIFY_CACHE);
  await cache.put(NOTIFY_STATE_KEY, new Response(JSON.stringify(state), {
    headers: { "Content-Type": "application/json" }
  }));
}

async function loadNotifyState() {
  const cache = await caches.open(NOTIFY_CACHE);
  const res = await cache.match(NOTIFY_STATE_KEY);
  if (!res) return null;
  try { return await res.json(); } catch (e) { return null; }
}

function showPayload(p) {
  const title = (p && p.title) || "Life RPG";
  return self.registration.showNotification(title, {
    body: (p && p.body) || "Il te reste des quêtes quotidiennes à accomplir.",
    icon: (p && p.icon) || "icons/icon-192.png",
    badge: (p && p.badge) || "icons/icon-192.png",
    tag: (p && p.tag) || "liferpg-daily",
    renotify: !!(p && p.renotify),
    data: (p && p.data) || { url: "./#quetes" },
    actions: (p && p.actions) || [{ action: "open", title: "Voir mes quêtes" }]
  });
}

self.addEventListener("message", event => {
  const data = event.data;
  if (!data || !data.type) return;
  if (data.type === "SYNC_REMINDER_STATE" && data.state) {
    event.waitUntil(saveNotifyState(data.state));
  } else if (data.type === "SHOW_REMINDER" && data.payload) {
    event.waitUntil(showPayload(data.payload));
  }
});

self.addEventListener("periodicsync", event => {
  if (event.tag !== "daily-quest-reminder") return;
  event.waitUntil((async () => {
    const st = await loadNotifyState();
    const now = new Date();
    const today = swTodayKey(now);
    if (!st || !st.enabled || !(st.totalCount > 0)) return;
    const staleDay = st.todayKey && st.todayKey !== today;
    if (!staleDay && !(st.pendingCount > 0)) return;
    if (st.lastSentDay === today || !isPastTime(now, st.time)) return;
    const payload = staleDay
      ? {
          title: "Tes quêtes du jour t'attendent",
          body: "Ouvre Life RPG pour valider tes quêtes et protéger ta série.",
          icon: "icons/icon-192.png",
          badge: "icons/icon-192.png",
          tag: "liferpg-daily-" + today,
          data: { url: "./#quetes", dayKey: today },
          actions: [{ action: "open", title: "Voir mes quêtes" }]
        }
      : st.payload;
    await showPayload(payload);
    st.lastSentDay = today;
    st.todayKey = today;
    await saveNotifyState(st);
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    list.forEach(c => c.postMessage({ type: "REMINDER_SENT", dayKey: today }));
  })());
});

self.addEventListener("push", event => {
  let payload = null;
  try { payload = event.data ? event.data.json() : null; }
  catch (e) { payload = event.data ? { body: event.data.text() } : null; }
  event.waitUntil(showPayload(payload));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./#quetes";
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (let i = 0; i < clientsList.length; i++) {
      const client = clientsList[i];
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client && client.url.indexOf("#quetes") === -1) {
          await client.navigate(targetUrl).catch(() => null);
        }
        return;
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
  })());
});
