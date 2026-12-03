/*
 * Service worker de Gastos compartidos.
 *
 * - Guarda la app en el móvil para que se abra sin conexión (los datos se guardan aparte,
 *   en la propia app). Las páginas se piden siempre primero a internet, así que las
 *   versiones nuevas llegan solas; solo sin conexión se usa la copia.
 * - Recibe los avisos (push) y los enseña; al tocarlos abre la app.
 */

const CACHE = 'gastos-app-v1';

/** Lo que se espera a internet al abrir la app antes de usar la copia guardada. */
const NAVIGATION_WAIT_MS = 3000;

/** Marca de que hay archivos viejos por borrar cuando se abra la versión nueva. */
const PRUNE_LATER = '/__limpiar-pendiente';

/**
 * Cada versión trae archivos nuevos en assets/ y los viejos ya no se usan. Al llegar una versión
 * nueva se borran del móvil los que no estén en su lista (app-files.json, la genera vite.config.ts).
 * El lector de tickets (ocr/) y los iconos se quedan.
 */
async function pruneOldFiles(cache) {
  try {
    const res = await fetch('/app-files.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const keep = new Set(await res.json());
    if (keep.size === 0) return;
    for (const req of await cache.keys()) {
      const path = new URL(req.url).pathname;
      if (path.startsWith('/assets/') && !keep.has(path)) await cache.delete(req);
    }
  } catch {
    // Sin conexión o sin lista: se limpiará en la próxima versión.
  }
}

// Al instalarse guarda ya la página y sus archivos, para que la próxima vez se abra sin conexión.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        const response = await fetch('/', { cache: 'no-cache' });
        if (!response.ok) return;
        const html = await response.clone().text();
        await cache.put('/', response);
        const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
        await cache.addAll([...new Set(assets)]);
      } catch {
        // Sin conexión al instalar: se guardará en la próxima visita.
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('gastos-app-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Solo lo de la propia web: los datos (Supabase) nunca se guardan aquí.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Se pide la página a internet, pero si en unos segundos no llega (poca cobertura) se abre
    // la guardada; la de internet, cuando llegue, queda guardada para la próxima vez.
    const fetched = fetch(request);
    // Copia para guardarla, sacada antes de que la página empiece a leer la respuesta.
    const forCache = fetched.then((r) => r.clone());
    let decide;
    /** true si al final se abrió la copia guardada (la versión de antes). */
    const servedCopy = new Promise((resolve) => (decide = resolve));
    event.respondWith(
      (async () => {
        const cached = await caches.match('/', { ignoreVary: true });
        if (!cached) {
          decide(false);
          return fetched.catch(() => Response.error());
        }
        const slow = new Promise((resolve) => setTimeout(() => resolve(null), NAVIGATION_WAIT_MS));
        const first = await Promise.race([fetched.then((r) => (r.ok ? r : null), () => null), slow]);
        decide(!first);
        return first || cached;
      })(),
    );
    // Guardar la página nueva y limpiar no hace esperar a abrirla.
    event.waitUntil(
      (async () => {
        const response = await forCache;
        if (!response.ok) return;
        const cache = await caches.open(CACHE);
        const before = await cache.match('/', { ignoreVary: true });
        const changed = !before || (await before.text()) !== (await response.clone().text());
        await cache.put('/', response);
        // Si está abierta la versión de antes, sus archivos aún hacen falta: se limpia la próxima vez.
        if (await servedCopy) {
          if (changed) await cache.put(PRUNE_LATER, new Response(''));
        } else if (changed || (await cache.match(PRUNE_LATER))) {
          await pruneOldFiles(cache);
          await cache.delete(PRUNE_LATER);
        }
      })().catch(() => undefined),
    );
    return;
  }

  // Archivos con nombre que cambia en cada versión (assets/) y el lector de tickets: se
  // guardan la primera vez y luego se sirven del móvil.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/ocr/') || /\.(png|svg|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, { ignoreVary: true });
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      })(),
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Gastos compartidos', body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Gastos compartidos', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag,
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          if ('navigate' in client) await client.navigate(target).catch(() => undefined);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
