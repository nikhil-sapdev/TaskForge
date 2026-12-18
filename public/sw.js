/* TaskForge service worker: offline app shell + static asset cache.
   All paths are relative to the service worker scope, so the app works
   both at the site root and under a sub-path such as /TaskForge/. */
const CACHE = "taskforge-v2";
const SCOPE = self.registration.scope;
const url = (path) => new URL(path, SCOPE).href;
const SHELL = [
  url(""),
  url("login/"),
  url("signup/"),
  url("offline/"),
  url("manifest.webmanifest"),
  url("icons/icon-192.png"),
  url("icons/icon-512.png"),
  url("icons/apple-touch-icon.png"),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;
  // Only handle requests inside the app scope.
  if (!requestUrl.href.startsWith(SCOPE)) return;
  // Never cache Next.js dev/HMR endpoints or API routes.
  if (requestUrl.pathname.includes("/_next/webpack-hmr") || requestUrl.pathname.includes("/api/")) return;

  // Page navigations: network first, then cached page, then offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          for (const fallback of [url(""), url("offline/")]) {
            const page = await caches.match(fallback);
            if (page) return page;
          }
          return Response.error();
        })
    );
    return;
  }

  // Static assets: cache first, then network (and store the result).
  if (
    requestUrl.pathname.includes("/_next/static/") ||
    requestUrl.pathname.includes("/icons/") ||
    requestUrl.pathname.endsWith("/manifest.webmanifest")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached || Response.error());
      })
    );
  }
});
