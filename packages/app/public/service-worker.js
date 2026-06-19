const CACHE_NAME = "paseo-pwa-v1";
const SHELL_URLS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/pwa-icon-192.png",
  "/pwa-icon-512.png",
  "/apple-touch-icon.png",
];

// Allow clients to force update by sending a message
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting" || event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request, event));
    return;
  }

  event.respondWith(handleAsset(request, event));
});

function handleNavigation(request, event) {
  // Network-first for navigation to ensure fresh content
  return fetch(request)
    .then((response) => {
      if (!response.ok) throw new Error("Network response not ok");
      event.waitUntil(cacheResponse("/index.html", response.clone()));
      return response;
    })
    .catch(() => caches.match("/index.html").then((response) => response ?? caches.match("/")));
}

function handleAsset(request, event) {
  return caches.match(request).then((cachedResponse) => {
    const fetchPromise = fetch(request)
      .then((response) => {
        if (response.ok) {
          event.waitUntil(cacheResponse(request, response.clone()));
        }
        return response;
      })
      .catch(() => cachedResponse);

    return cachedResponse ?? fetchPromise;
  });
}

function cacheResponse(request, response) {
  return caches.open(CACHE_NAME).then((cache) => cache.put(request, response));
}
