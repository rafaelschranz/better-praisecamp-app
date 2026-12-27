// "Wo bin ich?": ungefährer Standort auf dem Hallenplan. Gesendet wird er nur, wenn du ihn in einer Gruppe zeigst (group.js).
// Lage der Hallen: Drehung und Ursprung aus den amtlichen Adresskoordinaten (swisstopo), Massstab aus den Hallenmassen der Messe Basel (90 × 425 m).
const GEO = { lat: 47.5640, lon: 7.6000, e: 9.13, n: -36.73, rot: -20.5 * Math.PI / 180, x: 48.3, y: 94.7, m: 3.685 };
// Höhe der Stockwerke über dem Erdgeschoss in Metern, geschätzt aus den Raumhöhen der Messe Basel plus Decken
const LEVEL = { h1: { 0: 0, 1: 12, 2: 21.5 }, h2: { 0: 0, 1: 6, 2: 12 }, ccb: { '-1': -7, 0: 0, 1: 6, 2: 11, 3: 17 } };

function toPlan(lat, lon) {
  const e = (lon - GEO.lon) * 111320 * Math.cos(GEO.lat * Math.PI / 180) * 1.0017 - GEO.e, n = (lat - GEO.lat) * 111180 - GEO.n;
  const c = Math.cos(GEO.rot), s = Math.sin(GEO.rot);
  return [GEO.x + (e * c - n * s) / GEO.m, GEO.y - (e * s + n * c) / GEO.m];
}
// Welcher Stock passt zu einer Höhe, die relativ zum Erdgeschoss gemessen ist?
function floorAt(b, h) { return +Object.entries(LEVEL[b]).reduce((a, x) => Math.abs(x[1] - h) < Math.abs(a[1] - h) ? x : a)[0]; }

