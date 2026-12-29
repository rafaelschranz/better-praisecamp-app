// Zwischenspeicher für die Gruppen. Er sieht nur eine Raumnummer (Hash des Gruppencodes),
// zufällige Kennungen und verschlüsselte Texte. Namen und Orte kann er nicht lesen.
// Pro Person gibt es nur den letzten Eintrag. Mit k bleibt er, bis die Person ihn löscht, höchstens 7 Tage.
// Einträge ohne k (ältere Version der App) verfallen nach einer Stunde. Eine abgemeldete Kennung bleibt gesperrt,
// damit ein vergessener Tab sie nicht wieder einträgt. Wer neu einschaltet, bekommt eine neue.
// Wer OwnTracks verbindet, meldet mit w eine zweite Kennung an. Dort landen die Standorte aus dem Hintergrund,
// mit einem eigenen Schlüssel verschlüsselt. Ohne Anmeldung verwirft der Server sie.
// Admin ist, wer die Gruppe erstellt oder das Admin-Passwort kennt. Der Admin-Code entsteht auf dem Gerät aus dem Passwort. Der Server kennt nur den Hash des Admin-Codes und prüft ihn beim Entfernen.
import { createHash } from 'node:crypto';
import { getCache } from '@vercel/functions';

const TTL = 7 * 86400, SHORT = 3600, MAX = 300, ROOM = /^[0-9a-f]{64}$/, ID = /^[\w-]{22}$/, TEXT = /^[\w-]{0,9400}$/ /* ein Kopf für den Regen braucht am meisten */, BOX = /^[A-Za-z0-9+/]{60,1200}={0,2}$/, KEEP = 3;
const queue = new Map();
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

const mem = new Map();
async function write(room, all) {
  await getCache().set('group:' + room, all, { ttl: TTL, name: 'group' });
  mem.delete(room); mem.set(room, { all: { ...all }, t: Date.now() }); if (mem.size > 200) mem.delete(mem.keys().next().value);
}
async function read(room) {
  const now = Date.now(), m = mem.get(room), got = await getCache().get('group:' + room), all = { ...(got || m?.all) };
  // Liest der Speicher noch einen alten Stand, gilt das Neuere, das hier eben geschrieben wurde
  if (got && m) for (const [i, e] of Object.entries(m.all)) if (all[i] ? all[i].t < e.t : now - m.t < 5000) all[i] = e;
  return Object.fromEntries(Object.entries(all).filter(([, e]) => e.a || now - e.t < (e.x || (e.k && (e.c || e.w)) ? TTL : SHORT) * 1000));
}
// Der Speicher zeigt einen neuen Wert manchmal erst nach bis zu einer Sekunde. Der Admin liegt darum in einem
// eigenen Eintrag, damit ihn kein Standort überschreibt (früher _a in der Gruppe).
const wait = ms => new Promise(ok => setTimeout(ok, ms)), LAG = 1200, admins = new Map();
async function admin(room, all, fresh) {
  const m = admins.get(room); if (!fresh && m && Date.now() - m.t < 30000) return m.a;
  const a = (await getCache().get('admin:' + room))?.a || all._a?.a || '';
  if (a) { admins.set(room, { a, t: Date.now() }); if (admins.size > 500) admins.delete(admins.keys().next().value); }
  return a;
}
const setAdmin = async (room, a) => { await getCache().set('admin:' + room, { a }, { ttl: 60 * 86400, name: 'admin' }); admins.set(room, { a, t: Date.now() }); };
const answer = async (room, all) => json({ now: Date.now(), adm: await admin(room, all), m: Object.entries(all).filter(([, e]) => !e.a).map(([i, e]) => e.z ? [i, e.t, '', -1] : e.w ? [i, e.t, '', e.o] : [i, e.t, e.c]) });

// Schreibzugriffe auf dieselbe Gruppe nacheinander, damit sie sich nicht überschreiben
function inTurn(room, job) {
  const p = (queue.get(room) || Promise.resolve()).then(job, job), tail = p.catch(() => {});
  queue.set(room, tail); tail.then(() => { if (queue.get(room) === tail) queue.delete(room); });
  return p;
}

