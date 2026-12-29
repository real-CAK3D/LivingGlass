// Keeps a copy of the page for when there is no connection. The newest version always wins while there is one.
const KEEP = 'weatherglass-1', PAGE = /\/(index\.html)?$|\.(js|css|json|bin|jpg|webp|png)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('weatherglass-') && k !== KEEP) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || (u.origin !== location.origin && !u.href.startsWith('https://real-cak3d.github.io/LivingGlass/models/')) || !PAGE.test(u.pathname)) return;
  e.respondWith((async () => { const box = await caches.open(KEEP), key = u.origin + u.pathname; try { let r = await fetch(e.request); for (const wait of [300, 900, 2000]) { if (r.status < 500) break; await new Promise(f => setTimeout(f, wait)); r = await fetch(e.request.url); } if (r.status === 200) e.waitUntil(box.put(key, r.clone()).catch(() => {})); return r; } catch (x) { const old = await box.match(key); if (old) return old; throw x; } })());
});
