// Zwischenspeicher für die Gruppen. Er sieht nur eine Raumnummer (Hash des Gruppencodes),
// zufällige Kennungen und verschlüsselte Texte. Namen und Orte kann er nicht lesen.
// Pro Person gibt es nur den letzten Eintrag. Mit k bleibt er, bis die Person ihn löscht, höchstens 7 Tage.
// Abmeldungen und Einträge ohne k (ältere Version der App) verfallen nach einer Stunde.
import { getCache } from '@vercel/functions';

const TTL = 7 * 86400, SHORT = 3600, MAX = 100, ROOM = /^[0-9a-f]{64}$/, ID = /^[\w-]{22}$/, TEXT = /^[\w-]{0,600}$/;
const queue = new Map();
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function read(room) {
  const now = Date.now(), all = (await getCache().get('group:' + room)) || {};
  return Object.fromEntries(Object.entries(all).filter(([, e]) => now - e.t < (e.k && e.c ? TTL : SHORT) * 1000));
}
const answer = all => json({ now: Date.now(), m: Object.entries(all).map(([i, e]) => [i, e.t, e.c]) });

// Schreibzugriffe auf dieselbe Gruppe nacheinander, damit sie sich nicht überschreiben
function inTurn(room, job) {
  const p = (queue.get(room) || Promise.resolve()).then(job, job), tail = p.catch(() => {});
  queue.set(room, tail); tail.then(() => { if (queue.get(room) === tail) queue.delete(room); });
  return p;
}

export async function GET(req) {
  const room = new URL(req.url).searchParams.get('r') || '';
  return ROOM.test(room) ? answer(await read(room)) : json({ error: 'room' }, 400);
}

export async function POST(req) {
  let d; try { const s = await req.text(); if (s.length > 1000) return json({ error: 'size' }, 413); d = JSON.parse(s); } catch { return json({ error: 'json' }, 400); }
  if (!d || typeof d.c !== 'string' || !ROOM.test(d.r) || !ID.test(d.i) || !TEXT.test(d.c)) return json({ error: 'input' }, 400);
  return inTurn(d.r, async () => {
    const all = await read(d.r);
    if (!(d.i in all) && Object.keys(all).length >= MAX) return json({ error: 'full' }, 409);
    // Leerer Text heisst: zeigt den Standort nicht mehr
    all[d.i] = { t: Date.now(), c: d.c, ...(d.k === 1 && { k: 1 }) };
    await getCache().set('group:' + d.r, all, { ttl: TTL, name: 'group' });
    return answer(all);
  });
}
