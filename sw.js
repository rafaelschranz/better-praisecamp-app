// Offline-Betrieb. Eigene Dateien kommen immer zuerst aus dem Netz, damit ein neues Deployment sofort gilt.
// Der Speicher springt nur ein, wenn das Netz fehlt oder länger als 2,5 Sekunden braucht.
// Die Skripte tragen eine Prüfsumme (?v=…, siehe stamp.mjs). Seite und Skripte werden nur zusammen gespeichert,
// so passen sie immer zueinander. VERSION sorgt dafür, dass der Browser jede neue Seite bemerkt.
const CACHE = 'better-praisecamp-files', WAIT = 2500, VERSION = 'a1af1560';
const FILES = ['./', 'info.js?v=6e35d2c0', 'data.js?v=d87c4a05', 'app.js?v=9a4971e4', 'locate.js?v=e2948efe', 'events.js?v=c5088c36', 'plan.js?v=dd07640d', 'countdown.js?v=8422763b', 'group.js?v=81cb4c25', 'lib/nacl-fast.min.js', 'manifest.webmanifest', 'icons/192.png'];
const LIBS = ['https://cdnjs.cloudflare.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin;
  if (e.request.method !== 'GET' || (own ? u.pathname.startsWith('/api/') : !LIBS.includes(u.origin))) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  // Fremde Dateien haben die Version im Namen, Lagepläne ändern sich kaum: zuerst der Speicher
  const stored = !own || u.pathname.startsWith('/plan/') || u.searchParams.has('v');
  const load = async () => {
    const r = await fetch(e.request);
    if ((r.ok || r.type === 'opaque') && key !== './') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(key, c)).catch(() => {})); }
    return r;
  };
  e.respondWith((async () => {
    const old = await caches.match(key);
    if (stored && old) return old;
    if (!old) return load();
    const net = load(); e.waitUntil(net.catch(() => {}));
    return Promise.race([net, new Promise(r => setTimeout(r, WAIT, old))]).then(r => r.ok ? r : old).catch(() => old);
  })());
});

// Nach dem Start die Lagepläne, three.js und die Schrift im Hintergrund holen
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.plans)) return;
  // Skripte früherer Versionen aufräumen
  e.waitUntil(caches.open(CACHE).then(async c => { const keep = FILES.map(f => new URL(f, location).href); for (const q of await c.keys()) if (new URL(q.url).origin === location.origin && /^\/[\w-]+\.js$/.test(new URL(q.url).pathname) && !keep.includes(q.url)) await c.delete(q); }));
  e.waitUntil(caches.open(CACHE).then(async c => { for (const p of e.data.plans) if (!await c.match(p)) await c.add(p).catch(() => {}); for (const u of e.data.libs || []) if (!await c.match(u)) await fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {}); }));
});
