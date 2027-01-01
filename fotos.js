// "Fotos": Bilder und Videos ins gemeinsame Immich-Album laden und ansehen.
// Jede Gruppe hat ihr eigenes Album, dazu jede Kleingruppe (treff.js). Die Links dazu kommen von api/album.js.
// Bilder und Uploads gehen vom Handy direkt an Immich, damit das Datenvolumen nicht über Vercel läuft. Immich lässt fremde
// Seiten seine Antworten nicht lesen, darum laufen die kleinen Abfragen über /immich/ (Weiterleitung in vercel.json).
// Auch zum Herunterladen kommen die Originale über /immich/, Videos nur bis HEAVY, grössere öffnet die App direkt bei Immich.
// Ob ein Upload angekommen ist, fragt die App dort mit der Prüfsumme der Datei nach.
(() => {
  const GROUP = window.GROUP, HOST = 'https://immich.wnw.li', SUBS = 'better-praisecamp-subs', PAGE = 45, BIG = 200e6; // für die Prüfsumme muss die Datei in den Speicher passen
  const MOVED = Date.UTC(2026, 11, 28, 9); // seither auf diesem Server, ältere Links gehören zum alten
  const fo = $('fo'), box = $('fob');
  let tab = 'gruppe', making = false, tried = 0, kg = {}; try { kg = JSON.parse(localStorage.getItem(SUBS)) || {}; } catch {}
  const LINK = /^(slug|key)=[\w-]{1,120}$/, link = () => { if (!GROUP.on) return ''; if (tab !== 'gruppe') return kg[tab] || ''; const l = GROUP.album('gl'); return l && l[1] > MOVED && LINK.test(l[0]) ? l[0] : ''; };
  const link0 = w => GROUP.album(w)?.[1] > MOVED;
  const page = l => `${HOST}/${l.startsWith('slug') ? 's' : 'share'}/${l.split('=')[1]}`;
  const pic = (id, size) => `${HOST}/api/assets/${id}/thumbnail?size=${size}&${cur}`;
  const I = (d, n = 22) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const CAM = I('M3.500 7.500h4l2-3h5l2 3h4v12h-17zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7', 34);
  const PLAY = '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.500v11l9.500-5.500z"/></svg>', OK = 'M5 12.500l4.500 4.500L19 7.500', UP = 'M12 16V4M7 9l5-5 5 5M4 16v3.500h16V16', RE = 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5';

  let cur = '', album = null, months = [], shots = [], at = 0, busy = false, err = '', shown = PAGE;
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
  // Album heisst wie die Gruppe. Jedes Handy meldet einen neuen Namen einmal, der Server ändert nur, was noch anders heisst
  const TITLE = 'better-praisecamp-albumname'; let naming = 0;
  async function rename() {
    const t = GROUP.title; if (!t || !GROUP.ready || !link0('gl') || Date.now() - naming < 30000) return;
    const id = await GROUP.albumId(), mark = id + t; if (localStorage.getItem(TITLE) === mark || GROUP.title !== t) return; naming = Date.now();
    try { const r = await fetch('api/album', { method: 'POST', body: JSON.stringify({ r: await GROUP.room(), id, name: t, neu: 1 }), signal: AbortSignal.timeout?.(25000) }); if (r.ok) { localStorage.setItem(TITLE, mark); naming = 0; } } catch {}
  }
  addEventListener('gruppe', () => { rename().catch(() => {}); });
  async function make(again) {
    const t = tab, sub = TREFF.mySubs().find(s => s.id === t);
    if (!GROUP.on || making || (link0('gl') && !(sub && !kg[t])) || (!again && Date.now() - tried < 60000)) return;
    making = true; tried = Date.now(); draw();
    try { 
      const id = await GROUP.albumId();
      if (!link0('gl')) { const l = await get({ id, name: GROUP.title || `Gruppe von ${GROUP.name}` }); if (l && GROUP.on && id === await GROUP.albumId()) GROUP.setAlbum('gl', l); }
      if (sub) { const l = await get({ id: await GROUP.albumId(sub.id), name: sub.name, in: id }); if (l) { kg[t] = l; localStorage.setItem(SUBS, JSON.stringify(kg)); } }
    } catch {}
    making = false; if (link() !== cur) load(); else draw();
    if (tab !== t) { tried = 0; make(); } // inzwischen ein anderes Album gewählt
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
    const c = new FormData(); for (const [k, v] of d) if (k !== 'assetData') c.append(k, v); // ohne die Zeiten lehnt Immich 4 die Frage ab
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

  // Herunterladen. Auf dem iPhone kommen Bilder nur über das Teilen-Menü in «Fotos», und das geht nur direkt nach einem Tipp.
  // Darum lädt die App dort Pakete und zeigt für jedes einen Knopf. Andere Geräte speichern jede Datei gleich selbst.
  const HEAVY = 50e6, PACK = 20, PHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  let pick = null, job = null, counting = false, failed = false;
  const DOWN = 'M12 4v12M7 11l5 5 5-5M4 20h16', some = (n, v) => v ? `${n} ${n === 1 ? 'Datei' : 'Dateien'}` : `${n} ${n === 1 ? 'Foto' : 'Fotos'}`;
  const ios = a => PHONE && !!navigator.canShare?.({ files: a });
  async function grab(id, l, stop) {
    const end = new AbortController(), off = () => end.abort(), t = setTimeout(off, 120000); stop?.addEventListener('abort', off);
    try {
      const r = await fetch(`immich/assets/${id}/original?${l}`, { signal: end.signal, credentials: 'omit' }); if (!r.ok) throw new Error(r.status);
      if (+r.headers.get('content-length') > HEAVY) { off(); throw new Error('gross'); }
      const b = await r.blob(), type = (r.headers.get('content-type') || b.type).split(';')[0]; let n = ''; try { n = decodeURIComponent(/filename\*=UTF-8''([^;]+)/i.exec(r.headers.get('content-disposition'))?.[1] || ''); } catch {}
      return new File([b], n || `PraiseCamp-${id.slice(0, 8)}.${(type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`, { type });
    } finally { clearTimeout(t); stop?.removeEventListener('abort', off); }
  }
  function store(f) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  async function fetchAll(ids) {
    const j = job = { n: ids.length, got: 0, saved: 0, heavy: 0, bad: 0, v: ids.some(i => shots.find(s => s.id === i)?.v), packs: [], end: false, stop: new AbortController() }, l = cur, s = j.stop.signal; pick = null; draw();
    let i = 0, pack = [], size = 0, awakeLock = null; navigator.wakeLock?.request('screen').then(w => { awakeLock = w; if (j.end) w.release(); }).catch(() => {});
    const close = () => { if (pack.length) j.packs.push(pack); pack = []; size = 0; };
    const one = async () => {
      while (i < ids.length && !s.aborted) {
        if (j.packs.length > 2) { await wait(400); continue; } // nicht alles auf einmal im Speicher halten
        const id = ids[i++]; let f = null;
        for (let n = 0; n < 4 && !f && !s.aborted; n++) {
          await awake(); if (s.aborted) return;
          try { f = await grab(id, l, s); } catch (e) { if (e.message === 'gross') { j.heavy++; break; } if (n === 3 || /^40[0134]$/.test(e.message)) { if (!s.aborted) j.bad++; break; } if (document.hidden) n--; await wait(1200 * (n + 1)); }
        }
        if (s.aborted) return; if (!f) { bar(); continue; }
        j.got++;
        if (ios([f])) { pack.push(f); size += f.size; if (pack.length >= PACK || size > 80e6) close(); } else { store(f); j.saved++; await wait(300); }
        bar();
      }
    };
    await Promise.all([one(), one(), one()]); if (!s.aborted) close(); j.end = true; awakeLock?.release(); bar();
  }
  async function hand() {
    const j = job, p = j?.packs[0]; if (!p || j.busy) return; j.busy = true;
    try { await navigator.share({ files: p }); j.packs.shift(); j.saved += p.length; } catch (e) { if (e.name !== 'AbortError' && e.name !== 'NotAllowedError' && e.name !== 'InvalidStateError') { j.packs.shift(); p.forEach(store); j.saved += p.length; } }
    j.busy = false; bar();
  }
  async function everything() {
    const l = cur; if (counting) return; counting = true; bar();
    try { const a = (await Promise.all(months.map((_, i) => month(i, l)))).flat(); if (pick && cur === l) pick = new Set(a.filter(s => !s.v).map(s => s.id)); } catch { failed = true; }
    counting = false; draw(); failed = false;
  }
  function bar() {
    const el = $('fol'); if (!el) return; const j = job; el.hidden = !pick && !j; if (el.hidden) { set(el, ''); return; }
    if (pick) { set(el, `<div class="flr"><button class="bt q" data-f="alle"${counting ? ' disabled' : ''}>${counting ? 'Wird gezählt …' : failed ? 'Nochmals versuchen' : 'Alle Fotos'}</button><button class="bt q" data-f="stop">Abbrechen</button></div><button class="bt" data-f="los"${pick.size ? '' : ' disabled'}>${pick.size ? `${some(pick.size, shots.some(s => s.v && pick.has(s.id)))} herunterladen` : 'Fotos antippen'}</button>`); return; }
    const p = j.packs[0], open = !j.end, done = j.end && !p, k = Math.round((j.got + j.heavy + j.bad) / j.n * 100);
    const notes = [j.heavy && `${j.heavy === 1 ? 'Ein Video ist' : `${j.heavy} Videos sind`} über 50 MB. Öffne ${j.heavy === 1 ? 'es' : 'sie'} einzeln gross, oben rechts geht es zum Original.`, j.bad && `${some(j.bad, j.v)} ${j.bad === 1 ? 'hat' : 'haben'} nicht geklappt.`].filter(Boolean).join(' ');
    set(el, `<div class="fqh"><span><b>${done ? j.saved ? `${some(j.saved, j.v)} gesichert` : 'Nichts gesichert' : open ? `${j.got} von ${j.n} geladen` : `${some(j.n - j.saved - j.heavy - j.bad, j.v)} bereit`}</b><small role="status">${done ? notes || (PHONE ? 'Du findest sie in der App Fotos' : 'Du findest sie bei deinen Downloads') : p ? 'Im Menü «Bilder sichern» wählen' : 'Lass die App offen, bis alles da ist'}</small></span><button class="bt q" data-f="stop">${done ? 'Fertig' : 'Abbrechen'}</button></div>${open ? `<div class="fqb"><i style="transform:scaleX(${k / 100})"></i></div>` : ''}${p ? `<button class="bt" data-f="hand">${some(p.length, j.v)} sichern</button>` : ''}`);
  }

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
  function draw() {
    if (S.view !== 'fotos') return;
    const seg = $('fos'), subs = GROUP.on ? TREFF.mySubs() : []; if (tab !== 'gruppe' && !subs.some(s => s.id === tab)) { tab = 'gruppe'; if (link() !== cur) setTimeout(load); }
    seg.hidden = !subs.length; seg.classList.toggle('many', subs.length > 1); set(seg, [['gruppe', esc(GROUP.title) || 'Deine Gruppe'], ...subs.map(s => [s.id, esc(s.name)])].map(([k, t]) => `<button data-t="${k}" aria-pressed="${tab === k}">${t}</button>`).join(''));
    if (!GROUP.on) { box.dataset.m = ''; set(box, `<div class="fo0"><div class="foi">${CAM}</div><h2 class="ti">Fotos deiner Gruppe</h2><p class="tx">Tritt zuerst einer Gruppe bei oder erstelle eine. Dann bekommt ihr ein eigenes Album.</p><button class="bt" data-f="join">Zur Gruppe</button></div>`); return; }
    if (!cur) { box.dataset.m = ''; set(box, `<div class="fo0"><div class="foi">${CAM}</div><h2 class="ti">Album für ${tab === 'gruppe' ? 'deine Gruppe' : esc(subs.find(s => s.id === tab)?.name || '')}</h2><p class="tx" role="status">${making ? 'Das Album wird angelegt …' : 'Das Album entsteht von selbst, sobald der Album-Server antwortet.'}</p>${making ? '' : '<button class="bt q" data-f="make">Nochmals versuchen</button>'}</div>`); return; }
    if (box.dataset.m !== cur) { box.dataset.m = cur; delete box.dataset.h; box.innerHTML = `<div id="foh"></div><label class="bt fob"><input type="file" id="fof" accept="image/*,video/*" multiple>${I(UP)}<span>Fotos und Videos hochladen</span></label><button class="bt q fod" data-f="pick">${I(DOWN, 20)}<span>Fotos herunterladen</span></button><p class="note fop"><b>Die Fotos sind nicht privat.</b> Alle in der Gruppe, alle mit dem Album-Link und wer den Album-Server betreibt, sehen sie, samt Zeit und Ort der Aufnahme.</p><section id="foq" class="foq" aria-label="Upload" hidden></section><div id="fog" class="fog"></div><div id="fon"></div><div id="fol" class="fol" hidden></div>`; }
    set($('foh'), `<div class="foh"><span><b>${esc(tab === 'gruppe' && GROUP.title || album?.name.split(' / ').at(-1) || 'Album')}</b><small>${err ? esc(err) : album ? album.n === 0 ? 'Noch leer, mach den Anfang' : `${album.n} ${album.n === 1 ? 'Aufnahme' : 'Aufnahmen'}` : 'Wird geladen …'}</small></span>${err ? `<button data-f="load" aria-label="Nochmals laden">${I(RE)}</button>` : `<a href="${page(cur)}" target="_blank" rel="noopener noreferrer">In Immich öffnen</a>`}</div>`);
    fo.querySelector('.fob').classList.toggle('off', !!album && !album.up); $('fof').disabled = !!album && !album.up;
    queue(); bar(); box.classList.toggle('pick', !!pick); box.querySelector('.fod').hidden = !shots.length || !!job;
    // Raster nach Tagen, das erste Bild eines Tages gross: vorhandene Kacheln bleiben stehen
    const g = $('fog'), have = new Map([...g.children].map(e => [e.dataset.k, e])), days = []; if (dlg.open) grow();
    for (const s of shots.slice(0, shown)) { const n = dayName(s.t); if (days.at(-1)?.n !== n) days.push({ n, a: [] }); days.at(-1).a.push(s); }
    days.flatMap((d, k) => [{ k: `#${k}`, h: d.n }, ...d.a.map((s, n) => ({ ...s, k: s.id, big: !n && d.a.length > 2 }))]).forEach((s, i) => {
      let e = have.get(s.k); have.delete(s.k);
      if (!e && s.h) { e = document.createElement('h3'); e.dataset.k = s.k; }
      if (!e) { e = document.createElement('button'); e.dataset.k = e.dataset.id = s.id; e.setAttribute('aria-label', (s.v ? 'Video' : 'Foto') + ' ansehen'); e.innerHTML = `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">${s.v ? PLAY : ''}<span>${s.v ? 'Video' : 'Foto'}<br>noch ohne Vorschau</span>`; const im = e.firstChild; im.onerror = () => { im.hidden = true; }; im.onload = () => { im.hidden = false; }; }
      if (s.h) { if (e.textContent !== s.h) e.textContent = s.h; }
      else { e.classList.toggle('hb', s.big); e.classList.toggle('on', !!pick?.has(s.id)); if (pick) e.setAttribute('aria-pressed', pick.has(s.id)); else e.removeAttribute('aria-pressed'); const w = s.big ? 'preview' : 'thumbnail'; if (e.dataset.w !== w && (s.big || !e.dataset.w)) { e.dataset.w = w; e.firstChild.src = src(s.id, w); } }
      if (g.children[i] !== e) g.insertBefore(e, g.children[i] || null);
    });
    for (const e of have.values()) e.remove();
    const more = shots.length > shown || shots.length < (album?.n || 0) && months.length;
    set($('fon'), `${more ? '<button class="bt q" data-f="more">Mehr anzeigen</button>' : ''}<p class="note">Löschen kann Fotos nur, wem das Album gehört.</p>`);
  }

  // Grossansicht: wischen, Pfeile oder Vorschauleiste. Zwei Finger oder Doppeltippen vergrössern, nach unten ziehen schliesst
  const dlg = $('fod'), reel = $('for'), strip = $('fvs'), title = $('fot'), save = $('fow'); let now = -1, grew = 0, z = { s: 1, x: 0, y: 0 };
  const zone = { timeZone: 'Europe/Zurich' }, when = t => t ? new Date(/Z|[+-]\d\d:\d\d$/.test(t) ? t : t + 'Z') : null; // Immich gibt UTC
  const dayName = t => { const d = when(t); if (!d) return 'Gerade hochgeladen'; const k = x => new Date(x).toLocaleDateString('sv', zone), n = Date.now(); return k(d) === k(n) ? 'Heute' : k(d) === k(n - 864e5) ? 'Gestern' : d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', ...zone }); };
  const src = (id, size) => local.get(id) || pic(id, size), whole = id => `${HOST}/api/assets/${id}/original?${cur}`;
  const sizes = new Map(); let held = null; // Grösse von Videos, zuletzt geladene Datei
  const slide = () => reel.children[now], stage = () => slide()?.querySelector('.ph');
  function fillShot(e) {
    const { id, v } = e.dataset, bg = document.createElement('i'), ph = document.createElement('div'); ph.className = 'ph';
    if (v) { const x = document.createElement('video'); Object.assign(x, { controls: true, playsInline: true, preload: 'none', src: `${HOST}/api/assets/${id}/video/playback?${cur}` }); if (!local.has(id)) x.poster = pic(id, 'preview'); x.onerror = () => { x.onerror = null; x.src = whole(id); }; ph.append(x); }
    else {
      // Zuerst die kleine Vorschau, die ist schon da. Das grosse Bild legt sich darüber
      const t = new Image(), x = new Image(); for (const i of [t, x]) { i.alt = ''; i.referrerPolicy = 'no-referrer'; i.draggable = false; i.decoding = 'async'; }
      t.onerror = () => t.remove(); t.src = src(id, 'thumbnail'); x.className = 'hi';
      x.onload = () => x.classList.add('da'); x.onerror = () => { x.onerror = null; x.src = whole(id); }; x.src = src(id, 'preview'); ph.append(t, x);
    }
    bg.style.backgroundImage = `url("${src(id, 'thumbnail')}")`; e.append(bg, ph);
  }
  function apply(soft) { const p = stage(); if (!p) return; p.style.transition = soft ? 'transform .22s' : ''; p.style.transform = z.s === 1 && !z.x && !z.y ? '' : `translate(${z.x}px,${z.y}px) scale(${z.s})`; reel.classList.toggle('zo', z.s > 1); }
  const flat = soft => { z = { s: 1, x: 0, y: 0 }; apply(soft); };
  // Rand des Bildes höchstens bis zum Rand des Bildschirms
  function limit() {
    const m = stage()?.querySelector('.hi'), W = reel.clientWidth, H = reel.clientHeight, w = m?.naturalWidth || W, h = m?.naturalHeight || H, k = Math.min(W / w, H / h) * z.s, mx = Math.max(0, (w * k - W) / 2), my = Math.max(0, (h * k - H) / 2);
    z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
  }
  const zoomTo = (s, px, py, o = z) => { const cx = px - reel.clientWidth / 2, cy = py - reel.clientHeight / 2; z = { s, x: cx - (cx - o.x) / o.s * s, y: cy - (cy - o.y) / o.s * s }; };
  function near() {
    const n = reel.children.length, i = Math.max(0, Math.min(n - 1, Math.round(reel.scrollLeft / (reel.clientWidth || 1)))); if (i === now || !n) return;
    if (now >= 0) flat(); now = i;
    [...reel.children].forEach((e, k) => { const d = Math.abs(k - i); if (d < 2 && !e.firstChild) fillShot(e); else if (d > 4 && e.firstChild) e.textContent = ''; if (d) e.querySelector('video')?.pause(); });
    const s = shots.find(s => s.id === slide().dataset.id), t = when(s?.t);
    title.firstChild.textContent = t ? `${dayName(s.t)}, ${t.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', ...zone })}` : s?.v ? 'Video' : 'Foto';
    save.href = whole(slide().dataset.id); save.classList.remove('lauf', 'da'); if (s?.v && !sizes.has(s.id)) fetch(`immich/assets/${s.id}/original?${cur}`, { method: 'HEAD', credentials: 'omit' }).then(r => { if (r.ok) sizes.set(s.id, +r.headers.get('content-length')); }).catch(() => {}); $('fvl').hidden = i === 0; $('fvr').hidden = i === n - 1; mark();
    // Kurz vor dem Ende die nächsten holen
    if (i > n - 6 && grew !== n && (shots.length > shown || shots.length < (album?.n || 0))) { grew = n; shown += PAGE; draw(); load(); }
  }
  function mark() {
    title.lastChild.textContent = `${now + 1} von ${Math.max(album?.n || 0, reel.children.length)}`;
    [...strip.children].forEach((e, k) => { if (k === now) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
    const e = strip.children[now]; if (e) strip.scrollTo({ left: e.offsetLeft + 27 - strip.clientWidth / 2, behavior: dlg.dataset.on ? 'smooth' : 'auto' });
  }
  // Nachgeladene Bilder hinten anhängen, während die Ansicht offen ist
  function grow() {
    const last = reel.lastElementChild?.dataset.id, see = shots.slice(0, shown), from = last ? see.findIndex(s => s.id === last) + 1 : 0; if (last && !from) return;
    for (const s of see.slice(from)) {
      const e = document.createElement('div'), b = document.createElement('button'); e.dataset.id = s.id; e.dataset.v = s.v ? 1 : ''; reel.append(e);
      b.setAttribute('aria-label', s.v ? 'Video' : 'Foto'); b.innerHTML = `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">${s.v ? PLAY : ''}`; b.firstChild.onerror = x => { x.target.hidden = true; }; b.firstChild.src = src(s.id, 'thumbnail'); strip.append(b);
    }
    if (last && see.length > from) { $('fvr').hidden = now === reel.children.length - 1; mark(); }
  }
  function big(id) {
    now = -1; grew = 0; z = { s: 1, x: 0, y: 0 }; reel.textContent = strip.textContent = ''; delete dlg.dataset.on; dlg.classList.remove('bare'); grow();
    dlg.showModal(); reel.scrollLeft = [...reel.children].findIndex(e => e.dataset.id === id) * reel.clientWidth; near(); dlg.dataset.on = 1;
  }
  let sc = 0; reel.addEventListener('scroll', () => { sc ||= requestAnimationFrame(() => { sc = 0; near(); }); }, { passive: true });
  const to = (i, soft) => { if (z.s > 1) flat(); reel.scrollTo({ left: i * reel.clientWidth, behavior: soft ? 'smooth' : 'instant' }); };
  const step = d => to(Math.max(0, Math.min(reel.children.length - 1, now + d)), true);
  addEventListener('resize', () => { if (dlg.open && now >= 0) { flat(); reel.scrollLeft = now * reel.clientWidth; } });

  // Finger: Browser wischt seitwärts, der Rest läuft hier
  const pt = new Map(); let g0 = null, tap = 0, gone = 0;
  const pair = () => { const [a, b] = [...pt.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, n: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
  const pull = y => { gone = y; dlg.classList.toggle('pull', y > 0); dlg.style.setProperty('--o', Math.max(0, 1 - y / 420)); const p = stage(); if (p) { p.style.transition = y ? '' : 'transform .2s'; p.style.transform = y ? `translateY(${y}px) scale(${1 - y / 2400})` : ''; } };
  reel.addEventListener('pointerdown', e => {
    if (e.target.closest('video') || pt.size > 1) return;
    pt.set(e.pointerId, [e.clientX, e.clientY]); if (gone) pull(0);
    g0 = { x: e.clientX, y: e.clientY, t: e.timeStamp, z: { ...z }, m: pt.size > 1 ? 99 : 0, two: pt.size > 1 ? pair() : null };
  });
  reel.addEventListener('pointermove', e => {
    if (!pt.has(e.pointerId) || !g0) return; pt.set(e.pointerId, [e.clientX, e.clientY]);
    const dx = e.clientX - g0.x, dy = e.clientY - g0.y; g0.m = Math.max(g0.m, Math.hypot(dx, dy));
    if (g0.two) { if (!stage()?.querySelector('img')) return; const q = pair(), s = Math.max(.8, Math.min(5, g0.z.s * q.n / g0.two.n)); zoomTo(s, g0.two.x, g0.two.y, g0.z); z.x += q.x - g0.two.x; z.y += q.y - g0.two.y; if (s > 1) limit(); apply(); }
    else if (z.s > 1) { z.x = g0.z.x + dx; z.y = g0.z.y + dy; limit(); apply(); }
    else if (gone || (e.pointerType !== 'mouse' && dy > 10 && dy > Math.abs(dx) * 1.3)) pull(Math.max(0.1, dy));
  });
  const up = e => {
    if (!pt.delete(e.pointerId) || !g0) return;
    if (g0.two) { if (z.s < 1.05) flat(true); if (pt.size) { const [a] = pt.values(); g0 = { x: a[0], y: a[1], t: e.timeStamp, z: { ...z }, m: 99, two: null }; } return; }
    if (gone) { const fast = gone / Math.max(1, e.timeStamp - g0.t) > .5; if (e.type === 'pointerup' && (gone > 110 || (fast && gone > 40))) dlg.close(); else pull(0); return; }
    if (e.type !== 'pointerup' || g0.m > 9 || e.timeStamp - g0.t > 400) return;
    if (tap) { clearTimeout(tap); tap = 0; if (!stage()?.querySelector('img')) return; if (z.s > 1) flat(true); else { zoomTo(2.5, e.clientX, e.clientY); limit(); apply(true); } return; }
    tap = setTimeout(() => { tap = 0; dlg.classList.toggle('bare'); }, 240);
  };
  reel.addEventListener('pointerup', up); reel.addEventListener('pointercancel', up);
  strip.addEventListener('click', e => { const i = [...strip.children].indexOf(e.target.closest('button')); if (i >= 0) to(i, Math.abs(i - now) < 2); });
  $('fvl').onclick = () => step(-1); $('fvr').onclick = () => step(1);
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  dlg.addEventListener('close', () => { const e = slide()?.dataset.id; clearTimeout(tap); tap = 0; pt.clear(); g0 = null; pull(0); reel.classList.remove('zo'); reel.textContent = strip.textContent = ''; now = -1; if (e) $('fog')?.querySelector(`[data-id="${CSS.escape(e)}"]`)?.scrollIntoView({ block: 'nearest' }); });
  $('foc').onclick = () => dlg.close();
  // Ein Bild sichern. War das Laden zu langsam, will das iPhone fürs Menü einen zweiten Tipp
  save.onclick = async e => {
    const { id, v } = slide().dataset, say = t => { if (slide()?.dataset.id === id) title.lastChild.textContent = t; }; if (v && !(sizes.get(id) <= HEAVY)) return;
    e.preventDefault(); if (save.classList.contains('lauf')) return;
    try {
      if (held?.id !== id) { save.classList.add('lauf'); say('Wird geladen …'); held = { id, f: await grab(id, cur) }; }
      save.classList.remove('lauf'); if (slide()?.dataset.id !== id) return;
      if (!ios([held.f])) { store(held.f); say('Gespeichert'); return; }
      await navigator.share({ files: [held.f] }); save.classList.remove('da'); say('Gesichert');
    } catch (x) { save.classList.remove('lauf'); if (x.name === 'NotAllowedError') { save.classList.add('da'); say('Bereit, nochmals tippen'); } else if (x.name === 'AbortError' && held?.id === id) mark(); else say('Hat nicht geklappt'); }
  };

  fo.addEventListener('change', e => { if (e.target.id === 'fof') { const a = [...e.target.files]; e.target.value = ''; if (a.length) add(a); } });
  fo.addEventListener('click', e => {
    const t = e.target.closest('[data-t]')?.dataset.t; if (t) { if (t !== tab) { tab = t; pick = null; load(); draw(); tried = 0; make(); fo.scrollTop = 0; } return; }
    const id = e.target.closest('[data-id]')?.dataset.id; if (id && pick) { if (!pick.delete(id)) pick.add(id); return draw(); } if (id) return big(id);
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f === 'again') { for (const x of list) if (again(x)) { x.s = 'warten'; x.p = 0; } pump(); }
    if (f === 'done') { clear(); draw(); }
    if (f === 'more') { shown += PAGE; draw(); load(); }
    if (f === 'join') { view('gruppe'); hash(''); }
    if (f === 'pick') { pick = new Set(); draw(); }
    if (f === 'alle') everything();
    if (f === 'los' && pick?.size) fetchAll([...pick]);
    if (f === 'hand') hand();
    if (f === 'stop') { job?.stop.abort(); job = pick = null; draw(); }
    if (f === 'load') load();
    if (f === 'make') make(true);
  });
  addEventListener('view', () => { if (S.view === 'fotos') { if (link() !== cur || Date.now() - at > 20000 || !album) load(); draw(); make(); } });
  addEventListener('album', () => { if (S.view === 'fotos' && link() !== cur) load(); });
  addEventListener('online', () => draw()); addEventListener('offline', () => draw());
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; lock = null; pump(); if (S.view === 'fotos') load(); });
  setInterval(() => { if (S.view !== 'fotos' || document.hidden || dlg.open || window.uploading) return; if (Date.now() - at > 60000) load(); make(); }, 15000);
  if (S.view === 'fotos') { view('fotos'); hash('', true); }
})();
