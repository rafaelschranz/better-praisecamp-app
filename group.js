// "Freunde": in einer Gruppe live sehen, wer wo ist.
// Der Gruppencode steckt im Einladungslink hinter dem # und geht nie an den Server. Aus ihm entstehen
// die Raumnummer und der Schlüssel, mit dem Name und Ort schon auf dem Gerät verschlüsselt werden.
(() => {
  const KEY = 'better-praisecamp-group', ALWAYS = 9e15, API = 'api/group';
  const COLORS = ['#ff5c8a', '#c58bff', '#ff9a3d', '#ffe04d', '#4fe3c1', '#ff8fd0', '#a6e34f', '#7fd4ff'];
  // G: Gruppe auf diesem Gerät. bye: Abmeldungen, die der Server noch nicht bestätigt hat.
  let G = null, bye = [], invite = '', keys = null, seen = new Map(), shift = 0, state = '', busy = false, sure = false;
  let got = 0, sent = 0, last = '';
  try { const s = JSON.parse(localStorage.getItem(KEY)); G = s?.g || null; bye = s?.bye || []; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ g: G, bye })); } catch {} };

  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n)), utf = s => new TextEncoder().encode(s);
  async function derive(code) {
    const h = t => crypto.subtle.digest('SHA-256', utf(t + code));
    return { code, room: [...new Uint8Array(await h('raum:'))].map(x => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', await h('schluessel:'), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }
  async function seal(k, id, data) {
    const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf(id) }, k.key, utf(JSON.stringify(data))));
    return b64(new Uint8Array([...iv, ...c]));
  }
  async function unseal(k, id, c) {
    try {
      const u = raw(c), d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: utf(id) }, k.key, u.slice(12))));
      const n = String(d.n || '').trim().slice(0, 20); if (!n) return null;
      if (d.far) return { n, far: 1 };
      if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || (d.b && !(d.b in BLD))) return null;
      return { n, b: d.b || '', f: d.b && d.f in LEVEL[d.b] ? +d.f : null, x: Math.max(-20, Math.min(130, d.x)), y: Math.max(-20, Math.min(160, d.y)), a: Math.round(+d.a) || 0 };
    } catch { return null; }
  }

  // Als App installiert? Sie hat einen eigenen Speicher, und Links öffnen sich im Browser statt in ihr.
  const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const codeOf = s => /#gruppe=([\w-]{22})(?![\w-])/.exec(s)?.[1] || '';
  const live = () => !!G && G.until > Date.now();
  const color = id => COLORS[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
  const place = d => d.far ? 'nicht auf dem Gelände' : !d.b ? 'draussen bei den Hallen' : `${BLD[d.b]}, ${d.f === null ? 'Stock unbekannt' : FL(d.f)}`;
  const age = t => { const n = Math.max(0, Math.floor((Date.now() - shift - t) / 6e4)); return n < 1 ? 'gerade eben' : n < 60 ? `vor ${n} Min.` : n < 1440 ? `vor ${Math.floor(n / 60)} Std.` : n < 2880 ? 'vor 1 Tag' : `vor ${Math.floor(n / 1440)} Tagen`; };
  // Wer drei Minuten lang in keiner Antwort mehr vorkommt, ist weg
  const others = () => [...seen].filter(([id, e]) => e.d && id !== G?.id && got - e.s < 180000).sort((a, b) => a[1].d.n.localeCompare(b[1].d.n));

  async function call(room, body) {
    const r = await fetch(body ? API : `${API}?r=${room}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ r: room, ...body }) } : { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status); return r.json();
  }
  async function take(k, a) {
    const items = await Promise.all(a.m.map(async ([id, t, c]) => [id, { t, d: c ? await unseal(k, id, c) : null }]));
    if (G?.code !== k.code) return; // inzwischen gewechselt oder verlassen
    shift = Date.now() - a.now;
    got = Date.now();
    for (const [id, e] of items) e.s = got;
    for (const [id, e] of items) if (!seen.has(id) || seen.get(id).t <= e.t) seen.set(id, e);
    state = '';
  }
  // Alle paar Sekunden: abmelden, eigenen Standort senden oder die anderen abfragen
  async function sync(now) {
    if (busy || document.hidden) return;
    busy = true;
    try {
      for (const x of [...bye]) {
        const a = await call(x.room, { i: x.id, c: '' }), mine = a.m.find(e => e[0] === x.id);
        if (mine && !mine[2] && x.sent) { bye = bye.filter(y => y !== x); } else x.sent = 1;
        save();
      }
      if (G) {
        if (keys?.code !== G.code) keys = await derive(G.code);
        const k = keys, me = G, p = live() ? LOC.now : null, t = Date.now();
        if (p) {
          const o = last && JSON.parse(last), jump = !o || o.b !== p.b || o.f !== p.f || o.far !== p.far, move = !jump && !p.far && Math.hypot(o.x - p.x, o.y - p.y) * GEO.m > 10;
          if (jump || (move && t - sent > 20000) || t - sent > 90000) {
            const a = await call(k.room, { i: me.id, k: me.until === ALWAYS ? 1 : 0, c: await seal(k, me.id, { n: me.name, ...p }) });
            // Während des Sendens ausgeschaltet: gleich wieder abmelden
            if (G !== me || !live()) leave(k.room, me.id); else { sent = t; last = JSON.stringify(p); }
            await take(k, a);
          }
        }
        if (now || Date.now() - got > 15000) await take(k, await call(k.room));
      }
    } catch (e) { state = e.message === '409' ? 'Die Gruppe ist voll.' : 'Keine Verbindung. Die App versucht es weiter.'; }
    busy = false; show();
  }
  function leave(room, id) { if (!bye.some(x => x.id === id && x.room === room)) bye.push({ room, id }); save(); }
  async function hide() { // nicht mehr zeigen
    const g = G; g.until = 0; last = ''; sent = 0; LOC.shared = false; save(); seen.delete(g.id);
    leave((await derive(g.code)).room, g.id);
  }

  let old = '';
  function show() {
    const o = others(), old30 = e => Date.now() - shift - e.t > 18e5, key = JSON.stringify(o.map(([id, e]) => [id, e.d, old30(e) && age(e.t)]));
    if (key !== old) { old = key; showPals(o.filter(([, e]) => !e.d.far).map(([id, e]) => [id, e.d, old30(e) ? ' · ' + age(e.t) : '']).map(([id, d, since]) => ({ name: d.n + since, color: color(id), at: d.b ? (d.f === null ? BLD[d.b] : FL(d.f)) : 'draussen', b: d.b, f: d.f ?? 0, x: d.x, y: d.y }))); }
    if (S.pals && !S.sel && !S.q && !S.cat && document.activeElement?.id !== 'gn' && document.activeElement?.id !== 'gl') { const h = people(); if ($('pan').dataset.h !== h) { const y = $('pan').scrollTop, f = document.activeElement?.dataset?.g; $('pan').innerHTML = h; $('pan').dataset.h = h; $('pan').scrollTop = y; if (f) document.querySelector(`#pan [data-g="${f}"]`)?.focus({ preventScroll: true }); } }
  }
  const NOTE = '<p class="note">Nur wer den Link hat, sieht euch. Name und Ort werden auf dem Gerät verschlüsselt. Gesendet wird, solange die App offen ist. Danach bleibt dein letzter Standort mit Zeitangabe sichtbar, bis du das Zeigen ausschaltest oder die Gruppe verlässt, höchstens 7 Tage.</p>';
  const HOME = APP ? '' : '<p class="note">Als App aufs Handy: im Browser auf Teilen tippen und «Zum Home-Bildschirm» wählen. Die App hat einen eigenen Speicher, darum dort der Gruppe nochmals beitreten und den Einladungslink einfügen.</p>';
  people = () => {
    $('pan').dataset.h = '';
    const form = (t, x, b) => `<h2 class="ti">${t}</h2><p class="tx">${x}</p><form class="fm" id="gf"><label>Dein Name<input id="gn" maxlength="20" autocomplete="given-name" required value="${esc(G?.name || '')}"></label><button class="bt">${b}</button>${invite ? '<button type="button" class="bt q" data-g="no">Nicht beitreten</button>' : ''}</form>${invite ? '' : '<h2>Schon eingeladen?</h2><form class="fm" id="lf"><label>Einladungslink einfügen<input id="gl" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><p class="tx" id="ge" role="alert" hidden>In diesem Text steckt kein gültiger Einladungslink.</p><button class="bt q">Weiter</button></form>'}${NOTE}${HOME}`;
    if (invite) return form('Einladung in eine Gruppe', G ? 'Wenn du beitrittst, verlässt du deine bisherige Gruppe.' : 'Tritt bei und seht auf der Karte, wer wo ist.', 'Beitreten');
    if (!G) return form('Sehen, wer wo ist', 'Erstelle eine Gruppe und schick den Link deinen Freunden.', 'Gruppe erstellen');
    const on = live(), o = others(), until = !on ? '' : G.until === ALWAYS ? ', bis du es ausschaltest' : ', bis ' + new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit' }).format(G.until) + ' Uhr';
    const info = !on ? 'Zurzeit sieht dich niemand' : LOC.err ? 'Kein Zugriff auf den Standort' : !LOC.now ? 'Standort wird gesucht …' : `Sichtbar als ${G.name}${until}`;
    const sw = `<button class="sw" role="switch" aria-checked="${on}" data-g="share"><span><b>Meinen Standort zeigen</b><small>${esc(info)}</small></span><u></u></button>`;
    const them = o.length ? `<h2>Deine Gruppe</h2><div class="gr">${o.map(([id, e]) => `<button class="p pp" data-g="${id}" style="--c:${color(id)}"${e.d.far ? ' disabled' : ''}><i>${esc([...e.d.n][0].toUpperCase())}</i><span><b>${esc(e.d.n)}</b><small>${esc(place(e.d))}</small></span><span class="st">${age(e.t)}</span></button>`).join('')}</div>` : '<p class="tx">Noch zeigt niemand sonst den Standort.</p>';
    // Solange du nicht zeigst, steht der Schalter zuoberst, danach die Leute
    return `${state ? `<p class="tx" role="status">${state}</p>` : ''}${on && o.length ? them + '<br>' + sw : sw + them}
<div class="bts"><button class="bt" data-g="invite">Freunde einladen</button><button class="bt q" data-g="leave">${sure ? 'Wirklich verlassen?' : 'Gruppe verlassen'}</button></div>${NOTE}${HOME}`;
  };

  $('pan').addEventListener('submit', async e => {
    if (e.target.id === 'lf') {
      e.preventDefault(); const c = codeOf($('gl').value);
      if (c) { invite = c; $('gl').blur(); draw(); } else $('ge').hidden = false;
      return;
    }
    if (e.target.id !== 'gf') return; e.preventDefault();
    const name = $('gn').value.trim().slice(0, 20); if (!name) return;
    $('gn').blur(); const code = invite || b64(rnd(16));
    if (G && live()) await hide();
    G = { code, name, id: b64(rnd(16)), until: 0 }; invite = ''; seen.clear(); got = sent = 0; last = ''; sure = false; save(); draw(); sync(true);
  });
  $('pan').addEventListener('click', async e => {
    const b = e.target.closest('[data-g]'), g = b?.dataset.g; if (!g) return;
    if (g !== 'leave') sure = false;
    if (g === 'no') { invite = ''; draw(); }
    else if (g === 'share') {
      if (live()) { await hide(); LOC.card(); } else { G.id = b64(rnd(16)); /* eine noch laufende Abmeldung gilt der alten Kennung */ G.until = ALWAYS; LOC.shared = true; save(); if (LOC.on && !LOC.err) LOC.card(); else LOC.start(); }
      show(); sync();
    } else if (g === 'invite') {
      const url = `${location.origin}${location.pathname}#gruppe=${G.code}`, text = 'Zeig mir am PraiseCamp, wo du bist:';
      if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (x) { if (x.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url); b.textContent = 'Link kopiert'; } catch { b.textContent = url; }
    } else if (g === 'leave') {
      if (!sure) { sure = true; show(); return; }
      sure = false; if (live()) await hide(); G = null; seen.clear(); LOC.card(); save(); show(); sync();
    } else { const d = seen.get(g)?.d; if (d) { S.b = d.b; S.f = d.b ? d.f : null; draw(); frame(); } }
  });

  // Standort ausgeschaltet heisst auch: nicht mehr zeigen
  let was = false;
  addEventListener('loc', () => { if (was && !LOC.on && live()) hide().then(() => { show(); sync(); }); was = LOC.on; if (G) { show(); sync(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (live()) { last = ''; LOC.renew(); } sync(true); });
  setInterval(() => {
    if (G?.until && !live()) hide().then(() => { LOC.card(); }); // Zeit abgelaufen
    if (G || bye.length) sync();
  }, 5000);

  function open() {
    const m = /^#gruppe=([\w-]{22})$/.exec(location.hash); if (!m) return;
    hash('freunde'); if (m[1] !== G?.code) invite = m[1];
    openView('freunde');
  }
  addEventListener('hashchange', open); open();
  if (live()) { LOC.shared = true; LOC.start(); }
  if (G || bye.length) { sync(true); show(); }
})();
