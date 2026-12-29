// "Wo bin ich?": ungefährer Standort auf dem Hallenplan. Gesendet wird er nur, wenn du ihn in einer Gruppe zeigst (group.js).
// Lage der Hallen: Drehung und Ursprung aus den amtlichen Adresskoordinaten (swisstopo), Massstab aus den Hallenmassen der Messe Basel (90 × 425 m).
const GEO = { lat: 47.5640, lon: 7.6000, e: 9.13, n: -36.73, rot: -20.5 * Math.PI / 180, x: 48.3, y: 94.7, m: 3.685 };
// Höhe der Stockwerke über dem Erdgeschoss in Metern: Raumhöhen aus den Factsheets der Messe Basel
// (Halle 1: 9 und 7 m, Halle 2: 4 und 4 m, CCB: 5, 4,5 und 3,5 m) plus geschätzte Decken (3, 2 und 1 m), CCB 3. OG geschätzt
const CAMP_END = Date.parse('2027-01-01T13:00:00+01:00'); // dann schaltet sich der Standort von selbst aus
const LEVEL = { h1: { 0: 0, 1: 12, 2: 22 }, h2: { 0: 0, 1: 6, 2: 12 }, ccb: { '-1': -5.7, 0: 0, 1: 5.2, 2: 9.4, 3: 14.1 } };

// Gelände bei der Messe: 256,7 m ü. M. (swisstopo), dazu das Handy in der Hand auf gut einem Meter.
// iPhones melden Meter über Meer, Android die Höhe über dem Ellipsoid. Der liegt in Basel rund 48 m tiefer.
const GROUND = 257.9, GEOID = 48;
// Handys messen in Gebäuden oft einige Meter falsch. Bis jemand den Stock bestätigt, fragt die App darum nach.
const BIAS = 0, VALID = 432e5; // Ein Abgleich gilt zwölf Stunden
function heightOf(alt) { // Höhe über dem Erdgeschoss, null wenn sie nicht zum Gelände passt
  if (!Number.isFinite(alt)) return null;
  const h = (alt > 290 ? alt - GEOID : alt) - GROUND; return h > -20 && h < 40 ? h : null;
}

function toPlan(lat, lon) {
  const e = (lon - GEO.lon) * 111320 * Math.cos(GEO.lat * Math.PI / 180) * 1.0017 - GEO.e, n = (lat - GEO.lat) * 111180 - GEO.n;
  const c = Math.cos(GEO.rot), s = Math.sin(GEO.rot);
  return [GEO.x + (e * c - n * s) / GEO.m, GEO.y - (e * s + n * c) / GEO.m];
}
// Welcher Stock passt zu dieser Höhe über dem Erdgeschoss?
function floorAt(b, h) { return +Object.entries(LEVEL[b]).reduce((a, x) => Math.abs(x[1] - h) < Math.abs(a[1] - h) ? x : a)[0]; }

