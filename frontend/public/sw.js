const CACHE_NAME = "skillprep-offline-v1";
const OFFLINE_URLS = ["/notes", "/flashcards", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const isCacheTarget =
    url.pathname.startsWith("/notes") ||
    url.pathname.startsWith("/flashcards") ||
    url.pathname.startsWith("/api/notes") ||
    url.pathname.startsWith("/api/personal-notes") ||
    url.pathname.startsWith("/api/flashcards");

  if (!isCacheTarget) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
