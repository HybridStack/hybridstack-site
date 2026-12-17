/* Hybrid Stack — offline-capable service worker (v2) */
const CACHE_NAME = "hybridstack-v27";
const PRECACHE_URLS = [
  "/",
  "/assets/css/style.css?v=20261216g",
  "/assets/js/main.js?v=20261216g",
  "/assets/js/theme.js",
  "/assets/js/schema.js",
  "/assets/img/favicon.svg",
  "/assets/img/icon-192.png",
  "/assets/img/icon-512.png",
  "/manifest.webmanifest"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      var hadOldCache = names.some(function (name) { return name !== CACHE_NAME; });
      return Promise.all(
        names.filter(function (name) { return name !== CACHE_NAME; })
          .map(function (name) { return caches.delete(name); })
      ).then(function () {
        return self.clients.claim().then(function () {
          if (!hadOldCache) return; // first install, nothing stale to refresh
          // A newer build just took over an already-open page. Its current JS
          // may be an old cached bundle (no controllerchange listener), so
          // refresh the clients here to make sure the fresh assets actually
          // apply instead of waiting for a manual reload.
          return self.clients.matchAll({ type: "window", includeUncontrolled: true })
            .then(function (clients) {
              clients.forEach(function (client) {
                if (client && client.url && client.url.indexOf(self.location.origin) === 0) {
                  try { client.navigate(client.url); } catch (e) {}
                }
              });
            });
        });
      });
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = event.request.url;
  if (url.startsWith("https://fonts.googleapis.com") ||
      url.startsWith("https://fonts.gstatic.com")) {
    return; // let the browser handle Google Fonts
  }

  // Navigations: network first so returning visitors always get fresh HTML.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put("/", copy);
        });
        return response;
      }).catch(function () {
        return caches.match("/");
      })
    );
    return;
  }

  // Static assets: cache first (URLs are versioned, so this stays safe).
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, copy);
        });
        return response;
      });
    })
  );
});
