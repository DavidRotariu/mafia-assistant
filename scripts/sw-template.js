// Service worker for the static export. scripts/build-sw.mjs fills in VERSION and PRECACHE and writes out/sw.js.
// Every file of the build is precached, so the app works offline after the first visit.
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const CACHE = `narator-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  // No skipWaiting() here: a new version waits until the Narrator taps "Reload", so it never reloads mid-game.
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("narator-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** "/setup/players" and "/setup/players/" → "/setup/players.html"; "/" → "/index.html". */
const pageFor = (path) => {
  const p = path.replace(/\/$/, "");
  return p === "" ? "/index.html" : p.endsWith(".html") ? p : `${p}.html`;
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      if (req.mode === "navigate") {
        const page = (await cache.match(pageFor(url.pathname))) ?? (await cache.match(url.pathname));
        if (page) return page;
        try {
          return await fetch(req);
        } catch {
          return (await cache.match("/404.html")) ?? (await cache.match("/index.html"));
        }
      }
      // Assets and the router's .txt payloads (fetched with a ?_rsc= query): cache first, then network.
      return (await cache.match(req, { ignoreSearch: true })) ?? fetch(req);
    }),
  );
});
