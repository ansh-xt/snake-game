/* eslint-disable no-restricted-globals */
(() => {
  "use strict";

  const VERSION = "snake-site-v1";
  const CORE_ASSETS = [
    "./",
    "./index.html",
    "./styles.css",
    "./script.js",
    "./manifest.webmanifest",
    "./icon.svg",
  ];

  self.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(VERSION);
        await cache.addAll(CORE_ASSETS);
        self.skipWaiting();
      })(),
    );
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
        self.clients.claim();
      })(),
    );
  });

  self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);
    // Only handle same-origin requests.
    if (url.origin !== self.location.origin) return;

    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) {
          // Revalidate in background.
          event.waitUntil(
            (async () => {
              try {
                const fresh = await fetch(req);
                if (fresh && fresh.ok) await cache.put(req, fresh.clone());
              } catch {
                // ignore
              }
            })(),
          );
          return cached;
        }

        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) await cache.put(req, fresh.clone());
          return fresh;
        } catch {
          // Offline fallback to the main page if navigation.
          if (req.mode === "navigate") {
            return (await cache.match("./index.html")) || Response.error();
          }
          return Response.error();
        }
      })(),
    );
  });
})();

