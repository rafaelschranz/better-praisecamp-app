// Meldungen aufs Handy.
//   { i, e, items: [{ k, t, c }] }  Erinnerungen dieses Geräts: e Adresse beim Push-Dienst, k Kennung, t Zeit, c verschlüsselter Text.
//                                   Die Liste ersetzt die vorherige, was fehlt, wird nicht mehr gemeldet.
//   { to: [{ e, c }], ttl }         Sofort melden, z. B. einen neuen Treffpunkt
// Jede Erinnerung wartet als Nachricht in Vercel Queues und kommt zur Zeit t in api/ping.js an.
import { getCache } from '@vercel/functions';
import { send } from '@vercel/queue';
import { goodUrl, goodText, push } from './_push.js';

const WEEK = 7 * 86400, json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req) {
  let d; try { const s = await req.text(); d = s.length < 150000 && JSON.parse(s); } catch {}
  if (!d) return json({ error: 'input' }, 400);
  if (Array.isArray(d.to)) {
    if (d.to.length > 60 || !d.to.every(x => goodUrl(x?.e) && goodText(x.c))) return json({ error: 'input' }, 400);
    const ttl = Math.min(86400, Math.max(60, +d.ttl || 3600));
    return json({ s: await Promise.all(d.to.map(x => push(x.e, x.c, ttl).catch(() => 0))) });
  }
  const now = Date.now(), items = d.items;
  if (!/^[\w-]{22}$/.test(d.i) || !Array.isArray(items) || items.length > 80 || !goodUrl(d.e)) return json({ error: 'input' }, 400);
  if (!items.every(x => /^[\w-]{1,24}$/.test(x?.k) && Number.isFinite(x.t) && x.t < now + WEEK * 1000 - 36e5 && goodText(x.c))) return json({ error: 'input' }, 400);
  const cache = getCache(), old = (await cache.get('push:' + d.i)) || {}, q = {}, fresh = [];
  for (const x of items) { q[x.k] = x.t; if (x.t > now - 6e4 && (old.q?.[x.k] !== x.t || old.e !== d.e)) fresh.push(x); }
  // Zuerst die Liste: Der Empfänger in ping.js schaut dort nach, ob die Erinnerung noch gilt
  await cache.set('push:' + d.i, { e: d.e, q }, { ttl: WEEK, name: 'push' });
  const done = await Promise.allSettled(fresh.map(x => { const wait = Math.max(0, Math.round((x.t - now) / 1000)); return send('ping', { i: d.i, e: d.e, k: x.k, t: x.t, c: x.c }, { idempotencyKey: `${d.i}:${x.k}:${x.t}:${d.e.slice(-24)}`, delaySeconds: wait, retentionSeconds: Math.min(WEEK, wait + 3600) }); }));
  const bad = done.filter(r => r.status === 'rejected');
  if (bad.length) { // nicht geplante wieder aus der Liste nehmen, die App schickt sie nochmals
    console.error('Queue:', bad[0].reason?.message); done.forEach((r, n) => { if (r.status === 'rejected') delete q[fresh[n].k]; });
    await cache.set('push:' + d.i, { e: d.e, q }, { ttl: WEEK, name: 'push' }); return json({ error: 'queue' }, 503);
  }
  return json({ n: fresh.length });
}