let LOC;
(() => {
  const FOOT = { h1: box(36, 9.8, 60.5, 124.9), h2: box(65.7, 43, 105.7, 83.4), ccb: CCB }, KEY = 'better-praisecamp-floor';
  const inside = ([x, y], q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  const nearest = (p, q) => {
    if (inside(p, q)) return { p, d: 0 };
    let r = { d: 1e9 };
    q.forEach((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))), n = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(p[0] - n[0], p[1] - n[1]) * GEO.m; if (d < r.d) r = { p: n, d }; });
    return r;
  };
  const M = { on: false, fix: null, b: '', f: null, base: null, hint: null, no: '', lock: false, edit: true, err: '' };
  let watch = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ b: M.b, f: M.f, t: Date.now() })); } catch {} };
  const height = () => { const a = M.fix; return a && a.alt !== null && a.altAcc !== null && a.altAcc <= 12 ? a.alt : null; };
  // Beim Antippen des Stocks wird die gemessene Höhe zum Bezugspunkt
  const setBase = () => { const h = height(); M.base = h === null || M.f === null ? null : h - LEVEL[M.b][M.f]; M.hint = null; if (!M.no.includes('"b"')) M.no = ''; };

  function update() {
    const x = M.fix; if (!x) return;
    const at = Object.keys(FOOT).map(b => ({ b, ...nearest(x.p, FOOT[b]) })).sort((a, b) => a.d - b.d), cur = at.find(a => a.b === M.b);
    // Von selbst wechselt die Halle nur, solange du nichts gewählt hast. Danach kommt nur ein Vorschlag.
    if (!M.lock && M.f === null && (!cur || cur.d > Math.max(15, x.acc * .6))) {
      const b = at[0].d <= Math.max(25, Math.min(x.acc, 80)) ? at[0].b : '';
      if (b !== M.b) { M.b = b; M.f = null; M.base = null; M.hint = null; M.edit = true; }
    }
    if (M.f !== null && M.base === null) setBase();
    // Vorschläge: zuerst die Halle, dann der Stock. Abgelehnte kommen nicht gleich wieder.
    const h = height(), here = at.find(a => a.b === M.b); let hint = null;
    if (here && here.d > Math.max(15, x.acc * .6) && at[0].b !== M.b) hint = { b: at[0].b };
    else if (M.b && M.f !== null && M.base !== null && h !== null) {
      const v = h - M.base, f = floorAt(M.b, v);
      if (f !== M.f && Math.abs(v - LEVEL[M.b][M.f]) > 4) hint = { f };
    }
    const key = hint ? JSON.stringify(hint) : '';
    if (!key) M.no = '';
    M.hint = key && key !== M.no ? hint : null;
    const pos = M.b ? nearest(x.p, FOOT[M.b]).p : x.p;
    M.pos = pos;
    showMe({ x: pos[0], y: pos[1], f: M.b && M.f !== null ? M.f : 0, r: Math.min(x.acc, 150) / GEO.m });
  }
  function area() { // Bereich nur nennen, wenn die Messung dafür genau genug ist
    if (M.f === null || M.fix.acc > 35) return '';
    const p = nearest(M.fix.p, FOOT[M.b]).p, z = ZONES.find(z => z[1] === M.b && z[2] === M.f && inside(p, SHAPE[z[0]][0]));
    return z && z[3] !== FL(M.f) ? `, wohl ${z[3]}` : '';
  }
  const isFar = () => !!M.fix && !M.b && Math.min(...Object.values(FOOT).map(q => nearest(M.fix.p, q).d)) > 400;
  function card() {
    draws(); dispatchEvent(new Event('loc'));
  }
  function draws() {
    $('loc').setAttribute('aria-pressed', M.on); $('me').hidden = !M.on; document.body.classList.toggle('lo', M.on);
    if (!M.on) { document.body.classList.remove('lm'); return; }
    const chip = (a, v, t, on) => `<button data-${a}="${v}" aria-pressed="${on}">${t}</button>`, x = M.fix, far = isFar();
    let o = '', open = false;
    if (M.err) o = `<p>${M.err}</p>`;
    else if (!x) o = '<p>Standort wird gesucht …</p>';
    else if (far) o = '<p>Du bist nicht in der Nähe der Messe Basel.</p>';
    else if (M.hint) o = `<p><b>${M.hint.b ? 'Jetzt in: ' + BLD[M.hint.b] : 'Jetzt im ' + FL(M.hint.f)}?</b></p>${chip('hint', 1, 'Ja', true)}${chip('hint', 0, 'Nein', false)}`;
    else {
      open = M.edit || M.f === null;
      o = `<p><b>${M.b ? (M.f === null ? 'Vermutlich ' : '') + BLD[M.b] + (M.f === null ? '' : ', ' + FL(M.f) + area()) : 'Ausserhalb der Hallen'}</b><small>${LOC.shared ? `± ${Math.round(x.acc)} m, Gruppe sieht dich` : `auf etwa ${Math.round(x.acc)} m genau`}</small></p>`;
      if (!open) o += chip('ed', 1, 'Ändern', false);
      else {
        o += `<div class="rw" role="group" aria-label="Halle">${Object.entries(BLD).map(([b, t]) => chip('mb', b, t, b === M.b)).join('')}</div>`;
        if (M.b) o += `<div class="rw" role="group" aria-label="Stock">${Object.keys(LEVEL[M.b]).map(Number).sort((a, b) => a - b).map(f => chip('mf', f, FL(f), f === M.f)).join('')}</div>`;
      }
    }
    document.body.classList.toggle('lm', open);
    const html = `${o}<button class="cl" data-stop="1" aria-label="Standort ausschalten">×</button>`;
    if ($('me').dataset.h !== html) { $('me').innerHTML = html; $('me').dataset.h = html; }
  }
  function go() { S.sel = null; S.cat = ''; S.q = $('q').value = ''; S.b = M.b; S.f = M.f; hash(''); draw(); frame(); }
  function stop() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; Object.assign(M, { on: false, fix: null, hint: null, err: '' }); showMe(null); card(); }
  function start() {
    Object.assign(M, { on: true, fix: null, b: '', f: null, base: null, hint: null, no: '', lock: false, edit: true, err: '' });
    document.body.classList.remove('big'); openUp();
    if (!navigator.geolocation) { M.err = 'Dein Browser gibt keinen Standort weiter.'; card(); return; }
    card();
    listen(true);
  }
  function listen(first) {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      M.err = ''; M.fresh = true; M.fix = { p: toPlan(c.latitude, c.longitude), acc: c.accuracy, alt: c.altitude ?? null, altAcc: c.altitudeAccuracy ?? null };
      update();
      if (first) {
        first = false;
        // Gemerkter Stock gilt drei Stunden und nur in derselben Halle
        try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.b === M.b && M.b && s.f !== null && Date.now() - s.t < 108e5) { M.f = s.f; M.edit = false; } } catch {}
        update(); if (M.b) go();
      }
      card();
    }, e => {
      if (e.code === 1) M.err = 'Kein Zugriff auf den Standort. Erlaube ihn in den Einstellungen deines Browsers und versuche es nochmals.' + (navigator.standalone ? ' Klappt es in der App nicht, öffne die Seite im Browser.' : '');
      else if (!M.fix) M.err = 'Dein Standort ist gerade nicht verfügbar. Die App versucht es weiter.';
      card();
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  // Für Standorte aus OwnTracks: gleiche Regeln wie oben. Der Stock bleibt der zuletzt gewählte, solange die Halle passt.
  function at(lat, lon, acc, b, f) {
    const p = toPlan(lat, lon), all = Object.keys(FOOT).map(b => ({ b, ...nearest(p, FOOT[b]) })).sort((a, b) => a.d - b.d), cur = all.find(a => a.b === b);
    if (all[0].d - acc > 400) return { far: 1 };
    if (acc > 300) return null;
    const hit = cur && cur.d <= Math.max(15, acc * .6) ? cur : all[0].d <= Math.max(25, Math.min(acc, 80)) ? all[0] : null, q = hit ? hit.p : p;
    return { b: hit?.b || '', f: hit && hit === cur ? f : null, x: q[0], y: q[1], a: Math.round(acc) };
  }
  // Für group.js: Zustand lesen, einschalten, nach einer Pause neu messen
  LOC = { shared: false, start, card, at, get on() { return M.on; }, get err() { return M.err; }, renew() { if (M.on && navigator.geolocation) { M.fresh = false; listen(false); } },
    get now() { return M.on && M.fix && M.fresh ? (isFar() ? { far: 1 } : { b: M.b, f: M.f, x: +M.pos[0].toFixed(1), y: +M.pos[1].toFixed(1), a: Math.round(M.fix.acc) }) : null; } };
  $('loc').onclick = () => M.on ? stop() : start();
  $('me').onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.stop) { stop(); return; }
    if (d.ed) M.edit = true;
    if (d.mb && d.mb !== M.b) {
      const near = Object.keys(FOOT).sort((a, b) => nearest(M.fix.p, FOOT[a]).d - nearest(M.fix.p, FOOT[b]).d)[0];
      M.lock = true; M.no = JSON.stringify({ b: near }); M.b = d.mb; M.f = null; M.base = null; M.hint = null; M.edit = true; }
    if (d.mf) { M.f = +d.mf; M.edit = false; setBase(); save(); }
    if (d.hint === '1') {
      if (M.hint.b) { M.b = M.hint.b; M.f = null; M.base = null; M.hint = null; M.edit = true; }
      else { M.f = M.hint.f; setBase(); save(); }
    } else if (d.hint === '0') M.no = JSON.stringify(M.hint);
    if (M.fix) { update(); if (!d.ed && d.hint !== '0') go(); }
    card();
  };
})();
