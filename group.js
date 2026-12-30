// "Gruppe": in einer Gruppe live sehen, wer wo ist.
// Der Gruppencode steckt im Einladungslink hinter dem # und geht nie an den Server. Aus ihm entstehen
// die Raumnummer und der Schlüssel, mit dem Name und Ort schon auf dem Gerät verschlüsselt werden.
(() => {
  const KEY = 'better-praisecamp-group', ALWAYS = 9e15, API = 'api/group';
  const COLORS = ['#ff5c8a', '#c58bff', '#ff9a3d', '#ffe04d', '#4fe3c1', '#ff8fd0', '#a6e34f', '#7fd4ff'];
  const PICK = [...COLORS, '#2f8fff'], NAMES = ['Pink', 'Violett', 'Orange', 'Gelb', 'Türkis', 'Rosa', 'Grün', 'Hellblau', 'Blau'];
  // G: Gruppe auf diesem Gerät. bye: Abmeldungen, die der Server noch nicht bestätigt hat.
  let G = null, bye = [], invite = '', keys = null, seen = new Map(), shift = 0, state = '', busy = false, sure = false;
  let got = 0, sent = 0, last = '', help = false, edit = false, draft = null, named = false, title = null, adm = '', manage = false, ask = '', pw = null, pwErr = '', out = false, track = 0; // track: wann OwnTracks zuletzt gesendet hat
  // Dieselbe Gruppe bleibt dasselbe Objekt. Sonst hielte eine Anfrage, die gerade läuft, sie für gewechselt und meldete den Standort ab
  const load = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY)), g = s?.g || null; bye = s?.bye || [];
      if (G && g && g.code === G.code) { for (const k of Object.keys(G)) if (!(k in g)) delete G[k]; Object.assign(G, g); } else G = g;
      if (G?.until === ALWAYS && !G.af) G.until = CAMP_END; // eingeschaltet, bevor es das Ende gab
    } catch {}
  };
  // Zeigen gilt, bis man es ausschaltet, längstens bis zum Lagerende. af: erst danach eingeschaltet
  const share1 = () => { const late = Date.now() >= CAMP_END; if (late) G.af = 1; else delete G.af; G.until = late ? ALWAYS : CAMP_END; };
  load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ g: G, bye })); } catch {} };

  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n)), utf = s => new TextEncoder().encode(s);
  async function derive(code) {
    const h = t => crypto.subtle.digest('SHA-256', utf(t + code));
    const hex = u => [...new Uint8Array(u)].map(x => x.toString(16).padStart(2, '0')).join('');
    return { code, room: hex(await h('raum:')), key: await crypto.subtle.importKey('raw', await h('schluessel:'), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }
  // Admin-Code dieses Geräts als Hash, so wie ihn der Server kennt
  let own = ''; const known = async a => { own = a ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf(a)))].map(x => x.toString(16).padStart(2, '0')).join('') : ''; };
  // Admin-Code aus dem Passwort. Der Gruppencode dient als Salz, so passt das Passwort nur zu dieser Gruppe.
  async function fromPw(text, code) {
    const k = await crypto.subtle.importKey('raw', utf(text), 'PBKDF2', false, ['deriveBits']);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 300000, salt: utf('admin:' + code) }, k, 128)));
  }
  const boss = () => !!own && own === adm;
  async function seal(k, id, data) {
    const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf(id) }, k.key, utf(JSON.stringify(data))));
    return b64(new Uint8Array([...iv, ...c]));
  }
  const album = l => Array.isArray(l) && /^(slug|key)=[\w-]{1,120}$/.test(l[0]) && Number.isFinite(l[1]) ? [l[0], l[1]] : null;
  async function unseal(k, id, c) {
    try {
      const u = raw(c), d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: utf(id) }, k.key, u.slice(12))));
      const n = String(d.n || '').trim().slice(0, 20); if (!n) return null;
      const text = (s, l) => String(s || '').trim().slice(0, l);
      if (Number.isFinite(d.tp?.at)) { const m = d.tp, own = m.b in BLD && [m.x, m.y].every(Number.isFinite); return P.some(p => p.slug === m.z) || own ? { n, tp: { at: m.at, t: text(m.t, 30), z: P.some(p => p.slug === m.z) ? m.z : '', g: text(m.g, 22), o: text(m.o, 60), ...(Array.isArray(m.m) && { m: m.m.slice(0, 40).map(x => [text(x?.[0], 8), text(x?.[1], 20)]).filter(x => x[1]) }), ...((m.p === 1 || m.p === 2) && { p: m.p }), ...((m.q === 'p' || m.q === 'o') && { q: m.q }), ...(/^t[\w-]{10,12}$/.test(m.u) && { u: m.u }), ...(Array.isArray(m.r) && { r: [...new Set(m.r)].filter(d => Number.isInteger(d) && d > 26 && d < 33).sort() }), ...(own && { b: m.b, f: m.f in LEVEL[m.b] ? +m.f : null, x: +m.x, y: +m.y }) } } : null; } // Treffpunkt
      if (d.rn) return /^[\w-]{22}$/.test(d.rn.k) && Array.isArray(d.rn.to) ? { n, rn: { k: d.rn.k, to: d.rn.to.slice(0, 60).map(x => text(x, 22)) } } : null; // Kopfregen (regen.js)
      if (d.kg) return text(d.kg.name, 20) && Array.isArray(d.kg.m) ? { n, kg: { name: text(d.kg.name, 20), m: d.kg.m.slice(0, 40).map(m => [text(m?.[0], 8), text(m?.[1], 20)]).filter(m => m[1]) } } : null; // Kleingruppe
      if (typeof d.p === 'string') return { n, h: PICK[d.h] ? +d.h : 0, m: String(d.m || ''), plan: new Set(d.p.split('.').slice(0, 80)), al: album(d.al), gl: album(d.gl), gn: Array.isArray(d.gn) && typeof d.gn[0] === 'string' && Number.isFinite(d.gn[1]) ? [text(d.gn[0], 30), d.gn[1]] : null, ps: Array.isArray(d.ps) && d.ps.length === 3 && d.ps.every(x => typeof x === 'string' && x.length < 700) && /^https:/.test(d.ps[0]) ? d.ps : null }; // Auswahl im Programm, Links zum Camp-Album (al) und zum Album der Gruppe (gl), Adresse für Meldungen (ps)
      const w = /^[\w-]{22}$/.test(d.w?.i) && /^[\w-]{32}$/.test(d.w?.k) ? { i: d.w.i, k: d.w.k } : undefined;
      const h = PICK[d.h] ? +d.h : undefined; // selbst gewählte Farbe
      const o = d.k && Math.abs(d.o) <= 40 ? +d.o : undefined; // Abgleich der Höhe auf dem Gerät
      const af = d.af ? 1 : undefined; // erst nach dem Camp eingeschaltet
      const ni = d.ni ? 1 : undefined; // nachts unsichtbar
      if (d.hid) return { n, h, w, o, ni, hid: 1 };
      if (d.far) return { n, h, w, o, af, ni, far: 1 };
      if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || (d.b && !(d.b in BLD))) return null;
      return { n, h, w, o, af, ni, l: Number.isInteger(d.l) ? d.l : undefined, b: d.b || '', f: d.b && d.f in LEVEL[d.b] ? +d.f : null, x: Math.max(-20, Math.min(130, d.x)), y: Math.max(-20, Math.min(160, d.y)), a: Math.round(+d.a) || 0 };
    } catch { return null; }
  }

  // OwnTracks verschlüsselt mit NaCl secretbox, das kann der Browser nicht selbst. Die Bibliothek lädt erst, wenn jemand es nutzt.
  let lib = null;
  const nacl = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/nacl-fast.min.js'; s.onload = () => ok(window.nacl); s.onerror = () => { lib = null; s.remove(); no(new Error('nacl')); }; document.head.append(s); });
  async function spots(w, list) { // Standorte aus OwnTracks, neuster zuerst
    const N = await nacl(), key = new Uint8Array(32); key.set(utf(w.k)); const all = [];
    for (const [t, c] of list) try {
      const u = raw(c), o = N.secretbox.open(u.slice(24), u.slice(0, 24), key), d = o && JSON.parse(new TextDecoder().decode(o));
      if (d?._type !== 'location' || ![d.lat, d.lon, d.tst].every(Number.isFinite)) continue;
      all.push({ t: Math.min(d.tst * 1000, t), lat: d.lat, lon: d.lon, acc: Number.isFinite(d.acc) ? Math.max(5, d.acc) : 50, alt: d.alt, vac: d.vac });
    } catch {}
    return all.sort((a, b) => b.t - a.t);
  }
  async function merge(items, boxes) { // Standort aus dem Hintergrund übernehmen, wenn die App selbst seit zwei Minuten nichts mehr geschickt hat
    for (const [, e] of items) {
      const w = e.d?.w, list = w && boxes.get(w.i); if (!list?.length) continue;
      // Zu ungenaue überspringen
      for (const p of await spots(w, list).catch(() => [])) {
        if (e.d.ni && night(p.t)) continue; // auch am Morgen nicht zeigen, wo jemand in der Nacht war
        let a = null; try { a = p.t > e.t + 120000 && LOC.at(p.lat, p.lon, p.acc, e.d.b, e.d.f, p.alt, p.vac, e.d.o); } catch {} // ein einzelner Standort darf die Gruppe nicht aufhalten
        if (a) { e.d = { n: e.d.n, h: e.d.h, w, o: e.d.o, ni: e.d.ni, ...a }; e.t = p.t; break; }
      }
    }
  }
  const setup = () => 'owntracks:///config?inline=' + encodeURIComponent(btoa(JSON.stringify({ _type: 'configuration', mode: 3, url: `${new URL(API, location.href.split('#')[0])}?r=${keys.room}&i=${G.w.i}`, auth: false, deviceId: 'handy', tid: 'PC', encryptionKey: G.w.k, monitoring: 2, locatorDisplacement: 50, locatorInterval: 180, downgrade: 20, extendedData: true })));

  // Als App installiert? Sie hat einen eigenen Speicher, und Links öffnen sich im Browser statt in ihr.
  const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const codeOf = s => /#gruppe=([\w-]{22})(?![\w-])/.exec(s)?.[1] || '';
  const live = () => !!G && G.until > Date.now();
  const auto = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length;
  // «Nachts unsichtbar» aus dem Ü18-Panel (night.js). ni steht im eigenen Eintrag: Die Handys der anderen blenden ihn von 22:00 bis 07:00 aus,
  // auch wenn diese App dann zu ist oder OwnTracks weiter sendet. Ist sie offen, schickt sie in dieser Zeit statt des Orts nur hid.
  let ni = false; const readNi = () => { try { const d = JSON.parse(localStorage.getItem('better-praisecamp-ue18')); ni = !!(d?.on && d.hide); } catch { ni = false; } }; readNi();
  const night = t => { const m = Math.floor(t / 6e4 + 60) % 1440; return t < CAMP_END && (m >= 1320 || m < 420); }; // Schweizer Winterzeit
  const veil = () => ni && night(Date.now() - shift);
  const color = (id, h) => PICK[h ?? auto(id)];
  const place = d => d.far ? 'nicht auf dem Gelände' : !d.b ? 'draussen bei den Hallen' : `${BLD[d.b]}, ${d.f === null ? 'Stock unbekannt' : (d.g ? 'zuletzt ' : '') + FL(d.f)}`;
  const age = t => { const n = Math.max(0, Math.floor((Date.now() - shift - t) / 6e4)); return n < 1 ? 'gerade eben' : n < 60 ? `vor ${n} Min.` : n < 1440 ? `vor ${Math.floor(n / 60)} Std.` : n < 2880 ? 'vor 1 Tag' : `vor ${Math.floor(n / 1440)} Tagen`; };
  // Wer drei Minuten lang in keiner Antwort mehr vorkommt, ist weg
  const others = () => [...seen].filter(([id, e]) => e.d && !e.d.plan && !e.d.tp && !e.d.kg && !e.d.rn && id !== G?.id && got - e.s < 180000 && (e.d.af || Date.now() < CAMP_END) && !e.d.hid && !(e.d.ni && night(Date.now() - shift))).sort((a, b) => a[1].d.n.localeCompare(b[1].d.n)); // nach dem Camp sind alle aus, auch wessen App zu ist

  // Name und Auswahl im Programm: ein eigener Eintrag pro Person, auch wenn sie leer ist. So sieht die Gruppe alle, auch ohne Standort
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const plans = () => [...seen].filter(([id, e]) => e.d?.plan && id !== G?.pid && got - e.s < 180000 && !same(e.d.n, G.name)).sort((a, b) => b[1].t - a[1].t).filter(([, e], i, a) => a.findIndex(x => same(x[1].d.n, e.d.n)) === i).sort((a, b) => a[1].d.n.localeCompare(b[1].d.n));
  const planOnly = () => plans().filter(([, e]) => !others().some(([id, o]) => id === e.d.m || same(o.d.n, e.d.n)));
  const spread = () => PLAN.group(G ? { color: PICK[G.h ?? auto(G.id)] } : null, G ? plans().map(([, e]) => ({ name: e.d.n, color: PICK[e.d.h], p: e.d.plan })) : []);
  let planLast = '', planAt = 0;
  async function sendPlan(k) {
    const p = PLAN.pack;
    if (!G.pid) { G.pid = b64(rnd(16)); save(); }
    const g = G, d = { n: g.name, h: g.h ?? auto(g.id), m: g.id, p, ...(PUSH.sub && { ps: PUSH.sub }), ...(g.al && { al: g.al }), ...(g.gl && { gl: g.gl }), ...(g.gn && { gn: g.gn }) }, s = JSON.stringify([g.pid, d]); if (s === planLast) return;
    const a = await call(k.room, { i: g.pid, k: 1, c: await seal(k, g.pid, d) }); if (G !== g) { leave(k.room, g.pid); return; }
    planLast = s; planAt = Date.now(); await take(k, a);
  }

  // Treffpunkte und Kleingruppen (treff.js): je ein eigener Eintrag. Eigene bleiben auf dem Gerät, bis sie sicher
  // angekommen sind, und gehen nochmals hinaus, wenn der Speicher sie verliert
  const WET = 18e5, gone = new Set(), extras = () => [...seen].filter(([id, e]) => (e.d?.tp || e.d?.kg) && !gone.has(id) && (G?.mine?.[id] || got - e.s < 180000)).map(([id, e]) => ({ id, n: e.d.n, own: !!G?.mine?.[id], tp: e.d.tp, kg: e.d.kg }));
  async function sendExtras(k) {
    const g = G; for (const [id, o] of Object.entries(g.mine || {})) {
      if (o.d.tp && TREFF.end(o.d.tp) < Date.now() - 108e5) { delete g.mine[id]; seen.delete(id); leave(k.room, id); continue; }
      if (o.d.rn && Date.now() - o.d.v > WET) { delete g.mine[id]; seen.delete(id); leave(k.room, id); continue; }
      if (o.s) continue;
      const v = o.d.v, a = await call(k.room, { i: id, k: 1, c: await seal(k, id, { n: g.name, ...o.d }) }); if (G !== g) { leave(k.room, id); return; }
      if (g.mine[id] && g.mine[id].d.v === v) Object.assign(g.mine[id], { s: 1, a: Date.now() }); save(); await take(k, a); if (G !== g) return;
    }
  }
  const quit = room => { for (const id of Object.keys(G?.mine || {})) leave(room, id); };

  // Köpfe für den Regen: eigener Raum mit demselben Schlüssel, damit die Bilder nicht bei jedem Abgleich mitkommen. Neuster zuerst
  const attic = async () => { const k = await derive(G.code); return { key: k.key, room: [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf('kopf:' + G.code)))].map(x => x.toString(16).padStart(2, '0')).join('') }; };
  async function heads() {
    const k = await attic(), a = await call(k.room), list = await Promise.all(a.m.filter(e => e[2]).sort((x, y) => y[1] - x[1]).map(async ([id, , c]) => { try { const u = raw(c), d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: utf(id) }, k.key, u.slice(12)))); return { k: id, j: d.j, r: d.r }; } catch { return null; } }));
    return list.filter(Boolean);
  }
  async function addHead(h) { const k = await attic(); await call(k.room, { i: h.k, k: 1, c: await seal(k, h.k, { j: h.j, r: h.r }) }); }

  async function call(room, body) {
    // In vollen Hallen hängen Anfragen manchmal, nach zwölf Sekunden lieber neu versuchen
    const stop = new AbortController(), id = setTimeout(() => stop.abort(), 12000), signal = stop.signal;
    const r = await fetch(body ? API : `${API}?r=${room}`, body ? { signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ r: room, ...body }) } : { signal, cache: 'no-store' }).then(async r => ({ ok: r.ok, status: r.status, data: r.ok ? await r.json() : null })).catch(e => { throw new Error(e.name === 'AbortError' ? 'langsam' : e.name === 'SyntaxError' ? 'antwort' : 'netz'); }).finally(() => clearTimeout(id));
    if (!r.ok) throw new Error(r.status); return r.data;
  }
  // Die letzte Antwort (verschlüsselt, wie sie kam) bleibt auf dem Gerät: Ohne Verbindung siehst du so den letzten Stand
  const PAST = 'better-praisecamp-last', forget = () => { try { localStorage.removeItem(PAST); } catch {} };
  async function recall(k) {
    let a = null; try { a = JSON.parse(localStorage.getItem(PAST)); } catch {} if (a?.room !== k.room || !Array.isArray(a.m)) return;
    const items = await Promise.all(a.m.map(async ([id, t, c]) => [id, { t, s: 1, d: c ? await unseal(k, id, c) : null }]));
    await merge(items, new Map(a.m.filter(e => Array.isArray(e[3])).map(e => [e[0], e[3]])));
    if (G?.code === k.code && !got) for (const [id, e] of items) if (!seen.has(id)) seen.set(id, e);
    show();
  }
  async function take(k, a) {
    const items = await Promise.all(a.m.map(async ([id, t, c]) => [id, { t, d: c ? await unseal(k, id, c) : null }]));
    // Hat jemand den Stock von Hand bestätigt, gleichen die anderen ihre Höhe daran ab
    const os = items.filter(([id, e]) => id !== G?.id && e.d?.o !== undefined && a.now - e.t < 108e5).map(([, e]) => e.d.o).sort((x, y) => x - y);
    for (const [id, { d }] of items) if (id !== G?.id && d?.l !== undefined && d.b && d.f !== null) LOC.plane(d.b, d.l, d.f);
    if (os.length) LOC.learn(os[os.length >> 1]);
    const boxes = new Map(a.m.filter(e => Array.isArray(e[3])).map(e => [e[0], e[3]]));
    await merge(items, boxes);
    if (G?.code !== k.code) return; // inzwischen gewechselt oder verlassen
    shift = Date.now() - a.now;
    got = Date.now(); try { localStorage.setItem(PAST, JSON.stringify({ room: k.room, m: a.m })); } catch {}
    for (const [id, e] of items) e.s = got;
    for (const [id, e] of items) if (!seen.has(id) || seen.get(id).t <= e.t) seen.set(id, e);
    for (const [id, o] of Object.entries(G.mine || {})) { const e = a.m.find(e => e[0] === id); if (e && !e[2]) { delete G.mine[id]; seen.delete(id); save(); } else if (!e && o.s && Date.now() - o.a > 10000) o.s = 0; }
    // Fotoalbum: Der neuste Link in der Gruppe gilt, jedes Handy schickt ihn mit und hält ihn so am Leben
    // Ebenso der Gruppenname (gn)
    for (const w of ['al', 'gl', 'gn']) {
      const l = items.map(([, e]) => e.d?.[w]).filter(l => l && l[1] < Date.now() + 864e5).sort((x, y) => y[1] - x[1])[0];
      if (l && l[1] > (G[w]?.[1] || 0)) { G[w] = l; save(); if (w !== 'gn') dispatchEvent(new Event('album')); }
    }
    adm = a.adm || ''; await known(G?.a);
    if (G?.code !== k.code) return;
    if (a.m.some(e => (e[0] === G.id || e[0] === G.pid) && e[3] === -1)) { // vom Admin entfernt
      G = null; forget(); out = true; edit = manage = false; last = ''; LOC.shared = false; seen.clear(); tint(); save(); LOC.card(); draw(); return;
    }
    // Ging der eigene Eintrag im Speicher verloren, nochmals schicken
    if (G.pid && planLast && Date.now() - planAt > 10000 && !a.m.some(e => e[0] === G.pid && e[2])) { if (a.m.some(e => e[0] === G.pid)) G.pid = undefined; planLast = ''; }
    // Auf einem anderen Gerät übernommen: hier nicht mehr zeigen
    if (live() && a.m.some(e => e[0] === G.id && !e[2])) { G.until = 0; last = ''; LOC.shared = false; save(); LOC.card(); }
    // Gleiche OwnTracks-Verbindung unter einer alten Kennung: das bin sicher ich
    if (live()) for (const [id, e] of items) if (id !== G.id && e.d?.w && e.d.w.i === G.w?.i) { seen.delete(id); leave(k.room, id); }
    track = boxes.get(G.w?.i)?.at(-1)?.[0] || 0;
    state = '';
  }
  // Alle paar Sekunden: abmelden, eigenen Standort senden oder die anderen abfragen
  // Was genau nicht klappt. Ein einzelner Aussetzer ist in vollen Hallen normal und wird nicht gemeldet.
  let fails = 0;
  function trouble(e) {
    const m = String(e.message);
    if (m === '409') return 'Die Gruppe ist voll.';
    if (document.hidden || ++fails < 2) return state;
    const why = navigator.onLine === false ? 'Dein Handy hat gerade kein Internet.' : m === 'langsam' ? 'Das Netz ist gerade zu langsam, nach 12 Sekunden kam keine Antwort.' : m === 'netz' ? 'Das Handy erreicht den Server gerade nicht.' : /^\d{3}$/.test(m) ? `Der Server meldet Fehler ${m}.` : `Fehler in der App: ${m.slice(0, 80)}.`;
    return `Keine Verbindung: ${why} ${got ? `Letzter Kontakt ${age(got - shift)}. ` : ''}Die App versucht es weiter.`;
  }
  // Sparmodus: Im Programm und eine Minute nach der letzten Berührung reicht es, seltener nachzufragen.
  // Der eigene Eintrag geht alle 90 Sekunden hinaus, die Antwort darauf bringt den Stand der Gruppe mit.
  let touched = Date.now();
  const every = () => S.saver && (S.view === 'programm' || Date.now() - touched > 60000) ? 100000 : 15000;
  const awake = () => { touched = Date.now(); if (G && touched - got > 15000 && S.view !== 'programm') sync(); };
  addEventListener('pointerdown', awake, { capture: true, passive: true }); addEventListener('view', () => { touched = Date.now(); if (G && touched - got > 15000) sync(true); });
  async function sync(now) {
    if (busy || document.hidden) return;
    busy = true;
    try {
      for (const x of [...bye]) {
        let a; try { a = await call(x.room, { i: x.id, c: '', w: x.w && !(live() && G.w?.i === x.w) ? x.w : undefined }); } catch (e) { if (!/^4\d\d$/.test(e.message)) throw e; /* wird nie klappen und darf den Rest nicht aufhalten */ bye = bye.filter(y => y !== x); save(); continue; }
        const mine = a.m.find(e => e[0] === x.id);
        if (mine && !mine[2] && x.sent) { bye = bye.filter(y => y !== x); } else x.sent = 1;
        save();
      }
      if (G) {
        if (keys?.code !== G.code) keys = await derive(G.code);
        if (!got && !seen.size) await recall(keys);
        const k = keys, me = G, id = G.id, p = !live() ? null : veil() ? { hid: 1 } : LOC.now, t = Date.now(), nn = ni;
        if (p) {
          const o = last && JSON.parse(last), { name: n, h } = me, jump = !o || o.n !== n || o.h !== h || o.b !== p.b || o.f !== p.f || o.far !== p.far || o.hid !== p.hid || o.ni !== nn, move = !jump && !p.far && Math.hypot(o.x - p.x, o.y - p.y) * GEO.m > 10;
          if (jump || (move && t - sent > 20000) || t - sent > 90000) {
            const a = await call(k.room, { i: id, k: 1, w: me.w?.i, c: await seal(k, id, { n, h, w: me.w, ...(me.af && { af: 1 }), ...(nn && { ni: 1 }), ...p }) });
            // Während des Sendens ausgeschaltet: gleich wieder abmelden
            if (G !== me || G.id !== id || !live()) leave(k.room, id, me.w?.i); else { sent = t; last = JSON.stringify({ ...p, n, h, ni: nn }); }
            await take(k, a);
          }
        }
        if (G === me) await sendPlan(k);
        if (G === me) await sendExtras(k);
        if (now || Date.now() - got > every()) await take(k, await call(k.room));
        if (G?.a && !adm && G.code === k.code) await take(k, await call(k.room, { a: G.a }));
      }
      fails = 0;
    } catch (e) { state = trouble(e); }
    busy = false; show();
  }
  function leave(room, id, w) { if (!bye.some(x => x.id === id && x.room === room)) bye.push({ room, id, w }); save(); }
  async function hide() { // nicht mehr zeigen
    const g = G; g.until = 0; track = 0; last = ''; sent = 0; LOC.shared = false; save(); seen.delete(g.id);
    leave((await derive(g.code)).room, g.id, g.w?.i);
  }

  let old = '';
  function show() {
    if (LOC.hid !== veil()) { LOC.hid = veil(); LOC.card(); }
    spread(); TREFF.update();
    const o = others(), old30 = e => Date.now() - shift - e.t > 18e5, key = JSON.stringify(o.map(([id, e]) => [id, e.d, old30(e) && age(e.t)]));
    if (key !== old) { old = key; showPals(o.filter(([, e]) => !e.d.far).map(([id, e]) => [id, e.d, old30(e) ? ' · ' + age(e.t) : '']).map(([id, d, since]) => ({ id, name: d.n + since, color: color(id, d.h), at: d.b ? (d.f === null ? BLD[d.b] : FL(d.f)) : 'draussen', b: d.b, f: d.f ?? 0, x: d.x, y: d.y }))); }
    if (S.pals && !S.sel) fill($('pan'), $('pan'), people);
    if (S.view === 'einstellungen') fill($('sp'), $('set'), settings);
    dispatchEvent(new Event('gruppe'));
  }
  // Nur neu zeichnen, wenn sich etwas geändert hat und niemand gerade tippt
  function fill(box, scroll, make) {
    if (document.activeElement?.tagName === 'INPUT' && box.contains(document.activeElement)) return;
    const h = make(); if (box.dataset.h === h) return;
    const y = scroll.scrollTop, f = document.activeElement?.dataset?.g; const o = [...box.querySelectorAll('details')].map(d => d.open); box.innerHTML = h; box.dataset.h = h; box.querySelectorAll('details').forEach((d, i) => { d.open = !!o[i]; }); scroll.scrollTop = y;
    if (f) box.querySelector(`[data-g="${f}"]`)?.focus({ preventScroll: true });
  }
  function admin() {
    const b = `<button class="sw" data-g="adm" aria-expanded="${pw !== null}"><span><b>Admin</b><small>${boss() ? 'Du bist Admin dieser Gruppe' : adm ? 'Mit dem Passwort Admin werden' : 'Diese Gruppe hat noch keinen Admin'}</small></span>${arrow(pw !== null ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6')}</button>`;
    if (pw === null) return b;
    const t = boss() ? [G.p ? 'Neues Admin-Passwort' : 'Admin-Passwort festlegen', 'Speichern', 'Wer dieses Passwort eingibt, wird auch Admin. Wechselst du es, müssen andere Admins das neue eingeben.'] : adm ? ['Admin-Passwort', 'Admin werden', 'Admins können Personen aus der Gruppe entfernen.'] : ['Admin-Passwort festlegen', 'Admin werden', 'Damit wirst du Admin. Wer dieses Passwort eingibt, wird es auch.'];
    return `${b}<form class="fm" id="pf"><label>${t[0]}<input id="np" minlength="6" maxlength="60" required autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(pw)}"></label>${pwErr ? `<p class="tx" role="alert">${pwErr}</p>` : ''}<button class="bt">${t[1]}</button><p class="tx">${t[2]}</p></form>`;
  }
  async function setPw(text) {
    const g = G, k = keys, a = await fromPw(text, g.code); pwErr = '';
    try {
      if (boss() || !adm) await take(k, await call(k.room, { a: g.a && boss() ? g.a : a, n: a }));
      if (G !== g) return;
      await known(a);
      if (own === adm) { g.a = a; g.p = 1; pw = null; save(); } else { await known(g.a); pwErr = 'Das Passwort stimmt nicht.'; }
    } catch (e) { pwErr = e.message === '403' ? 'Inzwischen ist jemand anders Admin. Gib das Passwort dieser Person ein.' : 'Das hat nicht geklappt. Versuche es nochmals.'; if (e.message === '403') sync(true); }
    show();
  }
  async function kick(id) {
    const w = seen.get(id)?.d?.w?.i, k = keys; ask = '';
    const d = seen.get(id)?.d, all = [id, ...(d?.plan ? [] : [...seen].filter(([i, e]) => e.d?.plan && i !== G.pid && (e.d.m === id || (d && same(e.d.n, d.n)))).map(([i]) => i))];
    try { for (const i of all) await take(k, await call(k.room, { i, c: '', w: i === id ? w : undefined, a: G.a, z: 1 })); } catch { state = 'Entfernen hat nicht geklappt. Versuche es nochmals.'; }
    show();
  }
  const twin = o => o.find(([, e]) => e.d.n.toLowerCase() === G.name.toLowerCase());
  async function join(id) { // Eintrag von einem anderen Tab oder Browser übernehmen, samt OwnTracks
    const d = seen.get(id)?.d, room = (await derive(G.code)).room; if (!d) return;
    if (d.w) { if (G.w && live()) leave(room, G.id, G.w.i); G.w = d.w; G.id = b64(rnd(16)); }
    seen.delete(id); leave(room, id); last = '';
    if (!live()) { G.id = b64(rnd(16)); share1(); LOC.shared = true; if (LOC.on && !LOC.err) LOC.card(); else LOC.start(); }
    save(); show(); sync();
  }
  const NOTE = () => `<p class="note">Deinen Standort sieht nur, wer den Einladungslink hat. Dein Name steht in der Gruppe auch dann, wenn du keinen Standort zeigst. Name, Ort und Auswahl im Programm werden schon auf dem Handy verschlüsselt.</p><p class="note">Gesendet wird nur, solange die App offen ist${G?.w ? ' oder OwnTracks läuft' : ''}. Danach bleibt dein letzter Standort mit Zeitangabe stehen, höchstens 7 Tage.</p><p class="note">Er verschwindet, sobald du das Zeigen ausschaltest oder die Gruppe verlässt.</p>`;
  const HOME = APP ? '' : '<p class="note">Im Browser auf Teilen tippen und «Zum Home-Bildschirm» wählen. Die App hat einen eigenen Speicher, darum dort der Gruppe nochmals beitreten und den Einladungslink einfügen.</p>';
  // Eine Website darf im Hintergrund keinen Standort lesen. Wer will, lässt das OwnTracks machen.
  // Solange es klappt, braucht es die Anleitung nicht (OwnTracks meldet sich auch ohne Bewegung alle paar Minuten)
  const fresh = () => track && Date.now() - shift - track < 600000;
  function more() {
    if (fresh() && !help) return '';
    const s = track ? `OwnTracks hat ${age(track)} gesendet` : G.w ? 'Von OwnTracks ist noch nichts angekommen' : 'Mit der Gratis-App OwnTracks';
    const b = `<button class="sw" data-g="help" aria-expanded="${help}"><span><b>Auch bei geschlossener App</b><small>${s}</small></span>${arrow(help ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6')}</button>`;
    if (!help) return b;
    return `${b}<ol class="ol"><li>Lade OwnTracks fürs <a href="https://apps.apple.com/ch/app/owntracks/id692424691" target="_blank" rel="noopener">iPhone</a> oder für <a href="https://play.google.com/store/apps/details?id=org.owntracks.android" target="_blank" rel="noopener">Android</a>, öffne es und erlaube den Standort. Wähle «Immer», sobald das Handy danach fragt.</li><li>Tippe in OwnTracks oben links auf das «i», öffne die Einstellungen (Settings) und dort ganz unten «Remote Control». Schalte «Allow external configuration» ein.</li><li>Komm hierher zurück und tippe auf «Verbinden». OwnTracks fragt, ob es die Änderungen übernehmen soll.<br>${keys ? `<a class="bt" href="${esc(setup())}">Verbinden</a>` : ''}</li><li>Wähle in OwnTracks auf der Karte «Move» (deutsch «Bewegung»).</li><li>Schalte «Allow external configuration» wieder aus. Lass OwnTracks danach im Hintergrund offen und wisch es nicht weg.</li></ol><p class="tx">Das braucht viel Akku. Muss dich gerade niemand finden, stell OwnTracks auf «Quiet» (deutsch «Still»). Unter 20 Prozent sendet OwnTracks nur noch selten. Den Stock erkennt die App an der Höhe, sofern OwnTracks sie misst. Sonst steht dort der zuletzt bekannte. Nach einem Gruppenwechsel musst du neu verbinden.</p>`;
  }
  // Name und Farbe ändern. Die Farbe gilt sofort, der Name mit «Speichern».
  function mine() {
    const h = G.h ?? auto(G.id);
    const b = `<button class="sw" data-g="edit" aria-expanded="${edit}"><span><b>Name und Farbe</b><small>${esc(G.name)}</small></span><em><s style="--c:${PICK[h]}"></s>${arrow(edit ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6')}</em></button>`;
    return !edit ? b : `${b}<form class="fm" id="nf"><div class="cl9" role="group" aria-label="Farbe">${PICK.map((c, i) => `<button type="button" data-g="c${i}" aria-label="${NAMES[i]}" aria-pressed="${i === h}" style="--c:${c}"></button>`).join('')}</div><label>Name<input id="nn" maxlength="20" autocomplete="given-name" required value="${esc(draft ?? G.name)}"></label><button class="bt">Speichern</button></form>`;
  }
  // Name der Gruppe: Alle in der Gruppe dürfen ihn ändern, der neuste gilt
  const called = () => G?.gn?.[0] || '';
  function naming() {
    const b = `<button class="sw" data-g="named" aria-expanded="${named}"><span><b>Gruppenname</b><small>${esc(called() || 'Noch kein Name')}</small></span>${arrow(named ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6')}</button>`;
    return !named ? b : `${b}<form class="fm" id="tf"><label>Gruppenname<input id="gt" maxlength="30" autocomplete="off" value="${esc(title ?? called())}"></label><p class="tx">Alle in der Gruppe sehen den Namen und können ihn ändern.</p><button class="bt">Speichern</button></form>`;
  }
  const tint = () => tintMe(G && PICK[G.h] || '');
  people = () => {
    $('pan').dataset.h = '';
    const form = (t, x, b) => `<h2 class="ti">${t}</h2><p class="tx">${x}</p><form class="fm" id="gf"><label>Dein Name<input id="gn" maxlength="20" autocomplete="given-name" required value="${esc(G?.name || '')}"></label>${invite ? '' : '<label>Gruppenname (freiwillig)<input id="gt" maxlength="30" autocomplete="off"></label><label>Admin-Passwort (freiwillig)<input id="gp" minlength="6" maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>'}<button class="bt">${b}</button>${invite ? '<button type="button" class="bt q" data-g="no">Nicht beitreten</button>' : ''}</form>${invite ? '' : '<h2>Schon eingeladen?</h2><form class="fm" id="lf"><label>Einladungslink einfügen<input id="gl" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><p class="tx" id="ge" role="alert" hidden>In diesem Text steckt kein gültiger Einladungslink.</p><button class="bt q">Weiter</button></form>'}${NOTE()}${HOME}`;
    const gone = out && !G && !invite ? '<p class="tx" role="status"><b>Du wurdest aus der Gruppe entfernt.</b></p>' : '';
    if (invite) return form('Einladung in eine Gruppe', G ? 'Wenn du beitrittst, verlässt du deine bisherige Gruppe.' : 'Tritt bei und seht auf der Karte, wer wo ist.', 'Beitreten');
    if (!G) return gone + form('Sehen, wer wo ist', 'Erstelle eine Gruppe und schick den Link deinen Freunden.', 'Gruppe erstellen');
    const on = live(), o = others(), sw = on ? '' : share(); // Ist der Standort sichtbar, steht der Schalter nur noch in den Einstellungen
    const tw = twin(o), dup = tw ? `<p class="tx">«${esc(tw[1].d.n)}» heisst wie du. Bist du das aus einem anderen Tab oder Browser?</p><button class="bt q" data-g="twin">Das bin ich, nur hier zeigen</button>` : '';
    const only = planOnly();
    const them = o.length || only.length ? `<div class="hh"><h2>${esc(called() || 'Deine Gruppe')}</h2>${boss() ? `<button data-g="manage">${manage ? 'Fertig' : 'Bearbeiten'}</button>` : ''}</div><div class="gr">${[...o, ...only].map(([id, e]) => `<button class="p pp" ${manage ? `data-g="kick" data-k="${id}"` : `data-g="${id}"`} style="--c:${color(id, e.d.h)}"${(e.d.far || e.d.plan) && !manage ? ' disabled' : ''}><i>${esc([...e.d.n][0].toUpperCase())}</i><span><b>${esc(e.d.n)}</b><small>${e.d.plan ? 'zeigt keinen Standort' : esc(place(e.d))}</small></span><span class="st${manage ? ' rm' : ''}">${!manage ? (e.d.plan ? '' : age(e.t)) : ask === id ? 'Wirklich entfernen?' : 'Entfernen'}</span></button>`).join('')}</div>${dup}` : `${called() && `<h2>${esc(called())}</h2>`}<p class="tx">${got ? 'Noch ist niemand sonst da. Wer der Gruppe beitritt, erscheint hier.' : 'Deine Freunde werden geladen …'}</p>`;
    return `${state ? `<p class="tx" role="status">${state}</p>` : ''}${on && LOC.err ? '<p class="tx" role="status">Dein Standort fehlt der Gruppe. Mehr dazu in den Einstellungen.</p>' : ''}${sw}${TREFF.html()}${PUSH.offer ? flip('push', false, 'Meldungen einschalten', PUSH.text) : ''}${them}${PLAN.list()}
<div class="bts"><button class="bt" data-g="invite">Freunde einladen</button></div>${manage ? '<p class="note">Wer entfernt wurde, kann mit dem Einladungslink wieder beitreten. Willst du das verhindern, erstelle eine neue Gruppe.</p>' : ''}`;
  };
  const arrow = d => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const flip = (g, on, t, x) => `<button class="sw" role="switch" aria-checked="${on}" data-g="${g}"><span><b>${t}</b><small>${esc(x)}</small></span><u></u></button>`;
  function share() {
    const on = live(), until = !on ? '' : fresh() ? ', auch bei geschlossener App' : G.until === CAMP_END ? ', bis zum Lagerende' : G.until === ALWAYS ? ', bis du es ausschaltest' : ', bis ' + new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit' }).format(G.until) + ' Uhr';
    return flip('share', on, 'Der Gruppe zeigen, wo ich bin', !on ? 'Zurzeit sieht niemand, wo du bist' : veil() ? 'Bis 07:00 unsichtbar, danach wieder sichtbar' : LOC.err ? 'Kein Zugriff auf den Standort' : !LOC.now ? 'Standort wird gesucht …' : `Sichtbar als ${G.name}${until}`);
  }
  // Bereich "Einstellungen": alles, was man einmal einstellt, an einem Ort
  function settings() {
    const fold = (t, x) => x && `<details><summary class="sw"><b>${t}</b></summary>${x}</details>`;
    const here = !LOC.on ? 'Aus' : LOC.err ? 'Kein Zugriff' : !LOC.now ? 'Standort wird gesucht …' : place(LOC.now), row = (g, t, x) => `<button class="sw" data-g="${g}"><span><b>${t}</b><small>${x}</small></span>${g === 'floor' || g === 'join' ? arrow('M7 4l6 6-6 6') : ''}</button>`;
    return `<h2>Standort</h2><div class="bx">${flip('loc', LOC.on, 'Mein Standort auf der Karte', here)}${LOC.on && LOC.err ? `<p class="tx">${LOC.err}</p><button class="bt q" data-g="again">Nochmals versuchen</button>` : ''}${LOC.on && LOC.now?.b ? row('floor', 'Halle oder Stock stimmt nicht', 'Auf der Karte korrigieren') : ''}${G ? share() + (live() ? more() : '') : ''}</div>
${G ? `<h2>Profil</h2><div class="bx">${mine()}</div>` : ''}
<h2>Gruppe</h2><div class="bx">${G ? `${naming()}${got ? admin() : state ? `<p class="tx" role="status">${state}</p>` : ''}${row('leave', sure ? 'Wirklich verlassen?' : 'Gruppe verlassen', sure ? 'Nochmals tippen' : 'Die anderen sehen dich dann nicht mehr')}` : row('join', 'Du bist in keiner Gruppe', 'Gruppe erstellen oder beitreten')}</div>
<h2>App</h2><div class="bx">${flip('push', PUSH.on, 'Meldungen', PUSH.text)}${flip('saver', S.saver, 'Akku sparen', S.saver ? 'Misst und lädt seltener, wenn sich nichts bewegt' : 'Misst und lädt immer, braucht mehr Akku')}${row('fresh', 'Neuste Version laden', 'Öffnet die App neu')}${fold('Als App aufs Handy', HOME)}${G ? fold('Wer sieht meinen Standort?', NOTE()) : ''}</div>`;
  }

  for (const box of [$('pan'), $('sp')]) {
  box.addEventListener('submit', async e => {
    if (e.target.id === 'lf') {
      e.preventDefault(); const c = codeOf($('gl').value);
      if (c) { invite = c; $('gl').blur(); draw(); } else $('ge').hidden = false;
      return;
    }
    if (e.target.id === 'tf') {
      e.preventDefault(); const n = $('gt').value.replace(/\s+/g, ' ').trim().slice(0, 30); $('gt').blur(); named = false; title = null;
      if (n !== called()) { G.gn = [n, Math.max(Date.now() - shift, (G.gn?.[1] || 0) + 1)]; save(); }
      show(); sync(); return;
    }
    if (e.target.id === 'nf') {
      e.preventDefault(); const n = $('nn').value.trim().slice(0, 20); if (!n) return;
      $('nn').blur(); G.name = n; draft = null; edit = false; save(); show(); sync(); return;
    }
    if (e.target.id === 'pf') { e.preventDefault(); const v = $('np').value.trim(); if (v.length >= 6 && keys) { $('np').blur(); pw = v; await setPw(v); } return; }
    if (e.target.id !== 'gf') return; e.preventDefault();
    const name = $('gn').value.trim().slice(0, 20); if (!name) return;
    const label = ($('gt')?.value || '').replace(/\s+/g, ' ').trim().slice(0, 30), secret = $('gp')?.value.trim() || ''; document.activeElement?.blur(); const code = invite || b64(rnd(16)), first = !invite, a = first ? secret ? await fromPw(secret, code) : b64(rnd(16)) : undefined;
    if (G && live()) await hide();
    if (G?.pid) { const r = (await derive(G.code)).room; leave(r, G.pid); quit(r); }
    planLast = ''; G = { code, name, h: G?.h, id: b64(rnd(16)), until: 0, a, p: first && secret ? 1 : undefined, ...(first && label && { gn: [label, Date.now()] }) }; pw = null; pwErr = ''; edit = manage = out = false; adm = ''; draft = null; invite = ''; seen.clear(); help = false; track = got = sent = 0; last = ''; sure = false; save(); draw(); sync(true);
  });
  box.addEventListener('input', e => { if (e.target.id === 'nn') draft = e.target.value; if (e.target.id === 'gt' && named) title = e.target.value; if (e.target.id === 'np') pw = e.target.value; });
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-g]'), g = b?.dataset.g; if (!g) return;
    if (g !== 'leave') sure = false;
    if (g !== 'kick') ask = '';
    const to = v => { S.from = ''; view(v); hash(''); };
    if (g === 'loc') { LOC.on ? LOC.stop() : LOC.start(); show(); }
    else if (g === 'again') { LOC.again(); show(); }
    else if (g === 'floor') { const l = LOC.now; S.sel = null; if (l) { S.b = l.b; S.f = l.f; } to('karte'); LOC.edit(); }
    else if (g === 'join') to('gruppe');
    else if (g === 'push') { await PUSH.toggle(); show(); }
    else if (g === 'saver') { S.saver = !S.saver; try { localStorage.setItem(SAVER, S.saver ? '1' : '0'); } catch {} if (!S.saver) LOC.renew(); show(); }
    else if (g === 'fresh') { b.querySelector('small').textContent = 'Wird geladen …'; await Promise.race([navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}), new Promise(ok => setTimeout(ok, 4000))]); location.reload(); }
    else if (g === 'prog') { S.from = ''; view('programm'); hash(''); }
    else if (g === 'no') { invite = ''; draw(); }
    else if (g === 'manage') { manage = !manage; show(); }
    else if (g === 'kick') { if (ask === b.dataset.k) await kick(ask); else { ask = b.dataset.k; show(); } }
    else if (g === 'adm') { pw = pw === null ? '' : null; pwErr = ''; show(); }
    else if (g === 'twin') { const t = twin(others()); if (t) await join(t[0]); }
    else if (g === 'named') { named = !named; title = null; show(); }
    else if (g === 'edit') { edit = !edit; draft = null; show(); }
    else if (/^c\d$/.test(g)) { G.h = +g[1]; $('nn')?.blur(); save(); tint(); show(); sync(); }
    else if (g === 'help') {
      help = !help;
      // Zuerst anmelden, sonst verwirft der Server, was OwnTracks schickt
      if (help && !G.w) { G.w = { i: b64(rnd(16)), k: b64(rnd(24)) }; last = ''; save(); }
      show(); sync();
    } else if (g === 'share') {
      if (live()) { await hide(); LOC.card(); } else { G.id = b64(rnd(16)); /* eine noch laufende Abmeldung gilt der alten Kennung */ share1(); LOC.shared = true; save(); if (LOC.on && !LOC.err) LOC.card(); else LOC.start(); }
      show(); sync();
    } else if (g === 'invite') {
      const url = `${location.origin}${location.pathname}#gruppe=${G.code}`, text = called() ? `Komm in die Gruppe «${called()}» und zeig, wo du am PraiseCamp bist:` : 'Zeig mir am PraiseCamp, wo du bist:';
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (x) { if (x.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); b.textContent = 'Link kopiert'; } catch { b.textContent = url; }
    } else if (g === 'leave') {
      if (!sure) { sure = true; show(); return; }
      sure = false; if (live()) await hide(); { const r = (await derive(G.code)).room; if (G.pid) leave(r, G.pid); quit(r); } planLast = ''; G = null; forget(); edit = manage = false; pw = null; tint(); seen.clear(); LOC.card(); save(); show(); sync();
    } else { const d = seen.get(g)?.d; if (d) { S.b = d.b; S.f = d.b ? d.f : null; draw(); frame(); namePal(g); } }
  });
  }

  // Standort ausgeschaltet heisst auch: nicht mehr zeigen
  addEventListener('plan', () => { if (G) sync(); show(); });
  let was = false;
  addEventListener('loc', () => { if (was && !LOC.on && live()) hide().then(() => { show(); sync(); }); was = LOC.on; show(); if (G) sync(); });
  // Beim Wechsel des Bereichs alles Aufgeklappte wieder schliessen
  addEventListener('view', () => { named = false; title = null; edit = manage = help = sure = false; draft = pw = null; pwErr = ask = ''; show(); });
  // Mehrere Tabs teilen sich eine Gruppe. Was in einem geändert wird, gilt auch in den anderen.
  function adopt() {
    const id = G?.id, on = live(); load();
    if (G?.id !== id || live() !== on) { last = ''; sent = 0; if (!G) seen.clear(); LOC.shared = live(); if (live() && !LOC.on && !document.hidden) LOC.start(true); else LOC.card(); }
    tint(); show();
  }
  addEventListener('storage', e => { if (e.key === KEY) adopt(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; adopt(); if (live()) { last = ''; LOC.renew(); } sync(true); });
  setInterval(() => {
    if (G?.until && !live()) hide().then(() => { LOC.card(); }); // Zeit abgelaufen
    if (G || bye.length) sync();
  }, 5000);

  // Für fotos.js
  addEventListener('night', () => { const was = ni; readNi(); if (ni === was) return; last = ''; show(); if (G) sync(); });
  addEventListener('meets', show); addEventListener('push', () => { show(); if (G) sync(); });
  window.GROUP = { heads, addHead, rain(k, to) { return this.post('', { rn: { k, to } }); }, get rains() { return [...seen].filter(([, e]) => e.d?.rn && Date.now() - shift - e.t < WET).map(([id, e]) => ({ id, n: e.d.n, own: !!G?.mine?.[id], ...e.d.rn })); },
    get on() { return !!G; }, get pid() { return G?.pid || ''; }, extras, members: () => plans().map(([pid, e]) => ({ pid, name: e.d.n, ps: e.d.ps })), get ready() { return got > 0; },
    post(id, d) { id ||= b64(rnd(16)); d.v = Date.now(); (G.mine ||= {})[id] = { d, s: 0 }; seen.set(id, { t: Date.now() - shift, s: Date.now(), d: { n: G.name, ...d } }); save(); sync(); return id; },
    async drop(id) { gone.add(id); if (G.mine) delete G.mine[id]; seen.delete(id); save(); leave((await derive(G.code)).room, id); sync(); }, get name() { return G?.name || ''; }, get title() { return called(); }, get boss() { return !!G && boss(); }, album: w => G?.[w] || null,
    setAlbum(w, l) { if (!G) return; G[w] = [l, Date.now()]; save(); sync(); },
    // Kennung für das eigene Album. Aus ihr lässt sich der Gruppencode nicht zurückrechnen
    async room() { return (await derive(G.code)).room; },
    async albumId(sub = '') { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf('album:' + G.code + (sub && ':' + sub))))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); } };

  function open() {
    const m = /^#gruppe=([\w-]{22})$/.exec(location.hash); if (!m) return;
    if (m[1] !== G?.code) invite = m[1];
    S.from = ''; view('gruppe'); hash('', true);
  }
  addEventListener('hashchange', open); open(); tint();
  if (S.view === 'gruppe' || S.view === 'einstellungen') { view(S.view); hash('', true); }
  // Beim Öffnen von selbst suchen, wenn du den Standort schon einmal erlaubt und nicht ausgeschaltet hast
  if (live()) LOC.shared = true;
  if (live() || LOC.auto === '1') LOC.start(true);
  else if (LOC.auto === null) navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted' && !LOC.on) LOC.start(true); }).catch(() => {});
  if (G || bye.length) { sync(true); show(); }
})();
