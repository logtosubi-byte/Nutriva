/* NUTRIVA - sw.js : offline support */
"use strict";

const PREFIX = "nutriva-shell-";
const CACHE = PREFIX + "v1";

// Relative paths, so this works under the GitHub Pages repository path
const FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./db.js",
  "./foods.js",
  "./app.js",
  "./extras.js",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        // Only remove NUTRIVA's old caches, never another app's
        keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
            .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Try the internet first, and use the saved copy if offline or very slow
async function respond(request) {
  const cache = await caches.open(CACHE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(request.url, {
      cache: "no-cache",
      signal: controller.signal
    });
    if (response.ok) {
      await cache.put(request.url, response.clone()).catch(() => {});
      return response;
    }
    return (await cache.match(request, { ignoreSearch: true })) || response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    if (request.mode === "navigate") {
      const page = await cache.match("./index.html");
      if (page) return page;
    }
    return Response.error();
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET") return;
  if (!url.href.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});
