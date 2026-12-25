// Youooo Games service worker: installable app, and every game playable offline.
const CACHE = "ygames-v45";
const PRECACHE = [
  "/track.js",
  "/",
  "/index.html",
  "/games.html",
  "/dashboard.html",
  "/domino.html",
  "/iq-challenge.html",
  "/iq.css?v=1",
  "/iq-engine.js?v=1",
  "/iq.js?v=1",
  "/thumbs/iq-challenge.webp",
  "/chess.html",
  "/checkers.html",
  "/snake.html",
  "/juice-rush.html",
  "/juice-rush.js?v=2",
  "/merge-fruit.html",
  "/gems-crush.html",
  "/mesopotamia-mahjong.html",
  "/stickman-odyssey.html",
  "/stickman-math.html",
  "/ink-riot.html",
  "/offline.html",
  "/apple-touch-icon.png",
  "/arcade.css?v=6",
  "/arcade.js?v=4",
  "/online-room.js?v=1",
  "/chess-engine.js?v=2",
  "/domino.css?v=1",
  "/domino-engine.js?v=1",
  "/domino.js?v=2",
  "/party-room.js?v=1",
  "/gems-core.js?v=2",
  "/gems-levels.js?v=1",
  "/gems-crush.js?v=5",
  "/favicon-48.png",
  "/holiday.js?v=2",
  "/icon-192.png",
  "/icon-512.png",
  "/install.js?v=1",
  "/mesopotamia-mahjong.css?v=20261208-safe",
  "/mesopotamia-mahjong.js?v=20261206-music",
  "/mahjong-music.js?v=3",
  "/platform.css?v=20261208-shop",
  "/platform.js?v=20261225-dt",
  "/stickman-odyssey-levels.js?v=20261206m",
  "/stickman-odyssey.css?v=20261206q",
  "/stickman-odyssey.js?v=20261208a",
  "/stickman-math.css?v=6",
  "/stickman-phone.css?v=2",
  "/stickman-math.js?v=9",
  "/ink-riot.css?v=1",
  "/ink-riot.js?v=1",
  "/thumbs/checkers.webp",
  "/thumbs/chess.webp",
  "/thumbs/domino.webp",
  "/thumbs/gems-crush.webp",
  "/thumbs/juice-rush.webp",
  "/thumbs/merge-fruit.webp",
  "/thumbs/mesopotamia-mahjong.webp",
  "/thumbs/snake.webp",
  "/thumbs/stickman-odyssey.webp",
  "/thumbs/stickman-math.webp",
  "/thumbs/ink-riot.webp",
  "/thumbs/cluck-climb.webp",
  "/thumbs/primal-fear-vr.webp",
  "/thumbs/starcradle-vr.webp",
  "/thumbs/dumtek-vr.webp",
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
      // no-cache: always ask the server (skips the browser's 10-minute page cache) so updates show up right away
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then((response) => {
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
