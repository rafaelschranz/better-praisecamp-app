// Fotoalben auf dem Immich-Server. Der API-Schlüssel (IMMICH_KEY) und der Link zum Camp-Album (IMMICH_CAMP, "slug=…")
// stehen nur in den Umgebungsvariablen von Vercel. Antwort gibt es nur für eine Gruppe, die es schon gibt.
//   { r }            Link zum Album vom ganzen Camp
//   { r, id, name }  Link zum eigenen Album der Gruppe, beim ersten Mal wird es angelegt
//   { …, in }        Album einer Kleingruppe, in ist die id der Gruppe. Unteralben kennt Immich nicht, darum steht der
//                    Pfad im Namen: "PraiseCamp 26 / Gruppe von Rafi / Mädels"
// Die id ist ein Hash des Gruppencodes, nur Mitglieder kennen sie. Sie steht in der Beschreibung des Albums,
// darum bekommt dieselbe Gruppe immer wieder dasselbe Album.
import { getCache } from '@vercel/functions';

const HOST = 'https://immich.wnw.li', MARK = 'Praisecamp-App ', MAX = 200, TOP = 'PraiseCamp 26';
const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });

async function immich(path, body) {
  const r = await fetch(`${HOST}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-api-key': process.env.IMMICH_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
  return r.json();
}
const oldest = a => a.sort((x, y) => x.createdAt.localeCompare(y.createdAt))[0];
// Zwei Handys gleichzeitig: Es gilt das ältere Album
async function find(id) { const all = (await immich('albums')).filter(a => a.description?.startsWith(MARK)); return { n: all.length, album: oldest(all.filter(a => a.description === MARK + id)) }; }

export async function POST(req) {
  let d; try { const s = await req.text(); d = s.length < 600 && JSON.parse(s); } catch {}
  if (!/^[0-9a-f]{64}$/.test(d?.r)) return json({ error: 'input' }, 400);
  const group = await getCache().get('group:' + d.r); if (!group || !Object.keys(group).length) return json({ error: 'group' }, 404);
  if (d.id === undefined) return process.env.IMMICH_CAMP ? json({ link: process.env.IMMICH_CAMP }) : json({ error: 'camp' }, 404);
  const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!/^[0-9a-f]{32}$/.test(d.id) || !name || (d.in !== undefined && !/^[0-9a-f]{32}$/.test(d.in))) return json({ error: 'input' }, 400);
  if (!process.env.IMMICH_KEY) return json({ error: 'key' }, 503);
  try {
    let { n, album } = await find(d.id);
    if (!album) {
      if (n >= MAX) return json({ error: 'full' }, 429);
      const over = d.in ? (await find(d.in)).album?.albumName : TOP; if (!over) return json({ error: 'parent' }, 409);
      await immich('albums', { albumName: `${over} / ${name}`, description: MARK + d.id }); album = (await find(d.id)).album;
    }
    const link = async () => oldest((await immich('shared-links?albumId=' + album.id)).filter(l => l.album?.id === album.id && l.allowUpload && !l.password && !l.expiresAt));
    if (!await link()) await immich('shared-links', { type: 'ALBUM', albumId: album.id, allowUpload: true, allowDownload: true, showMetadata: true });
    return json({ link: 'key=' + (await link()).key });
  } catch (e) { console.error('Immich:', e.message); return json({ error: 'immich' }, 502); }
}
