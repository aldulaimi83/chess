// Youooo Games service worker: installable app, and every game playable offline.
const CACHE = "ygames-v2";
const PRECACHE = [
  "/",
  "/index.html",
  "/games.html",
  "/dashboard.html",
  "/daily-word.html",
  "/chess.html",
  "/checkers.html",
  "/snake.html",
  "/merge-fruit.html",
  "/gems-crush.html",
  "/mesopotamia-mahjong.html",
  "/stickman-odyssey.html",
  "/offline.html",
  "/apple-touch-icon.png",
  "/arcade.css?v=2",
  "/arcade.css?v=3",
  "/arcade.js?v=2",
  "/arcade.js?v=3",
  "/chess-engine.js?v=2",
  "/daily-word-words.js?v=1",
  "/daily-word.js?v=1",
  "/gems-core.js?v=2",
  "/gems-levels.js?v=1",
  "/gems-crush.js?v=2",
  "/favicon-48.png",
  "/holiday.js?v=1",
  "/icon-192.png",
  "/icon-512.png",
  "/install.js?v=1",
  "/mesopotamia-mahjong.css?v=20260703-mesopotamia-mahjong-audiofix-v3",
  "/mesopotamia-mahjong.js?v=20261206-300levels",
  "/platform.css?v=20261205-portal2",
  "/platform.js?v=20261205-portal",
  "/stickman-odyssey-levels.js?v=20261205c",
  "/stickman-odyssey.css?v=20261205c",
  "/stickman-odyssey.js?v=20261205c",
  "/thumbs/checkers.webp",
  "/thumbs/chess.webp",
  "/thumbs/daily-word.webp",
  "/thumbs/gems-crush.webp",
  "/thumbs/merge-fruit.webp",
  "/thumbs/mesopotamia-mahjong.webp",
  "/thumbs/snake.webp",
  "/thumbs/stickman-odyssey.webp",
  "/youooo_logo.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(PRECACHE.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // analytics etc.

  // Pages and the manifest: newest first, cached copy when offline.
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith(".json") || url.pathname === "/") {
    e.respondWith(
      fetch(req).then((response) => {
        if (response.ok) { const clone = response.clone(); caches.open(CACHE).then((c) => c.put(req, clone)); }
        return response;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("/offline.html"))
      )
    );
    return;
  }

  // Scripts, styles, images: cache first (file names carry a version), refresh in the background.
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((response) => {
        if (response.ok) { const clone = response.clone(); caches.open(CACHE).then((c) => c.put(req, clone)); }
        return response;
      });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => caches.match(req, { ignoreSearch: true }).then((h) => h || new Response("", { status: 503 })));
    })
  );
});
