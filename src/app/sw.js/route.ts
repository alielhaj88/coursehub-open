/* Serves /sw.js with a per-build cache name (SW_BUILD is inlined by next.config at build time).
   A byte-identical worker would never reinstall, leaving the offline page and its assets from an old build. */

const BUILD = process.env.SW_BUILD ?? "dev";

const source = `// CourseHub service worker. VERSION changes with every build, so a deploy installs a fresh worker,
// re-caches the offline page with its new assets and drops the previous build's cache on activate.
const VERSION = "ch-__BUILD__";
const PRECACHE = ["/", "/offline", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png", "/favicon.ico", "/icon.svg", "/apple-icon.png"];

// The offline page must render with its own styles and scripts, so cache the assets it references too.
async function precache() {
  const cache = await caches.open(VERSION);
  await Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => {})));
  const page = await cache.match("/offline");
  if (!page) return;
  const html = await page.text();
  const assets = [...new Set([...html.matchAll(/["'(](\\/_next\\/static\\/[^"'()\\s\\\\]+)/g)].map((m) => m[1]))];
  await Promise.all(assets.map((url) => cache.add(url).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Hashed build assets and icons never change under the same URL: cache-first. The favicon and Apple icon
  // carry a content hash in their query, so they match the precached copy whatever the query.
  const appIcon = url.pathname === "/icon.svg" || url.pathname === "/favicon.ico" || url.pathname === "/apple-icon.png";
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || appIcon) {
    event.respondWith(
      caches.match(req, { ignoreSearch: appIcon }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages: network-first, then the last cached copy, then the offline page.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/offline"))),
    );
  }
  // Everything else goes straight to the network.
});
`;

export function GET() {
  return new Response(source.replace("__BUILD__", BUILD), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
