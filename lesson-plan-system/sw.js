const CACHE_NAME = "wat-ratbamrung-plan-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/mock-data.js",
  "./js/api.js",
  "./js/app.js",
  "./img/garuda.jpg",
  "./manifest.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
