// Offline-Betrieb. Eigene Dateien kommen immer zuerst aus dem Netz, damit ein neues Deployment sofort gilt.
// Der Speicher springt nur ein, wenn das Netz fehlt oder länger als 2,5 Sekunden braucht.
// Die Skripte tragen eine Prüfsumme (?v=…, siehe stamp.mjs). Seite und Skripte werden nur zusammen gespeichert,
// so passen sie immer zueinander. VERSION sorgt dafür, dass der Browser jede neue Seite bemerkt.
const CACHE = 'better-praisecamp-files', WAIT = 2500, VERSION = 'f407e1dd83';
const FILES = ['./', 'info.js?v=b6aff644f3', 'data.js?v=5a59e23262', 'app.js?v=3ba0cbc788', 'locate.js?v=c9dc7bc199', 'events.js?v=c5088c3637', 'plan.js?v=4f8c4c555c', 'push.js?v=3b1bc9c3e8', 'treff.js?v=c3ffaeeb66', 'countdown.js?v=092fb21758', 'group.js?v=8661f056d8', 'fotos.js?v=e73997343a', 'regen.js?v=573edd3579', 'night.js?v=ffa8587f27', 'lib/nacl-fast.min.js', 'manifest.webmanifest', 'icons/192.png'];
const LIBS = ['https://cdnjs.cloudflare.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// Während ein Deployment anläuft, kann ein Server zur neuen Adresse (?v=…) noch die alte Datei liefern. Darum gilt ein
// Skript nur, wenn sein Inhalt zur Prüfsumme passt, sonst wird es nochmals geholt und nie gespeichert.
const fits = async (r, url) => {
  const u = new URL(url, location), v = u.searchParams.get('v'); if (!v || u.origin !== location.origin) return true;
  const h = await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer());
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').startsWith(v);
};
const get = async (req, url, opt) => {
  for (let i = 0; ; i++) {
    const r = await fetch(i ? url : req, i ? { cache: 'reload' } : opt), ok = r.type === 'opaque' || (r.ok && await fits(r, url));
    if (ok || i > 3 || !r.ok) return { r, ok };
    await new Promise(t => setTimeout(t, 600 * (i + 1)));
  }
};

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const all = await Promise.all(FILES.map(async f => { const { r, ok } = await get(f, f, { cache: 'no-cache' }); if (!ok) throw new Error(f); return [f, r]; }));
    const c = await caches.open(CACHE); await Promise.all(all.map(([f, r]) => c.put(f, r)));
  })());
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin;
  if (e.request.method !== 'GET' || (own ? /^\/(api|immich)\//.test(u.pathname) : !LIBS.includes(u.origin))) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  // Fremde Dateien haben die Version im Namen, Lagepläne ändern sich kaum: zuerst der Speicher
  const stored = !own || u.pathname.startsWith('/plan/') || u.searchParams.has('v');
  const load = async () => {
    const { r, ok } = await get(e.request, e.request.url);
    if (ok && key !== './') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(key, c)).catch(() => {})); }
    return r;
  };
  e.respondWith((async () => {
    const old = await caches.match(key);
    if (stored && old && (old.type === 'opaque' || await fits(old, e.request.url))) return old;
    if (!old || stored) return load();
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

// Meldungen (push.js). Abgesagte Treffpunkte merkt sich das Gerät: Die schon geplante Erinnerung meldet dann die Absage
const OFF = 'better-praisecamp-abgesagt';
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil((async () => {
    const id = `/abgesagt/${encodeURIComponent(d.g || '')}`;
    try { const c = await caches.open(OFF); if (d.x) for (const k of [d.g, ...(Array.isArray(d.x) ? d.x : [])]) await c.put(`/abgesagt/${encodeURIComponent(k || '')}`, new Response(d.t)); else {
      const name = String(d.t || '').replace(/^[^:]*: /, ''), day = ((+new Date().toLocaleDateString('en', { day: 'numeric', timeZone: 'Europe/Zurich' }) + 5) % 31) + 26; // 27 bis 31, 1. Januar als 32
      if (Array.isArray(d.n)) for (const [k, on, at] of d.n) await c.put(`/neu/${encodeURIComponent(k)}`, new Response(JSON.stringify([on, at])));
      else {
        const off = await c.match(id), to = await (await c.match(id.replace('abgesagt', 'neu')))?.json(); if (off) d.t = await off.text();
        // Die geplante Erinnerung stammt von vor der Änderung
        else if (to && !to[0]) d.t = `Findet nicht statt: ${name}`;
        else if (to && (to[0] !== day || !String(d.b).startsWith(to[1]))) { d.b = `Neu: ${to[0] === day ? 'heute' : to[0] === day + 1 ? 'morgen' : to[0] === 32 ? 'am 1. Januar' : `am ${to[0]}. Dezember`} um ${to[1]}`; d.t = `Geändert: ${name}`; }
      }
    } } catch {}
    await self.registration.showNotification(String(d.t || 'PraiseCamp'), { body: String(d.b || ''), tag: String(d.g || 'info'), renotify: true, icon: 'icons/192.png', badge: 'icons/192.png', lang: 'de-CH', data: { u: /^#[\w-]+$/.test(d.u) ? d.u : '' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = e.notification.data?.u || '';
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (!w) return self.clients.openWindow('/' + u);
    await w.focus().catch(() => {}); if (u) w.postMessage({ go: u });
  })());
});