let LOC;
(() => {
  const FOOT = { h1: box(36, 9.8, 60.5, 124.9), h2: box(65.7, 43, 105.7, 83.4), ccb: CCB }, KEY = 'better-praisecamp-floor', AUTO = 'better-praisecamp-loc';
  const inside = ([x, y], q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  const nearest = (p, q) => {
    if (inside(p, q)) return { p, d: 0 };
    let r = { d: 1e9 };
    q.forEach((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))), n = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(p[0] - n[0], p[1] - n[1]) * GEO.m; if (d < r.d) r = { p: n, d }; });
    return r;
  };
  const M = { on: false, quiet: false, fix: null, b: '', f: null, sure: true, off: BIAS, cal: 0, refs: {}, picked: 0, grp: false, pend: false, hs: [], wait: {}, t: 0, lock: false, edit: false, err: '' };
  let watch = null;
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  // iPhones nennen in manchen Gebäuden selbst eine Ebene (floorLevel). Ihre Zählung ist nicht die der Messe:
  // Im 1. OG von Halle 1 meldete das iPhone Ebene 2. Wer den Stock von Hand wählt, bringt der App die Zuordnung bei.
  const PLANS = 'better-praisecamp-planes', PRE = { h1: { 0: 0, 2: 1, 3: 2 } };
  let own = {}; try { own = JSON.parse(localStorage.getItem(PLANS)) || {}; } catch {}
  const group = {}, plane = (b, l) => own[b]?.[l] ?? group[b]?.[l] ?? PRE[b]?.[l] ?? null;
  const save = () => store(KEY, JSON.stringify({ b: M.b, f: M.f, o: M.off, c: M.cal, r: M.refs, t: Date.now(), hand }));
  // Von Hand gewählter Stock mit Ort und Zeit. Er gilt drei Stunden, auch nach dem Neustart der App und wenn die Messung
  // schwankt, und so lange fragt die App nicht nochmals. Nur wer sich nach einer halben Stunde deutlich bewegt hat, wird wieder gefragt.
  let hand = null;
  const held = () => { if (!hand || hand.b !== M.b || !M.fix) return false; const n = Date.now() - hand.t; return n < 108e5 && (n < 18e5 || Math.hypot(M.fix.p[0] - hand.p[0], M.fix.p[1] - hand.p[1]) * GEO.m < Math.max(60, M.fix.acc + hand.a)); };
  // Mittlere Höhe der letzten 15 Sekunden, einzelne Ausreisser zählen so nicht
  const height = () => { M.hs = M.hs.filter(x => Date.now() - x.t < 15000); const a = M.hs.map(x => x.h).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
  // Erwartete Messung in einem Stock. Bestätigte Stöcke zählen mit ihrer echten Höhe, die anderen mit dem geschätzten
  // Abstand zum nächsten bestätigten. So lernt die App mit jeder Bestätigung, wie hoch die Hallen wirklich sind.
  const level = (b, f) => {
    const q = M.refs[b] || {}, k = Object.keys(q).sort((x, y) => Math.abs(LEVEL[b][x] - LEVEL[b][f]) - Math.abs(LEVEL[b][y] - LEVEL[b][f]))[0];
    return k === undefined ? LEVEL[b][f] + M.off : q[k] + LEVEL[b][f] - LEVEL[b][k];
  };
  const guess = (b, h) => +Object.keys(LEVEL[b]).reduce((a, f) => Math.abs(level(b, f) - h) < Math.abs(level(b, a) - h) ? f : a);
  function learn(b, f, h) {
    const q = M.refs[b] ||= {}; q[f] = h; M.off = h - LEVEL[b][f]; M.cal = Date.now();
    // Passt ein früher bestätigter Stock nicht mehr dazu, hat sich die Messung verschoben: vergessen
    for (const k of Object.keys(q)) if (+k !== f) { const real = (q[k] - h) / (LEVEL[b][k] - LEVEL[b][f]); if (real < .5 || real > 2) delete q[k]; }
  }
  // Ein Wechsel gilt erst, wenn er einige Sekunden bestehen bleibt
  function settled(k, v, ms) {
    const w = M.wait[k]; if (w?.v === v) return Date.now() - w.t >= ms;
    clearTimeout(w?.id); M.wait[k] = { v, t: Date.now(), id: setTimeout(() => { if (M.on && M.fix) { update(); card(); } }, ms + 100) }; return false;
  }
  // Sicher ist der Stock nur nach einem Abgleich, von dir oder von jemandem aus der Gruppe
  const known = () => !!(M.cal || M.grp) && M.fix.altAcc <= 10;
  const calm = k => { clearTimeout(M.wait[k]?.id); delete M.wait[k]; };

  function update() {
    const x = M.fix; if (!x) return;
    const at = Object.keys(FOOT).map(b => ({ b, ...nearest(x.p, FOOT[b]) })).sort((a, b) => a.d - b.d), cur = at.find(a => a.b === M.b), was = [M.b, M.f];
    // Halle: nach der Lage. Eine von Hand gewählte gilt, bis du deutlich woanders bist.
    const firm = held(); if (!cur || cur.d > (M.lock || firm ? Math.max(40, x.acc) : Math.max(15, x.acc * .6))) {
      const b = at[0].d <= Math.max(10, Math.min(x.acc, 80) * .8) ? at[0].b : '';
      if (b === M.b) calm('b');
      else if (!M.t || settled('b', b, firm ? 15000 : 4000)) { calm('b'); calm('f'); Object.assign(M, { b, f: null, lock: false, pend: false, t: Date.now(), hs: M.hs.slice(-3) }); }
    } else calm('b');
    M.t ||= Date.now();
    // Stock: nach der Höhe
    const h = height(), keep = held(); if (keep && M.f === null) M.f = hand.f;
    if (!M.b) calm('f');
    else if (M.pend) { // gerade von Hand gewählt: gilt sofort, Ebene und Höhe richten sich danach
      const late = Date.now() - M.picked > 60000;
      if (!late && Number.isInteger(x.floor)) { (own[M.b] ||= {})[x.floor] = M.f; store(PLANS, JSON.stringify(own)); }
      if (!late && h !== null) learn(M.b, M.f, M.hs.at(-1).h);
      // Kommt die Höhe erst viel später, bist du vielleicht schon woanders: dann nicht mehr abgleichen
      if (h !== null || Number.isInteger(x.floor) || late) { M.pend = false; save(); }
    }
    else if (Number.isInteger(x.floor) && plane(M.b, x.floor) in LEVEL[M.b]) {
      const f = plane(M.b, x.floor), sure = own[M.b]?.[x.floor] !== undefined || group[M.b]?.[x.floor] !== undefined;
      if (M.f === null || (f !== M.f && settled('f', f, keep ? 20000 : 4000))) { calm('f'); M.f = f; M.sure = sure; } else if (f === M.f) { calm('f'); M.sure ||= sure; }
    }
    else if (h !== null && (!keep || x.altAcc <= 10)) {
      const f = guess(M.b, h);
      if (M.f === null) { M.f = f; M.sure = known(); }
      else if (f !== M.f && Math.abs(h - level(M.b, M.f)) > Math.abs(level(M.b, f) - level(M.b, M.f)) / 2 + 1.2) { if (settled('f', f, keep ? 20000 : 6000)) { calm('f'); M.f = f; M.sure = known(); } }
      else { calm('f'); if (f === M.f && known()) M.sure = true; }
    }
    if (keep && M.f === hand.f) M.sure = true;
    // Seit 20 Minuten weder Höhe noch Ebene: Der Stock kann längst ein anderer sein
    if (M.b && M.sure && !keep && h === null && !Number.isInteger(x.floor) && Date.now() - M.picked > 12e5) M.sure = false;
    const pos = M.b ? nearest(x.p, FOOT[M.b]).p : x.p;
    M.pos = pos;
    showMe({ x: pos[0], y: pos[1], b: M.b, f: M.b && M.f !== null ? M.f : 0, r: Math.min(x.acc, 150) / GEO.m });
    if (was[0] === M.b && was[1] === M.f) return;
    if (M.f !== null) save();
    // Zeigt die Karte gerade deinen bisherigen Stock, geht sie mit
    if (was[0] && S.b === was[0] && S.f === was[1] && !S.sel && !S.q && !S.cat) go();
  }
  function area() { // Bereich nur nennen, wenn die Messung dafür genau genug ist
    if (M.f === null || !M.sure || M.fix.acc > 35) return '';
    const p = nearest(M.fix.p, FOOT[M.b]).p, z = ZONES.find(z => z[1] === M.b && z[2] === M.f && SHAPE[z[0]] && inside(p, SHAPE[z[0]][0]));
    return z && z[3] !== FL(M.f) ? `, wohl ${z[3]}` : '';
  }
  const isFar = () => !!M.fix && !M.b && Math.min(...Object.values(FOOT).map(q => nearest(M.fix.p, q).d)) > 400;
  function card() {
    draws(); dispatchEvent(new Event('loc'));
  }
  const metre = h => `${h.toFixed(1).replace('-', '−').replace('.', ',')} m`;
  function draws() {
    $('loc').setAttribute('aria-pressed', M.on); $('me').hidden = !M.on; document.body.classList.toggle('lo', M.on);
    if (!M.on) { document.body.classList.remove('lm'); return; }
    const chip = (a, v, t, on) => `<button data-${a}="${v}" aria-pressed="${on}">${t}</button>`, x = M.fix, far = isFar();
    let o = '', open = false;
    if (M.err) o = `<p>${M.err}</p><div class="rw">${chip('again', 1, 'Nochmals versuchen', false)}</div>`;
    else if (!x) o = '<p>Standort wird gesucht …</p>';
    else if (far) o = '<p>Du bist nicht in der Nähe der Messe Basel.</p>';
    else {
      // Ohne Höhenmessung lässt sich der Stock nicht erkennen, dann stehen die Stöcke zur Wahl
      const none = !!M.b && M.f === null, late = Date.now() - M.t > 8000;
      open = M.edit || (none && late && !M.quiet);
      o = `<p><b>${M.b ? BLD[M.b] + (none ? late ? ', Stock unbekannt' : ', Stock wird gesucht …' : `, ${M.sure ? '' : 'wohl '}${FL(M.f)}${area()}`) : 'Ausserhalb der Hallen'}</b><small>± ${Math.round(x.acc)} m, ${LOC.shared ? LOC.hid ? 'für die Gruppe unsichtbar' : 'Gruppe sieht dich' : 'automatisch erkannt'}${open && M.b ? height() !== null ? `, Höhe ${metre(height())} (± ${Math.round(x.altAcc)})` : ', Höhe fehlt' : ''}${open && Number.isInteger(x.floor) ? `, Ebene ${x.floor}` : ''}</small></p>`;
      const floors = () => `<div class="rw" role="group" aria-label="Stock">${Object.keys(LEVEL[M.b]).map(Number).sort((a, b) => a - b).map(f => chip('mf', f, FL(f), f === M.f && (open || M.sure))).join('')}</div>`;
      if (!open) {
        // Unsicher: gleich zum Antippen anbieten, das gleicht die Messung für die nächsten Stunden ab. Der Text öffnet die ganze Auswahl
        if (M.b && !M.sure && M.f !== null && !held()) o = `<button class="lt" data-ed="1"><b>${BLD[M.b]}, wohl ${FL(M.f)}</b><small>Welcher Stock stimmt?</small></button><div class="rq" role="group" aria-label="Stock">${Object.keys(LEVEL[M.b]).map(Number).sort((a, b) => a - b).map(f => `<button data-mf="${f}" aria-label="${FL(f)}">${f < 0 ? 'UG' : f || 'EG'}</button>`).join('')}</div>`;
        else o += chip('ed', 1, 'Ändern', false);
      }
      else {
        o += `<div class="rw" role="group" aria-label="Halle">${Object.entries(BLD).filter(([b]) => b !== 'um').map(([b, t]) => chip('mb', b, t, b === M.b)).join('')}</div>`;
        if (M.b) o += floors();
        const seen = M.b ? Object.keys(M.refs[M.b] || {}).map(Number).sort((a, b) => a - b).map(f => `${FL(f)} ${metre(M.refs[M.b][f])}`) : [];
        if (seen.length) o += `<p class="ask">Gemessen: ${seen.join(', ')}</p>`;
      }
      if (none && !late) settled('late', M.b + M.t, 8200);
    }
    document.body.classList.toggle('lm', open);
    const html = o + (M.err || open ? `<button class="cl" ${open ? 'data-ok' : 'data-stop'}="1" aria-label="${open ? 'Fertig' : 'Standort ausschalten'}">×</button>` : ''); // ganz ausschalten: in den Einstellungen
    if ($('me').dataset.h !== html) { $('me').innerHTML = html; $('me').dataset.h = html; }
  }
  function go() { S.sel = null; S.cat = ''; S.q = $('q').value = ''; S.b = M.b; S.f = M.f; hash(''); draw(); frame(); }
  const reset = on => { Object.keys(M.wait).forEach(calm); Object.assign(M, { on, fix: null, b: '', f: null, sure: true, off: BIAS, cal: 0, refs: {}, picked: 0, grp: false, pend: false, hs: [], t: 0, lock: false, edit: false, err: '' }); };
  // Sparmodus: Wer eine Minute am gleichen Ort bleibt, wird nur noch ab und zu gemessen (20 Sekunden messen, dann Pause).
  // Bewegst du dich oder wechselst du den Stock, misst die App wieder durchgehend. Im Hintergrund misst sie nie.
  const STILL = 60000, LOOK = 20000; let nap = 0, woke = 0, spot = null;
  const rest = until => { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; nap = until; };
  const wake = () => { if (!M.on || !nap) return; nap = 0; woke = Date.now(); listen(!M.fix); };
  function pace() {
    if (!M.on || M.err || (!S.saver && !nap)) return;
    const t = Date.now(), away = S.view === 'programm';
    if (nap) { if (t >= nap) wake(); return; }
    if (!M.fix) return;
    const p = M.fix.p; if (!spot || spot.b !== M.b || spot.f !== M.f || Math.hypot(p[0] - spot.p[0], p[1] - spot.p[1]) * GEO.m > Math.max(15, M.fix.acc * .6)) spot = { p, b: M.b, f: M.f, t };
    const open = k => M.wait[k] && t - M.wait[k].t < 25000; // ein Wechsel, der noch bestätigt wird
    if (M.edit || open('f') || open('b') || t - M.picked < STILL || t - woke < LOOK) return;
    if (away && !LOC.shared) rest(Infinity); // im Programm braucht es den Standort nur für die Gruppe
    else if (t - spot.t > STILL) rest(t + (away ? 120000 : 60000));
  }
  setInterval(() => {
    if (M.on && !M.after && Date.now() >= CAMP_END) return stop();
    pace();
    // Manche Handys hören ohne Meldung auf zu messen, vor allem nach einer Pause: dann neu anfangen
    if (M.on && watch !== null && !nap && !M.no && !document.hidden && Date.now() - M.cb > 60000) listen(!M.fix);
  }, 5000);
  addEventListener('view', () => { if (nap && S.view !== 'programm') wake(); });
  document.addEventListener('visibilitychange', () => { if (!M.on) return; if (!document.hidden) { if (M.no && reload(60000)) return; if (M.err) listen(!M.fix); else wake(); } else if (!M.err) rest(Infinity); });
  // Hat das iPhone den Standort einmal verweigert, merkt sich WebKit das, bis die Seite neu lädt. Vorher kommt auf jede Anfrage
  // sofort wieder «verweigert», auch wenn der Zugriff inzwischen erlaubt ist (Geolocation.cpp, isDenied).
  // gap: von selbst höchstens einmal in dieser Zeit und nur, wenn gerade nichts offen ist
  const RELOAD = 'better-praisecamp-reload';
  function reload(gap) {
    if (window.uploading || (gap && (document.hidden || document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,select')))) return false;
    try { if (gap && Date.now() - (+sessionStorage.getItem(RELOAD) || 0) < gap) return false; sessionStorage.setItem(RELOAD, Date.now()); } catch { if (gap) return false; }
    location.reload(); return true;
  }
  const again = () => { if (M.no && reload(0)) return; M.err = ''; card(); listen(!M.fix); };
  function stop() { nap = 0; spot = null; if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; reset(false); store(AUTO, '0'); showMe(null); card(); }
  function start(quiet) { // quiet: von selbst beim Öffnen, dann bleibt die Ansicht, wie sie ist
    reset(true); M.after = Date.now() >= CAMP_END; nap = 0; spot = null; woke = Date.now(); M.quiet = quiet === true;
    if (!M.quiet) { document.body.classList.remove('big'); openUp(); }
    if (!navigator.geolocation) { M.err = 'Dein Browser gibt keinen Standort weiter.'; card(); return; }
    card();
    listen(true);
  }
  function listen(first) {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    M.cb = Date.now(); M.no = false;
    watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      M.cb = Date.now(); M.err = ''; M.fresh = true; M.fix = { p: toPlan(c.latitude, c.longitude), acc: c.accuracy, alt: c.altitude ?? null, altAcc: c.altitudeAccuracy > 0 ? c.altitudeAccuracy : 99, floor: c.floorLevel };
      const h = heightOf(c.altitude); if (h !== null && M.fix.altAcc <= 20) M.hs.push({ h, t: Date.now() });
      if (first) {
        first = false;
        store(AUTO, M.after ? '2' : '1');
        // Gemerkt für einige Stunden: Abgleich der Höhe und, falls die Höhe fehlt, der Stock
        let old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
        if (old && Math.abs(old.o) <= 40 && old.c && Date.now() - old.c < VALID) { M.off = old.o; M.cal = old.c; M.refs = old.r || {}; }
        if (old?.hand && old.hand.f in (LEVEL[old.hand.b] || {}) && Array.isArray(old.hand.p)) hand = old.hand;
        if (!old || Date.now() - old.t > 108e5) old = null;
        update();
        if (old && old.b === M.b && M.b && M.f === null && old.f in LEVEL[M.b]) { M.f = old.f; M.sure = false; update(); }
        if (M.b && !M.quiet) go();
      } else update();
      card();
    }, e => {
      M.no = e.code === 1;
      // Noch nie benutzt: still aus. Sonst bleibt er an und versucht es beim nächsten Öffnen wieder, aus geht er nur von Hand
      if (e.code === 1 && M.quiet && !LOC.shared && LOC.auto !== '1') { stop(); return; }
      if (M.no && LOC.auto === '1' && reload(6e5)) return; // vorher ging es: einmal frisch versuchen, bevor der Hinweis kommt
      if (e.code === 1) M.err = '<b>Kein Zugriff auf den Standort</b> ' + (/iPhone|iPad/.test(navigator.userAgent) ? 'Prüfe in den iPhone-Einstellungen: Datenschutz & Sicherheit, Ortungsdienste, Safari-Websites auf «Beim Verwenden der App», und Apps, Safari, Standort nicht auf «Ablehnen».' + (navigator.standalone ? ' Stimmt beides, öffne den Einladungslink in Safari.' : '') : 'Erlaube ihn in den Einstellungen deines Browsers.');
      else if (!M.fix) M.err = 'Dein Standort ist gerade nicht verfügbar. Die App versucht es weiter.';
      card();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  // Für Standorte aus OwnTracks: gleiche Regeln wie oben. Der Stock bleibt der zuletzt gewählte, solange die Halle passt.
  function at(lat, lon, acc, b, f, alt, vac, off) {
    const p = toPlan(lat, lon), all = Object.keys(FOOT).map(b => ({ b, ...nearest(p, FOOT[b]) })).sort((a, b) => a.d - b.d), cur = all.find(a => a.b === b);
    if (all[0].d - acc > 400) return { far: 1 };
    if (acc > 300) return null;
    const hit = cur && cur.d <= Math.max(15, acc * .6) ? cur : all[0].d <= Math.max(25, Math.min(acc, 80)) ? all[0] : null, q = hit ? hit.p : p, h = vac > 0 && vac <= 12 ? heightOf(alt) : null;
    let n = hit && hit === cur ? f : null, g = 1;
    if (hit && h !== null) { // mit gemessener Höhe
      const v = h - (off ?? BIAS), m = floorAt(hit.b, v); g = 0;
      if (n === null || (m !== n && Math.abs(v - LEVEL[hit.b][n]) > Math.abs(LEVEL[hit.b][m] - LEVEL[hit.b][n]) / 2 + 1.2)) n = m;
    }
    return { g, b: hit?.b || '', f: n, x: q[0], y: q[1], a: Math.round(acc) };
  }
  // Für group.js: Zustand lesen, einschalten, nach einer Pause neu messen
  LOC = { shared: false, hid: false, start, stop, again, card, edit() { wake(); M.edit = true; M.quiet = false; card(); }, get b() { return M.b; }, get far() { return isFar(); }, at, plane(b, l, f) { (group[b] ||= {})[l] = f; }, learn(o) { if (M.on && !M.cal && Number.isFinite(o)) { M.off = o; M.grp = true; } }, get on() { return M.on; }, get auto() { let v = null; try { v = localStorage.getItem(AUTO); } catch {} return Date.now() >= CAMP_END ? v === '2' ? '1' : '0' : v; }, get err() { return M.err; }, renew() { if (M.on && navigator.geolocation && !M.no) { M.fresh = false; nap = 0; woke = Date.now(); listen(!M.fix); } },
    get now() { return M.on && M.fix && M.fresh ? (isFar() ? { far: 1 } : { b: M.b, f: M.f, x: +M.pos[0].toFixed(1), y: +M.pos[1].toFixed(1), a: Math.round(M.fix.acc), ...(own[M.b]?.[M.fix.floor] === M.f && M.f !== null && { l: M.fix.floor }), ...(M.cal && { o: +M.off.toFixed(1), k: 1 }) }) : null; } };
  $('loc').onclick = () => M.on ? stop() : start();
  $('me').onclick = e => {
    if (e.target.closest('[data-again]')) { again(); return; }
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.stop) { stop(); return; }
    if (d.ok) { M.edit = false; M.quiet = true; card(); return; }
    if (!d.again) wake(); // zum Abgleichen braucht es eine frische Höhe
    if (d.ed) { M.edit = true; M.quiet = false; }
    if (d.mb && d.mb !== M.b) { calm('b'); calm('f'); Object.assign(M, { b: d.mb, f: null, lock: true, pend: false, t: Date.now(), edit: true }); }
    // Der angetippte Stock gleicht die Höhenmessung ab, danach geht es automatisch weiter
    if (d.mf) { calm('f'); Object.assign(M, { f: +d.mf, sure: true, pend: true, picked: Date.now(), edit: false }); if (M.fix) hand = { b: M.b, f: M.f, p: M.fix.p, a: M.fix.acc, t: Date.now() }; save(); }
    if (M.fix) { update(); if (!d.ed) go(); }
    card();
  };
})();
