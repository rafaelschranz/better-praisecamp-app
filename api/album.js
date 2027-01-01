// Fotoalben der Gruppen auf dem Immich-Server. Der API-Schlüssel (IMMICH_KEY) steht nur in den Umgebungsvariablen von Vercel. Antwort gibt es nur für eine Gruppe, die es schon gibt.
//   { r, id, name }  Link zum eigenen Album der Gruppe, beim ersten Mal wird es angelegt
//   { …, in }        Album einer Kleingruppe, in ist die id der Gruppe. Unteralben kennt Immich nicht, darum steht der
//                    Pfad im Namen: "PraiseCamp 26 / Gruppe von Rafi / Mädels"
//   { r, id, name, neu: 1 }  Album der Gruppe umbenennen, samt den Alben der Kleingruppen darunter
//   { r, id, kopf: 1 }  Bild für «Let it rain»: das neuste Foto im Album mit der Beschreibung "Praisecamp-App kopf <id>", sonst 404
// Die id ist ein Hash des Gruppencodes, nur Mitglieder kennen sie. Sie steht in der Beschreibung des Albums,
// darum bekommt dieselbe Gruppe immer wieder dasselbe Album.
import { getCache } from '@vercel/functions';

const HOST = 'https://immich.wnw.li', MARK = 'Praisecamp-App ', MAX = 200, TOP = 'PraiseCamp 26';
const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });

async function immich(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(`${HOST}/api/${path}`, { method, headers: { 'x-api-key': process.env.IMMICH_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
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
  if (d.kopf === 1) {
    if (!/^[0-9a-f]{32}$/.test(d.id)) return json({ error: 'input' }, 400);
    try {
      const { album } = await find('kopf ' + d.id); if (!album) return json({ error: 'kein' }, 404);
      const a = (await immich('search/metadata', { albumIds: [album.id], type: 'IMAGE', size: 100 })).assets.items.sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0]; if (!a) return json({ error: 'kein' }, 404);
      const get = p => fetch(`${HOST}/api/assets/${a.id}/${p}`, { headers: { 'x-api-key': process.env.IMMICH_KEY }, signal: AbortSignal.timeout(10000) });
      let r = await get('original'); if (!/^image\/(png|jpeg|webp)/.test(r.headers.get('content-type')) || +r.headers.get('content-length') > 4e6) r = await get('thumbnail?size=preview'); if (!r.ok) throw new Error('kopf ' + r.status);
      return new Response(await r.arrayBuffer(), { headers: { 'Content-Type': r.headers.get('content-type'), 'Cache-Control': 'no-store' } });
    } catch (e) { console.error('Immich:', e.message); return json({ error: 'immich' }, 502); }
  }
  const name = String(d.name || '').replace(/\s+/g, ' ').replace(/ ?\/ ?/g, '/').trim().slice(0, 60);
  if (!/^[0-9a-f]{32}$/.test(d.id) || !name || (d.in !== undefined && !/^[0-9a-f]{32}$/.test(d.in))) return json({ error: 'input' }, 400);
  if (!process.env.IMMICH_KEY) return json({ error: 'key' }, 503);
  try {
    if (d.neu === 1) {
      const all = (await immich('albums')).filter(a => a.description?.startsWith(MARK)), top = oldest(all.filter(a => a.description === MARK + d.id)), to = `${TOP} / ${name}`; if (!top) return json({ error: 'kein' }, 404);
      if (top.albumName === to) return json({ ok: 1 });
      // Kleingruppen erkennt man am Anfang des Namens. Heissen zwei Gruppen gleich, bleiben sie darum, wie sie sind
      const old = top.albumName, below = all.filter(a => a.albumName === old).length === 1 ? all.filter(a => a.albumName.startsWith(old + ' / ')) : [];
      for (const a of [...below, top]) await immich('albums/' + a.id, { albumName: to + a.albumName.slice(old.length) }, 'PATCH');
      return json({ ok: 1 });
    }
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
