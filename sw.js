// Service worker: makes repeat visits and page changes load from the device
// instead of the network. Free, and it helps most where the connection is slow.
//
//   pages   network first, but if the network takes more than 3 s, the copy
//           saved in the last hour is shown instead. An older copy is shown
//           only when the network fails, so a new deploy is never hidden
//           behind a copy from days ago.
//   assets  served from the saved copy at once, refreshed in the background
//
// Other sites on this domain (the obby game) are left alone.
const CACHE = "site-v3";   // v3 drops the pages v2 saved, some from before the blog went live
// The obby game, and the demo pages: a demo is opened from a QR on paper or from a link in a
// pitch PDF already sitting in a clinic's inbox, so a fix to it must never sit behind an
// hour-old saved copy. Always go to the network for /demo/ and /zapis/.
const SKIP = /^\/(alisa-obby|demo|zapis)\//;
const FRESH_MS = 60 * 60 * 1000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    // Navigation preload: the page request starts while the worker is still
    // waking up, instead of after it.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

// Pages are saved with the time they were saved, so page() can tell how old
// a copy is.
async function savePage(req, res) {
  const headers = new Headers(res.headers);
  headers.set("sw-saved-at", String(Date.now()));
  const body = await res.blob();
  await (await caches.open(CACHE)).put(req, new Response(body, { status: res.status, statusText: res.statusText, headers }));
}

async function fromNetwork(req) {
  const res = await fetch(req);
  if (res.ok && res.type === "basic") (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

async function page(e) {
  const req = e.request;
  const net = (async () => {
    const res = (await e.preloadResponse) || await fetch(req);
    if (res.ok && res.type === "basic") e.waitUntil(savePage(req, res.clone()));
    return res;
  })();
  const saved = await caches.match(req, { ignoreSearch: true });
  if (!saved) return net;
  const fallback = net.catch(() => saved);
  if (Date.now() - Number(saved.headers.get("sw-saved-at") || 0) > FRESH_MS) return fallback;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(saved), 3000));
  return Promise.race([fallback, timeout]);
}

async function asset(req) {
  const saved = await caches.match(req);
  const net = fromNetwork(req);
  if (!saved) return net;
  net.catch(() => {});   // offline: the saved copy is already on its way
  return saved;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || SKIP.test(url.pathname)) return;
  if (req.headers.has("range")) return;  // video seeking: let the browser handle it
  e.respondWith(req.mode === "navigate" ? page(e) : asset(req));
});

// The page sends the links it shows; save those pages quietly so the next
// click opens from the device.
self.addEventListener("message", (e) => {
  const urls = (e.data && e.data.warm) || [];
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const u of urls) {
      const old = await cache.match(u, { ignoreSearch: true });
      if (old && Date.now() - Number(old.headers.get("sw-saved-at") || 0) < FRESH_MS) continue;
      try { const res = await fetch(u); if (res.ok && !res.redirected) await savePage(u, res); } catch (err) { /* offline */ }
    }
  })());
});
