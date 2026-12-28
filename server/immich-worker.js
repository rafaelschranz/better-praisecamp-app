// Cloudflare Worker für den Immich-Server: legt pro Gruppe der App ein eigenes Album an und gibt dessen Link zurück.
// Läuft beim Betreiber von Immich, nicht auf Vercel. So bleibt der API-Schlüssel bei ihm.
//   Route:  immich.benjamink.ch/praisecamp-app/*
//   Secret: IMMICH_KEY, ein API-Schlüssel aus Immich nur mit album.read, album.create, album.share, sharedLink.read, sharedLink.create
// Die Kennung ist ein Hash des Gruppencodes, nur Mitglieder kennen sie. Sie steht in der Beschreibung des Albums,
// darum bekommt dieselbe Gruppe immer wieder dasselbe Album.
const APP = 'https://praisecamp.wnw.li', MARK = 'Praisecamp-App ', MAX = 60;

export default {
  async fetch(req, env) {
    const answer = (data, status = 200) => Response.json(data, { status, headers: { 'Access-Control-Allow-Origin': APP, 'Cache-Control': 'no-store' } });
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/praisecamp-app/album' || req.headers.get('Origin') !== APP) return answer({ error: 'not found' }, 404);
    let d; try { const s = await req.text(); d = s.length < 500 && JSON.parse(s); } catch {}
    const name = String(d?.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!/^[0-9a-f]{32}$/.test(d?.id) || !name) return answer({ error: 'input' }, 400);

    const immich = async (path, body) => {
      const r = await fetch(`${url.origin}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-api-key': env.IMMICH_KEY, 'Content-Type': 'application/json', Accept: 'application/json' }, body: body && JSON.stringify(body) });
      if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
      return r.json();
    };
    // Zwei Handys gleichzeitig: Es gilt das ältere Album
    const find = async () => { const all = (await immich('albums')).filter(a => a.description?.startsWith(MARK)); return { n: all.length, album: all.filter(a => a.description === MARK + d.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] }; };
    try {
      let { n, album } = await find();
      if (!album) {
        if (n >= MAX) return answer({ error: 'full' }, 429);
        await immich('albums', { albumName: name, description: MARK + d.id }); album = (await find()).album;
      }
      const link = async () => (await immich('shared-links?albumId=' + album.id)).filter(l => l.allowUpload && !l.password && !l.expiresAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
      if (!await link()) await immich('shared-links', { type: 'ALBUM', albumId: album.id, allowUpload: true, allowDownload: true, showMetadata: true });
      return answer({ key: (await link()).key });
    } catch (e) { return answer({ error: e.message }, 502); }
  },
};
