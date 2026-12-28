// "Fotos": Bilder und Videos in die gemeinsamen Immich-Alben laden und ansehen.
// Neben dem Album vom ganzen Camp hat jede Gruppe ein eigenes, dazu jede Kleingruppe (treff.js). Die Links dazu kommen von api/album.js.
// Bilder und Uploads gehen vom Handy direkt an Immich, damit das Datenvolumen nicht über Vercel läuft. Immich lässt fremde
// Seiten seine Antworten nicht lesen, darum laufen die kleinen Abfragen über /immich/ (Weiterleitung in vercel.json).
// Ob ein Upload angekommen ist, fragt die App dort mit der Prüfsumme der Datei nach.
(() => {
  const GROUP = window.GROUP, HOST = 'https://immich.wnw.li', KEY = 'better-praisecamp-album', CAMP = 'better-praisecamp-camp', SUBS = 'better-praisecamp-subs', PAGE = 45, BIG = 200e6; // für die Prüfsumme muss die Datei in den Speicher passen
  const MOVED = Date.UTC(2026, 11, 28, 9); // seither auf diesem Server, ältere Links gehören zum alten
  const fo = $('fo'), box = $('fob');
  let tab = 'camp', making = false, tried = 0, asking = false, asked = false, camp = '', kg = {}; try { kg = JSON.parse(localStorage.getItem(SUBS)) || {}; camp = localStorage.getItem(CAMP) || ''; } catch {}
  const own = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : null; } catch { return null; } };
  const LINK = /^(slug|key)=[\w-]{1,120}$/, link = () => { if (tab !== 'camp' && tab !== 'gruppe') return kg[tab] || ''; const l = GROUP.on ? GROUP.album(tab === 'gruppe' ? 'gl' : 'al') : own(); return l && l[1] > MOVED && LINK.test(l[0]) ? l[0] : tab === 'camp' && GROUP.on ? camp : ''; };
  const link0 = w => GROUP.album(w)?.[1] > MOVED;
  const parse = s => { try { const u = new URL(/https?:\/\/\S+/.exec(s)[0]), m = /^\/(s|share)\/([\w-]{1,120})\/?$/.exec(u.pathname); return u.origin === HOST && m ? `${m[1] === 's' ? 'slug' : 'key'}=${m[2]}` : ''; } catch { return ''; } };
  const page = l => `${HOST}/${l.startsWith('slug') ? 's' : 'share'}/${l.split('=')[1]}`;
  const pic = (id, size) => `${HOST}/api/assets/${id}/thumbnail?size=${size}&${cur}`;
  const I = (d, n = 22) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const CAM = I('M3.500 7.500h4l2-3h5l2 3h4v12h-17zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7', 34);
  const PLAY = '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.500v11l9.500-5.500z"/></svg>', OK = 'M5 12.500l4.500 4.500L19 7.500', UP = 'M12 16V4M7 9l5-5 5 5M4 16v3.500h16V16', RE = 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5';

  let cur = '', album = null, months = [], shots = [], at = 0, busy = false, err = '', edit = false, bad = false, shown = PAGE;
  const local = new Map(); // eben hochgeladen: Vorschau vom Handy, bis Immich seine eigene hat

  const API = { link: 'shared-links/me', buckets: 'timeline/buckets', bucket: 'timeline/bucket' };
  async function ask(path, q = '') {
    const stop = new AbortController(), id = setTimeout(() => stop.abort(), 15000);
    try { const r = await fetch(`immich/${API[path]}?${cur}${q}`, { signal: stop.signal, cache: 'no-store', credentials: 'omit' }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(id); }
  }
  async function month(i, l) {
    const d = await ask('bucket', `&albumId=${album.id}&timeBucket=${encodeURIComponent(months[i].timeBucket)}`);
    return cur === l ? d.id.map((id, k) => ({ id, v: !d.isImage[k], t: d.fileCreatedAt[k] })) : [];
  }
  // Album laden. Monate holt die App nach, bis genug Bilder für die Seite da sind
  async function load() {
    const l = link(); if (l !== cur) { cur = l; album = null; months = []; shots = []; err = ''; shown = PAGE; at = 0; draw(); }
    if (!l || busy || document.hidden) return;
    busy = true;
    try {
      const a = await ask('link'); if (cur !== l) return;
      if (!a.album) throw new Error('album');
      album = { id: a.album.id, name: a.album.albumName, n: a.album.assetCount, up: a.allowUpload };
      const m = await ask('buckets', `&albumId=${album.id}`); if (cur !== l) return;
      months = m; const all = []; let i = 0;
      while (i < months.length && all.length < shown) all.push(...await month(i++, l));
      if (cur !== l) return;
      // Immich macht Vorschaubilder erst nach dem Upload: fehlende nochmals versuchen
      box.querySelectorAll('.fog img[hidden]').forEach(im => { im.src = `${im.src.split('&neu=')[0]}&neu=${Date.now()}`; });
      shots = all; err = ''; at = Date.now();
    } catch (e) { if (cur === l) err = /^40[0134]$/.test(e.message) || e.message === 'album' ? 'Dieser Album-Link gilt nicht mehr.' : 'Das Album ist gerade nicht erreichbar.'; }
    finally { busy = false; if (cur !== l) setTimeout(load); /* inzwischen anderes Album gewählt */ }
    if (cur !== link()) return load();
    draw();
  }

  // Links vom Server: Dieselbe Gruppe bekommt immer dasselbe zurück, darum darf jedes Handy fragen
  async function get(d) {
    const r = await fetch('api/album', { method: 'POST', body: JSON.stringify({ r: await GROUP.room(), ...d }), signal: AbortSignal.timeout?.(25000) }), l = r.ok && (await r.json()).link;
    return LINK.test(l) ? l : '';
  }
  async function findCamp() {
    if (!GROUP.on || asking) return; asking = true; draw();
    try { const l = await get({}); if (l && l !== camp) { camp = l; try { localStorage.setItem(CAMP, l); } catch {} } } catch {}
    asking = false; if (link() !== cur) load(); else draw();
  }
  async function make(again) {
    const t = tab, sub = TREFF.mySubs().find(s => s.id === t);
    if (!GROUP.on || making || (link0('gl') && !(sub && !kg[t])) || (!again && Date.now() - tried < 60000)) return;
    making = true; tried = Date.now(); draw();
    try { 
      const id = await GROUP.albumId();
      if (!link0('gl')) { const l = await get({ id, name: `Gruppe von ${GROUP.name}` }); if (l && GROUP.on && id === await GROUP.albumId()) GROUP.setAlbum('gl', l); }
      if (sub) { const l = await get({ id: await GROUP.albumId(sub.id), name: sub.name, in: id }); if (l) { kg[t] = l; localStorage.setItem(SUBS, JSON.stringify(kg)); } }
    } catch {}
    making = false; if (link() !== cur) load(); else draw();
    if (tab !== t && tab !== 'camp') { tried = 0; make(); } // inzwischen ein anderes Album gewählt
  }

  // Warteschlange: zwei gleichzeitig, mit Fortschritt, bei Unterbruch von selbst nochmals
  const list = []; let run = 0, lock = null;
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const awake = async () => { while (document.hidden || navigator.onLine === false) await wait(500); };
  const sum = async f => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-1', await f.arrayBuffer()))));
  async function send(f) {
    const d = new FormData(), t = new Date(f.file.lastModified || Date.now()).toISOString(), stop = new AbortController();
    for (const [k, v] of Object.entries({ deviceAssetId: `${f.file.name}-${f.file.lastModified}-${f.file.size}`, deviceId: 'better-praisecamp-app', fileCreatedAt: t, fileModifiedAt: t, isFavorite: 'false' })) d.append(k, v);
    d.append('assetData', f.file, f.file.name);
    // Reicht auch für schwaches Netz: eine Minute und dazu 25 kB pro Sekunde
    const id = setTimeout(() => stop.abort(), 60000 + f.file.size / 25);
    try { await fetch(`${HOST}/api/assets?${f.to}`, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', body: d, signal: stop.signal }); } catch { throw new Error('netz'); } finally { clearTimeout(id); }
    // Die Antwort ist nicht lesbar. Kennt Immich die Prüfsumme, gibt es die Aufnahme zurück, sonst einen Fehler
    f.sum ||= await sum(f.file).catch(() => { throw new Error('gross'); });
    const c = new FormData(); c.append('deviceId', 'better-praisecamp-app');
    let r; try { r = await fetch(`immich/assets?${f.to}`, { method: 'POST', headers: { 'x-immich-checksum': f.sum }, body: c, credentials: 'omit', signal: AbortSignal.timeout?.(15000) }); } catch { throw new Error('netz'); }
    if (r.status === 400) throw new Error('fehlt'); if (!r.ok) throw new Error(r.status);
    const a = await r.json(); if (!a.id) throw new Error('netz'); return a;
  }
  async function work(f) {
    for (let n = 0; ; n++) {
      await awake(); f.s = 'lauf'; f.p = 0; draw();
      const from = Date.now();
      try {
        const r = await send(f); f.s = !local.has(r.id) && shots.some(s => s.id === r.id) ? 'doppelt' : 'da'; f.p = 1; f.id = r.id;
        if (f.url) local.set(r.id, f.url);
        if (cur === f.to && !shots.some(s => s.id === r.id)) shots.unshift({ id: r.id, v: f.v, t: '' });
        return;
      } catch (e) {
        const m = e.message;
        if (m === 'gross' || (m === 'fehlt' && n >= 1) || /^4(?!08|25|29)\d\d$/.test(m)) { f.s = 'fehler'; f.why = m === 'gross' ? 'Zu gross' : m === 'fehlt' ? 'Nicht angenommen' : 'Album nimmt nichts an'; return; }
        // Im Hintergrund hält das Handy Uploads an. Das zählt nicht als Fehlversuch
        if (document.hidden || navigator.onLine === false) n--;
        else if (n >= 4) { f.s = 'fehler'; f.why = 'Keine Antwort'; return; }
        f.s = 'warten'; f.p = 0; draw(); await wait(Math.min(1500 * 2 ** Math.max(0, n), 15000) - Math.min(1000, Date.now() - from));
      }
    }
  }
  async function pump() {
    window.uploading = list.some(f => f.s === 'warten' || f.s === 'lauf');
    if (window.uploading && !lock) { lock = 1; navigator.wakeLock?.request('screen').then(w => { lock = w; w.onrelease = () => { lock = null; }; }).catch(() => { lock = null; }); }
    if (!window.uploading) { lock?.release?.(); lock = null; }
    while (run < 2) {
      const f = list.find(f => f.s === 'warten' && !f.on); if (!f) break;
      run++; f.on = true; work(f).finally(() => { run--; f.on = false; draw(); pump(); if (!list.some(f => f.on)) setTimeout(load, 4000); });
    }
    draw();
  }
  function add(files) {
    if (list.every(f => f.s === 'da' || f.s === 'doppelt')) clear();
    for (const file of files) {
      const v = file.type.startsWith('video/'), f = { file, v, to: cur, p: 0, s: 'warten', url: v ? '' : URL.createObjectURL(file) };
      if (!v && !file.type.startsWith('image/') && file.type) { f.s = 'fehler'; f.why = 'Format geht nicht'; }
      if (file.size > BIG) { f.s = 'fehler'; f.why = 'Über 200 MB'; }
      list.push(f);
    }
    pump();
  }
  const again = f => f.s === 'fehler' && !/MB|gross|Format/.test(f.why);
  const clear = () => { for (const f of list.splice(0)) if (f.url && !local.has(f.id)) URL.revokeObjectURL(f.url); };

  // Zeichnen: nur Teile, die sich geändert haben, damit Bilder nicht flackern
  const set = (el, h) => { if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } };
  function queue() {
    const el = $('foq'); if (!el) return; el.hidden = !list.length; if (!list.length) { set(el, ''); return; }
    const n = list.length, done = list.filter(f => f.s === 'da' || f.s === 'doppelt').length, no = list.filter(f => f.s === 'fehler').length, open = n - done - no, twice = list.filter(f => f.s === 'doppelt').length;
    const size = list.reduce((a, f) => a + (f.s === 'fehler' ? 0 : f.file.size), 0) || 1, pc = Math.round(list.reduce((a, f) => a + (f.s === 'fehler' ? 0 : f.file.size * f.p), 0) / size * 100);
    const title = open ? n === 1 ? 'Wird hochgeladen' : `Wird hochgeladen, ${done} von ${n} fertig` : no ? `${done} von ${n} hochgeladen` : n === 1 ? 'Hochgeladen' : `Alle ${n} hochgeladen`;
    const sub = open ? navigator.onLine === false ? 'Kein Internet, es geht danach von selbst weiter' : 'Lass die App offen, bis alles oben ist' : no ? `${no === 1 ? 'Eine Datei hat' : no + ' Dateien haben'} nicht geklappt` : twice ? `${twice === n ? (n === 1 ? 'Dieses Bild war' : 'Alle waren') : twice + (twice === 1 ? ' war' : ' waren')} schon im Album` : 'Danke fürs Teilen';
    if (!el.firstChild) el.innerHTML = '<div class="fqh"><span><b></b><small></small></span><em></em></div><div class="fqb" role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="fqs"></div><div class="fqa"></div>';
    const [h, bar, strip, act] = el.children, put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    put(h.querySelector('b'), title); put(h.querySelector('small'), sub); put(h.querySelector('em'), open ? pc + ' %' : '');
    bar.hidden = !open; bar.setAttribute('aria-valuenow', pc); bar.firstChild.style.transform = `scaleX(${pc / 100})`;
    while (strip.children.length > n) strip.lastChild.remove();
    list.forEach((f, i) => {
      let e = strip.children[i]; if (!e) { e = document.createElement('div'); strip.append(e); }
      if (e.f !== f) { e.f = f; e.innerHTML = `${f.url ? `<img src="${f.url}" alt="" decoding="async">` : PLAY}<span></span>`; }
      e.className = 'fq ' + f.s; e.title = f.file.name;
      set(e.lastChild, f.s === 'da' || f.s === 'doppelt' ? I(OK, 18) : f.s === 'fehler' ? esc(f.why) : f.s === 'lauf' ? '<i class="spin"></i>' : '');
    });
    set(act, `${list.some(again) ? '<button class="bt q" data-f="again">Nochmals</button>' : ''}${!open ? '<button class="bt q" data-f="done">Fertig</button>' : ''}`);
  }
  const ask4 = () => `<div class="fo0"><div class="foi">${CAM}</div><h2 class="ti">${edit ? 'Anderes Album' : 'Euer Camp-Album'}</h2><p class="tx">${GROUP.on ? 'Füge den Link zum Immich-Album einmal ein. Danach haben ihn alle in deiner Gruppe.' : 'Tritt zuerst deiner Gruppe bei, dann kommt das Album von selbst. Oder füge den Link zum Immich-Album ein.'}</p><form class="fm" id="ff"><label>Album-Link<input id="fl0" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required placeholder="${HOST.slice(8)}/s/…"></label>${bad ? `<p class="tx" role="alert">Das ist kein Album-Link von ${HOST.slice(8)}.</p>` : ''}<button class="bt">Album verbinden</button>${edit ? '<button type="button" class="bt q" data-f="back">Abbrechen</button>' : ''}</form></div>`;
  function draw() {
    if (S.view !== 'fotos') return;
    const seg = $('fos'), subs = GROUP.on ? TREFF.mySubs() : []; if (tab !== 'camp' && tab !== 'gruppe' && !subs.some(s => s.id === tab)) { tab = 'camp'; if (link() !== cur) setTimeout(load); }
    seg.hidden = !GROUP.on; seg.classList.toggle('many', subs.length > 0); set(seg, [['camp', 'Ganzes Camp'], ['gruppe', 'Deine Gruppe'], ...subs.map(s => [s.id, esc(s.name)])].map(([k, t]) => `<button data-t="${k}" aria-pressed="${tab === k}">${t}</button>`).join(''));
    if (!cur && tab !== 'camp') { box.dataset.m = ''; set(box, `<div class="fo0"><div class="foi">${CAM}</div><h2 class="ti">Album für ${tab === 'gruppe' ? 'deine Gruppe' : esc(subs.find(s => s.id === tab)?.name || '')}</h2><p class="tx" role="status">${making ? 'Das Album wird angelegt …' : 'Das Album entsteht von selbst, sobald der Album-Server antwortet. Bis dahin könnt ihr das Album vom ganzen Camp benutzen.'}</p>${making ? '' : '<button class="bt q" data-f="make">Nochmals versuchen</button>'}</div>`); return; }
    if (!cur && asking && !edit) { box.dataset.m = ''; set(box, `<div class="fo0"><div class="foi">${CAM}</div><h2 class="ti">Euer Camp-Album</h2><p class="tx" role="status">Wird geladen …</p></div>`); return; }
    if (!cur || edit) { if (box.contains(document.activeElement) && document.activeElement.id === 'fl0') return; box.dataset.m = ''; set(box, ask4()); return; }
    if (box.dataset.m !== cur) { box.dataset.m = cur; delete box.dataset.h; box.innerHTML = `<div id="foh"></div><label class="bt fob"><input type="file" id="fof" accept="image/*,video/*" multiple>${I(UP)}<span>Fotos und Videos hochladen</span></label><section id="foq" class="foq" aria-label="Upload" hidden></section><div id="fog" class="fog"></div><div id="fon"></div>`; }
    set($('foh'), `<div class="foh"><span><b>${esc(album?.name || 'Album')}</b><small>${err ? esc(err) : album ? album.n === 0 ? 'Noch leer, mach den Anfang' : `${album.n} ${album.n === 1 ? 'Aufnahme' : 'Aufnahmen'}` : 'Wird geladen …'}</small></span>${err ? `<button data-f="load" aria-label="Nochmals laden">${I(RE)}</button>` : `<a href="${page(cur)}" target="_blank" rel="noopener noreferrer">In Immich öffnen</a>`}</div>`);
    fo.querySelector('.fob').classList.toggle('off', !!album && !album.up); $('fof').disabled = !!album && !album.up;
    queue();
    // Raster: vorhandene Kacheln bleiben stehen
    const g = $('fog'), have = new Map([...g.children].map(e => [e.dataset.id, e])), see = shots.slice(0, shown);
    see.forEach((s, i) => {
      let e = have.get(s.id); have.delete(s.id);
      if (!e) { e = document.createElement('button'); e.dataset.id = s.id; e.setAttribute('aria-label', (s.v ? 'Video' : 'Foto') + ' ansehen'); e.innerHTML = `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">${s.v ? PLAY : ''}<span>${s.v ? 'Video' : 'Foto'}<br>noch ohne Vorschau</span>`; const im = e.firstChild; im.onerror = () => { im.hidden = true; }; im.onload = () => { im.hidden = false; }; im.src = local.get(s.id) || pic(s.id, 'thumbnail'); }
      if (g.children[i] !== e) g.insertBefore(e, g.children[i] || null);
    });
    for (const e of have.values()) e.remove();
    const more = shots.length > shown || shots.length < (album?.n || 0) && months.length;
    set($('fon'), `${more ? '<button class="bt q" data-f="more">Mehr anzeigen</button>' : ''}<p class="note">Wer den Album-Link hat, sieht deine Fotos, samt Zeit und Ort der Aufnahme. Löschen kann sie nur, wem das Album gehört.</p>${tab === 'camp' ? '<button class="fox" data-f="edit">Anderes Album verbinden</button>' : ''}`);
  }

  // Grossansicht: wischen von Bild zu Bild
  const dlg = $('fod'), reel = $('for');
  const near = () => { const i = Math.round(reel.scrollLeft / (reel.clientWidth || 1)); [...reel.children].forEach((e, k) => { if (Math.abs(k - i) < 2 && !e.firstChild) fillShot(e); if (k !== i) e.querySelector('video')?.pause(); }); $('fot').textContent = `${i + 1} von ${reel.children.length}`; };
  function fillShot(e) {
    const { id, v } = e.dataset, still = local.get(id) || pic(id, 'preview'), whole = `${HOST}/api/assets/${id}/original?${cur}`; // solange Immich noch nichts vorbereitet hat
    if (v) { const x = document.createElement('video'); Object.assign(x, { controls: true, playsInline: true, preload: 'none', src: `${HOST}/api/assets/${id}/video/playback?${cur}` }); if (!local.has(id)) x.poster = still; x.onerror = () => { x.onerror = null; x.src = whole; }; e.append(x); }
    else { const x = new Image(); x.alt = ''; x.referrerPolicy = 'no-referrer'; x.onerror = () => { x.onerror = null; x.src = whole; }; x.src = still; e.append(x); }
  }
  function big(id) {
    const see = shots.slice(0, shown); reel.innerHTML = see.map(s => `<div data-id="${esc(s.id)}" data-v="${s.v ? 1 : ''}"></div>`).join('');
    dlg.showModal(); reel.scrollLeft = see.findIndex(s => s.id === id) * reel.clientWidth; near();
  }
  let sc = 0; reel.addEventListener('scroll', () => { sc ||= requestAnimationFrame(() => { sc = 0; near(); }); }, { passive: true });
  const step = d => reel.scrollTo({ left: (Math.round(reel.scrollLeft / reel.clientWidth) + d) * reel.clientWidth, behavior: 'smooth' });
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  dlg.addEventListener('close', () => { reel.innerHTML = ''; });
  $('foc').onclick = () => dlg.close();

  fo.addEventListener('change', e => { if (e.target.id === 'fof') { const a = [...e.target.files]; e.target.value = ''; if (a.length) add(a); } });
  fo.addEventListener('submit', e => {
    if (e.target.id !== 'ff') return; e.preventDefault();
    const l = parse($('fl0').value); document.activeElement?.blur(); bad = !l; if (!l) { const v = $('fl0').value; draw(); $('fl0').value = v; return; }
    edit = false; if (GROUP.on) GROUP.setAlbum('al', l); else try { localStorage.setItem(KEY, JSON.stringify([l, Date.now()])); } catch {}
    box.dataset.m = ''; load();
  });
  fo.addEventListener('click', e => {
    const t = e.target.closest('[data-t]')?.dataset.t; if (t) { if (t !== tab) { tab = t; edit = bad = false; load(); draw(); tried = 0; if (t !== 'camp') make(); fo.scrollTop = 0; } return; }
    const id = e.target.closest('[data-id]')?.dataset.id; if (id) return big(id);
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f === 'again') { for (const x of list) if (again(x)) { x.s = 'warten'; x.p = 0; } pump(); }
    if (f === 'done') { clear(); draw(); }
    if (f === 'more') { shown += PAGE; draw(); load(); }
    if (f === 'edit') { edit = true; bad = false; draw(); fo.scrollTop = 0; }
    if (f === 'back') { edit = bad = false; draw(); }
    if (f === 'load') load();
    if (f === 'make') make(true);
  });
  addEventListener('view', () => { edit = bad = false; if (S.view === 'fotos') { if (!GROUP.on) tab = 'camp'; if (link() !== cur || Date.now() - at > 20000 || !album) load(); draw(); if (!camp || !asked) { asked = true; findCamp(); } if (GROUP.boss || tab !== 'camp') make(); } });
  addEventListener('album', () => { if (S.view === 'fotos' && link() !== cur) load(); });
  addEventListener('online', () => draw()); addEventListener('offline', () => draw());
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; lock = null; pump(); if (S.view === 'fotos') load(); });
  setInterval(() => { if (S.view !== 'fotos' || document.hidden || dlg.open || window.uploading) return; if (Date.now() - at > 60000) load(); if (GROUP.boss || tab !== 'camp') make(); }, 15000);
  if (S.view === 'fotos') { view('fotos'); hash('', true); }
})();
