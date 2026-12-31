// Lets Been There open with no signal, and keeps map tiles you've already viewed.
const APP = 'beenthere-app-1', TILES = 'beenthere-tiles-1', MAX = 500;
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(APP).then(c => Promise.allSettled(['./', 'icon.png', 'manifest.webmanifest'].map(u => c.add(u)))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('beenthere-') && k !== APP && k !== TILES) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') e.respondWith(tile(e));
  else if (u.origin === location.origin) e.respondWith(app(e.request));
});
async function app(req) {
  const c = await caches.open(APP);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }
  catch (err) { return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && await c.match('./')) || Response.error(); }
}
async function tile(e) {
  const c = await caches.open(TILES), hit = await c.match(e.request);
  const fresh = hit && Date.now() - Date.parse(hit.headers.get('date') || 0) < 7 * 864e5;
  if (fresh) return hit;
  try {
    const r = await fetch(e.request);
    if (r.ok) {
      const copy = r.clone();
      e.waitUntil((async () => { await c.put(e.request, copy); const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - MAX))) await c.delete(x); })().catch(() => {}));
    }
    return r;
  } catch (err) { return hit || Response.error(); }
}