export async function GET(req) {
  const room = new URL(req.url).searchParams.get('r') || '';
  return ROOM.test(room) ? answer(room, await read(room)) : json({ error: 'room' }, 400);
}

// OwnTracks zeigt bei jeder Fehlermeldung ein Fenster, darum ist die Antwort immer eine leere Liste
async function track(req, r, i) {
  let c = ''; try { const s = await req.text(), d = s.length < 2000 && JSON.parse(s); if (d?._type === 'encrypted') c = String(d.data); } catch {}
  if (ROOM.test(r) && ID.test(i) && BOX.test(c)) await inTurn(r, async () => {
    const all = await read(r), e = all[i]; if (!e?.w) return;
    // OwnTracks schickt auch anderes als Standorte. Was es ist, sieht der Server nicht, darum bleiben die letzten drei.
    const t = Date.now(); all[i] = { ...e, t, o: [...e.o, [t, c]].slice(-KEEP) };
    await write(r, all);
  });
  return json([]);
}

export async function POST(req) {
  const q = new URL(req.url).searchParams; if (q.has('i')) return track(req, q.get('r') || '', q.get('i'));
  let d; try { const s = await req.text(); if (s.length > 9800) return json({ error: 'size' }, 413); d = JSON.parse(s); } catch { return json({ error: 'json' }, 400); }
  const hash = d && ID.test(d.a) ? createHash('sha256').update(d.a).digest('hex') : '';
  if (hash && d.i === undefined && ROOM.test(d.r)) return inTurn(d.r, async () => { // Admin werden, solange es keinen gibt, oder als Admin den Code wechseln (n)
    const all = await read(d.r), next = ID.test(d.n) ? createHash('sha256').update(d.n).digest('hex') : '';
    let now = await admin(d.r, all, true); if (!now || next) { /* könnte noch der alte Stand sein: vor dem Wechsel nochmals lesen */ await wait(LAG); now = await admin(d.r, await read(d.r), true); }
    if (d.n !== undefined && (!next || (now && now !== hash))) return json({ error: 'admin' }, 403);
    if (!now || next) await setAdmin(d.r, next || hash);
    return answer(d.r, all);
  });
  if (!d || typeof d.c !== 'string' || !ROOM.test(d.r) || !ID.test(d.i) || !TEXT.test(d.c) || (d.w !== undefined && (!ID.test(d.w) || d.w === d.i))) return json({ error: 'input' }, 400);
  return inTurn(d.r, async () => {
    const all = await read(d.r);
    if (!(d.i in all) && d.c && Object.values(all).filter(e => e.c).length >= MAX) return json({ error: 'full' }, 409);
    if (d.z && (d.c || !hash || await admin(d.r, all, true) !== hash)) return json({ error: 'admin' }, 403);
    if (d.c && all[d.i]?.x) return answer(d.r, all);
    // Leerer Text heisst: zeigt den Standort nicht mehr
    all[d.i] = { t: Date.now(), c: d.c, ...(d.k === 1 && { k: 1 }), ...(!d.c && { x: 1 }), ...(!d.c && (d.z || all[d.i]?.z) && { z: 1 }) };
    // Höchstens 200 Sperren aufbewahren, die ältesten fallen weg
    for (const [i] of Object.entries(all).filter(([, e]) => e.x).sort((a, b) => b[1].t - a[1].t).slice(200)) delete all[i];
    if (d.w && !d.c) { if (all[d.w]?.w) delete all[d.w]; }
    else if (d.w && !all[d.w] && Object.values(all).filter(e => e.w).length < MAX) all[d.w] = { t: Date.now(), c: '', k: 1, w: 1, o: [] };
    await write(d.r, all);
    if (d.z) { // Entfernen muss halten: nachsehen, ob ein gleichzeitiger Eintrag es überschrieben hat
      await wait(LAG); const seen = await read(d.r);
      if (!seen[d.i]?.z) { if (d.w) delete seen[d.w]; seen[d.i] = all[d.i]; await write(d.r, seen); }
    }
    return answer(d.r, all);
  });
}
