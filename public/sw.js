/* Service worker di PRAMA Scouting.
 *
 * Regola di privacy: in cache vanno SOLO la struttura dell'app (codice, stili, icone) e due pagine
 * senza dati personali: /campo (modulo vuoto per la modalità campo) e /offline. Nessuna pagina con
 * profili, schede, report, foto o video viene mai salvata sul dispositivo. Le chiamate /api e i
 * dati delle pagine (RSC) passano sempre dalla rete.
 */
const VERSION = "prama-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGES_CACHE = `${VERSION}-pages`;
const OFFLINE_PAGES = ["/campo", "/offline"];
const PRECACHE = [
  "/offline",
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/badge-96.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined)));
      await cachePage("/offline");
      await cachePage("/campo");
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

/** Salva una delle pagine senza dati e i file statici che usa. Ignora redirect (es. login). */
async function cachePage(path) {
  try {
    const response = await fetch(path, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok || response.redirected || response.type !== "basic") return false;
    const html = await response.clone().text();
    await (await caches.open(PAGES_CACHE)).put(path, response);
    const assets = Array.from(new Set(html.match(/\/_next\/static\/[^"'\s)]+/g) || []));
    const staticCache = await caches.open(STATIC_CACHE);
    await Promise.all(
      assets.map(async (url) => {
        if (await staticCache.match(url)) return;
        await staticCache.add(url).catch(() => undefined);
      }),
    );
    return true;
  } catch {
    return false;
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "WARM_FIELD_MODE") event.waitUntil(cachePage("/campo"));
  if (data.type === "CLEAR_PAGES") event.waitUntil(caches.delete(PAGES_CACHE));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // File statici con nome versionato: prima la cache, poi la rete.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Navigazione: sempre dalla rete. Senza rete: /campo dalla cache, altrimenti la pagina /offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (OFFLINE_PAGES.includes(url.pathname) && response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(PAGES_CACHE).then((c) => c.put(url.pathname, copy));
          }
          return response;
        } catch {
          const pages = await caches.open(PAGES_CACHE);
          if (url.pathname === "/campo") {
            const hit = await pages.match("/campo");
            if (hit) return hit;
          }
          return (await pages.match("/offline")) || new Response("Nessuna connessione", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
      })(),
    );
  }
});

// Notifiche push: il testo non contiene mai nomi o dati degli atleti.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  const title = data.title || "PRAMA Scouting";
  const options = {
    body: data.body || "Hai un aggiornamento nel gestionale.",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    tag: data.tag || "prama",
    data: { url: data.url || "/" },
  };
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, options);
      if (typeof data.count === "number" && self.navigator && "setAppBadge" in self.navigator) {
        try {
          await self.navigator.setAppBadge(data.count);
        } catch {}
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) return client.navigate(target);
          return;
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
