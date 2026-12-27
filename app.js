const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CAT = { prog: ['Programm', '#f2a07b'], food: ['Essen & Kaffee', '#f3c969'], akt: ['Aktivitäten', '#7ccdb8'], gebet: ['Gebet & Gespräch', '#d79ac9'], schlaf: ['Schlafen & Duschen', '#8aa9e6'], hilfe: ['Hilfe', '#ee6c62'], staff: ['Staff', '#a9b697'] };
const ICON = {
  prog: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  food: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.7 2.7 0 0 1 0 5.4H16M7.5 3v2.5M12 3v2.5"/>',
  akt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  gebet: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  schlaf: '<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4 8.300 8.300 0 1 0 20 14.500z"/>',
  hilfe: '<path d="M9.500 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  staff: '<circle cx="12" cy="8" r="3.700"/><path d="M4.500 20.500c.6-4 3.700-6 7.500-6s6.900 2 7.500 6"/>'
};
const ico = c => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[c]}</svg>`;
const BLD = { h1: 'Halle 1', h2: 'Halle 2', ccb: 'CCB' };
const FL = f => f < 0 ? 'UG' : f ? f + '. OG' : 'EG';
const DAY = { 27: 'Sonntag, 27.12.', 28: 'Montag, 28.12.', 29: 'Dienstag, 29.12.', 30: 'Mittwoch, 30.12.', 31: 'Donnerstag, 31.12.', 32: 'Freitag, 1.1.' };
const Z = Object.fromEntries(ZONES.map(([id, b, f, name, plans]) => [id, { id, b, f, name, plans }]));
const P = PLACES.map(([name, z, cat, hours, text]) => ({ name, z, cat, hours, text, slug: name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }));
const where = z => `${BLD[z.b]}, ${FL(z.f)}, ${z.name}`.replace(', EG, Erdgeschoss', ', Erdgeschoss');
const S = { b: '', f: null, cat: '', q: '', sel: null, pals: false };
for (const [d, a, b] of P.find(p => p.slug === 'mahlzeiten').hours) EVENTS.push([d, a, b, a < '10' ? 'Frühstück' : a < '15' ? 'Mittagessen' : 'Abendessen', 'essen', '']);
EVENTS.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
const min = t => +t.slice(0, 2) * 60 + +t.slice(3);

// Zeit immer in der Schweiz, auch wenn das Gerät anders eingestellt ist
function now() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const day = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(2026, 11, 27)) / 864e5) + 27;
  return { day, m: +p.hour * 60 + +p.minute, txt: `${p.hour}:${p.minute}` };
}
function status(p) {
  if (!p.hours.length) return null;
  const n = now(), t = p.hours.filter(h => h[0] === n.day);
  const o = t.find(h => n.m >= min(h[1]) && n.m < min(h[2]));
  if (o) return { open: 1, txt: o[2] === '24:00' && o[1] === '00:00' ? 'immer offen' : 'offen bis ' + o[2] };
  const x = t.find(h => min(h[1]) > n.m);
  if (x) return { txt: 'ab ' + x[1] };
  const y = p.hours.find(h => h[0] > n.day);
  return { txt: y ? `${y[0] === n.day + 1 ? 'morgen' : DAY[y[0]].split(', ')[1]} ${y[1]}` : 'geschlossen' };
}
const evEnd = e => e[2] ? min(e[2]) : min(e[1]) + 60;
const evLive = (e, n) => e[0] === n.day && n.m >= min(e[1]) && n.m < evEnd(e);
const evNext = (e, n) => e[0] > n.day || (e[0] === n.day && n.m < evEnd(e));

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function hits() {
  const q = norm(S.q.trim());
  return P.filter(p => {
    const z = Z[p.z];
    return (!S.cat || p.cat === S.cat) && (q || !S.b || z.b === S.b) && (q || S.f === null || z.f === S.f) && (!q || norm(p.name + ' ' + p.text + ' ' + where(z)).includes(q));
  });
}
const row = p => {
  const s = status(p);
  return `<button class="p" data-p="${p.slug}" style="--c:${CAT[p.cat][1]}"><i>${ico(p.cat)}</i><span><b>${esc(p.name)}</b>${S.q || S.cat ? `<small>${esc(where(Z[p.z]))}</small>` : `<small>${esc(Z[p.z].name)}</small>`}</span>${s ? `<span class="st${s.open ? ' o' : ''}">${s.txt}</span>` : ''}</button>`;
};
const evRow = (e, n, z) => `<div class="e${evLive(e, n) ? ' n' : ''}"><time>${e[1]}${e[2] ? '–' + e[2] : ''}</time><span>${esc(e[3])}${evLive(e, n) && e[2] ? ' (läuft)' : ''}<small>${esc([z ? where(Z[e[4]]) : '', e[5]].filter(Boolean).join(' · '))}</small></span></div>`;

// Der passendste Ort zu einem Programmpunkt
const placeOf = e => { const a = P.filter(p => p.z === e[4]); return a.find(p => (e[3] + e[5]).includes(p.name)) || a[0]; };
function cards() {
  const n = now(), live = EVENTS.filter(e => evLive(e, n)), up = EVENTS.filter(e => e[0] > n.day || (e[0] === n.day && min(e[1]) > n.m));
  const next = up.filter(e => e[0] === up[0][0] && e[1] === up[0][1]);
  const card = (e, l) => { const p = placeOf(e), z = Z[e[4]]; return `<button class="cd" data-p="${p.slug}" style="--c:${CAT[p.cat][1]}"><span class="${l ? 'lv' : ''}">${l ? (e[2] ? 'Läuft bis ' + e[2] : 'Läuft') : (e[0] !== n.day ? DAY[e[0]].split(',')[0] + ' ' : 'Ab ') + e[1]}</span><b>${esc(e[3])}</b><small>${esc(BLD[z.b])}, ${FL(z.f)}</small></button>`; };
  const all = [...live.map(e => card(e, 1)), ...next.map(e => card(e, 0))];
  return all.length ? `<h2>Jetzt und als Nächstes</h2><div class="cds">${all.join('')}</div>` : '';
}
function list() {
  const h = hits(), n = now(), order = ['h1', 'h2', 'ccb'];
  let o = S.q || S.cat || S.b ? '' : cards();
  if (S.q || S.cat) o = h.length ? `<div class="gr">${h.map(row).join('')}</div>` : '';
  else for (const b of order) for (const f of [-1, 0, 1, 2, 3]) {
    const g = h.filter(p => Z[p.z].b === b && Z[p.z].f === f);
    if (g.length) o += `<h2>${BLD[b]}, ${FL(f)}</h2><div class="gr">${g.map(row).join('')}</div>`;
  }
  if (S.q) {
    const q = norm(S.q.trim()), ev = EVENTS.filter(e => evNext(e, n) && norm(e[3] + ' ' + e[5]).includes(q)).slice(0, 25);
    let d = 0;
    if (ev.length) o += '<h3>Im Programm</h3>' + ev.map(e => (d !== e[0] ? (d = e[0], `<h2>${DAY[d]}</h2>`) : '') + evRow(e, n, 1).replace('<div class="e', `<div data-z="${e[4]}" class="e`)).join('');
  }
  return (o || `<p class="tx">Nichts gefunden${S.q ? ' für «' + esc(S.q) + '»' : ' auf diesem Stock'}. ${S.q || S.cat ? 'Versuch ein anderes Wort oder nimm den Filter heraus.' : ''}</p>`) + '<p class="note">Stand 27.12.2026, Quelle app.praisecamp.ch. Das 3D-Modell ist schematisch, massgebend sind die Lagepläne beim jeweiligen Ort.</p>';
}
function detail(p) {
  const z = Z[p.z], s = status(p), n = now(), others = P.filter(x => x.z === p.z && x !== p);
  const days = [...new Set(p.hours.map(h => h[0]))], ev = EVENTS.filter(e => e[4] === p.z && evNext(e, n));
  const only = { 'speaker-s-heart': /Speaker/, 'staff-celebration': /^$/, 'infodesk': /^$/, 'mahlzeiten': /^$/, 'security': /^$/, 'sport': /Morgensport/, 'parkour-zone': /Gott hat|Breaking|Parkour/i };
  const evs = p.slug in only ? ev.filter(e => only[p.slug].test(e[3] + e[5])) : ev;
  let d = 0;
  return `<button class="bk" data-back>‹ Alle Orte</button><div class="hd" style="--c:${CAT[p.cat][1]}"><i>${ico(p.cat)}</i><div><h2 class="ti" tabindex="-1">${esc(p.name)}</h2><div class="wo">${esc(where(z))}</div></div></div>${s ? `<div class="pl${s.open ? ' o' : ''}">${s.open ? 'Jetzt ' + s.txt : s.txt === 'geschlossen' ? 'Geschlossen' : 'Öffnet ' + s.txt}</div>` : ''}
<p class="tx">${esc(p.text)}</p>
<div class="im">${z.plans.map(f => `<button data-img="${f}" class="${/^(CCB|Event)/.test(f) ? 'l' : ''}" aria-label="Lageplan vergrössern"><img src="plan/${f}.webp" loading="lazy" alt="Lageplan ${esc(where(z))}"></button>`).join('')}</div>
${days.length ? `<h3>Öffnungszeiten</h3><dl class="hr">${days.map(x => `<dt class="${x === n.day ? 't' : ''}">${DAY[x]}</dt><dd class="${x === n.day ? 't' : ''}">${p.hours.filter(h => h[0] === x).map(h => h[1] === '00:00' && h[2] === '24:00' ? 'rund um die Uhr' : h[1] + '–' + h[2]).join(', ')}</dd>`).join('')}</dl>` : ''}
${evs.length ? `<h3>Programm in diesem Bereich</h3>${evs.map(e => (d !== e[0] ? (d = e[0], `<h2>${DAY[d]}</h2>`) : '') + evRow(e, n)).join('')}` : ''}
${others.length ? `<h3>Auch hier</h3><div class="also">${others.map(x => `<button data-p="${x.slug}" style="--c:${CAT[x.cat][1]}">${ico(x.cat)}${esc(x.name)}</button>`).join('')}</div>` : ''}`;
}
const UP = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l6-6 6 6"/></svg>';
let paint = () => {}, frame = () => {};
// Eigener Standort auf der Karte; bis das 3D-Modell geladen ist, wird er nur gemerkt
let lastMe = null, showMe = o => { lastMe = o; };
// Farbe des eigenen Punkts, leer heisst Blau
let meColor = '', tintMe = c => { meColor = c; document.documentElement.style.setProperty('--me', c || '#2f8fff'); };
// Leute aus der Gruppe (group.js): Punkte auf der Karte und Liste im Bereich "Freunde"
let lastPals = [], showPals = a => { lastPals = a; }, people = () => '', namePal = () => {}, openView = () => {};
function draw(top = true) {
  $('cat').innerHTML = Object.entries(CAT).map(([k, [t, c]]) => `<button data-c="${k}" style="--c:${c}" aria-pressed="${S.cat === k}">${ico(k)}${esc(t)}</button>`).join('');
  $('bl').innerHTML = [['', 'Alle'], ...Object.entries(BLD)].map(([k, t]) => `<button data-b="${k}" aria-pressed="${S.b === k}">${t}</button>`).join('') + `<button id="dn" class="ar" aria-label="Bereich verkleinern oder einklappen">${UP}</button><button id="up" class="ar" aria-label="Bereich vergrössern">${UP}</button>`;
  const fs = S.b ? [...new Set(ZONES.filter(z => z[1] === S.b).map(z => z[2]))].sort((a, b) => b - a) : [];
  $('fl').hidden = !fs.length; $('rst').hidden = !S.b && !S.sel;
  $('fl').innerHTML = fs.map(f => `<button data-f="${f}" aria-label="${FL(f)}" aria-pressed="${S.f === f}">${f < 0 ? 'UG' : f || 'EG'}</button>`).join('');
  $('clr').hidden = !S.q;
  // Suche und Details brauchen mehr Platz, sonst gehört er der Karte
  document.body.classList.toggle('mid', !!(S.q || S.sel));
  $('pan').innerHTML = S.sel ? detail(S.sel) : S.pals && !S.q && !S.cat ? people() : list();
  if (top) $('pan').scrollTop = 0;
  paint();
}
function hash(s) { s ||= S.pals ? 'freunde' : ''; try { history.replaceState(null, '', s ? '#' + s : location.pathname + location.search); } catch {} }
function select(p) { openUp(); const z = Z[p.z]; S.sel = p; S.b = z.b; S.f = z.f; hash(p.slug); draw(); frame(); document.querySelector('.ti')?.focus({ preventScroll: true }); }
function reset() { S.sel = null; S.b = ''; S.f = null; hash(''); draw(); frame(); }

$('cat').onclick = e => { const b = e.target.closest('button'); if (!b) return; openUp(); const x = $('cat').scrollLeft; S.cat = S.cat === b.dataset.c ? '' : b.dataset.c; S.sel = null; S.b = ''; S.f = null; hash(''); draw(); $('cat').scrollLeft = x; frame(); };
// Unterer Bereich in drei Stufen: ganz eingeklappt (samt Navigation), normal, gross
function size(d) {
  const c = document.body.classList, n = Math.max(0, Math.min(2, (c.contains('min') ? 0 : c.contains('big') ? 2 : 1) + d)), low = document.activeElement?.closest('#side,#nav,#grip');
  c.toggle('min', n === 0); c.toggle('big', n === 2);
  $('grip').setAttribute('aria-expanded', n > 0);
  if (low) $(n ? 'up' : 'grip').focus({ preventScroll: true });
}
const openUp = () => { if (document.body.classList.contains('min')) size(1); };
$('grip').onclick = () => size(1);
// Wischen auf der Leiste geht auch
for (const el of [$('bl'), $('grip')]) {
  let y = null;
  el.addEventListener('touchstart', e => { y = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => { const d = y === null ? 0 : e.changedTouches[0].clientY - y; y = null; if (Math.abs(d) > 30) { e.preventDefault(); size(d < 0 ? 1 : -1); } });
}
$('bl').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id) { size(b.id === 'up' ? 1 : -1); return; } S.b = b.dataset.b; S.f = null; S.sel = null; S.q = $('q').value = ''; hash(''); draw(); frame(); };
$('fl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const f = +b.dataset.f; S.f = S.f === f && !S.sel ? null : f; S.sel = null; S.q = $('q').value = ''; hash(''); draw(); frame(); };
$('q').oninput = e => { openUp(); S.q = e.target.value; S.sel = null; if (S.q) { S.b = ''; S.f = null; } draw(); frame(); };
$('clr').onclick = () => { S.q = $('q').value = ''; draw(); $('q').focus(); };
$('rst').onclick = reset;
$('pan').onclick = e => {
  const t = e.target.closest('[data-p],[data-back],[data-img],[data-z]'); if (!t) return;
  if (t.dataset.p) select(P.find(p => p.slug === t.dataset.p));
  else if (t.dataset.z) select(P.find(p => p.z === t.dataset.z));
  else if (t.dataset.img) { const z = Z[S.sel.z]; $('di').src = `plan/${t.dataset.img}.webp`; $('di').alt = 'Lageplan ' + where(z); $('dt').textContent = where(z); $('zoom').className = t.className; $('dlg').showModal(); }
  else { S.sel = null; hash(''); draw(); frame(); }
};
$('zoom').onclick = () => $('zoom').classList.toggle('z');
$('dc').onclick = () => $('dlg').close();
addEventListener('hashchange', () => { const p = P.find(p => '#' + p.slug === location.hash); if (p) select(p); });
{ const p = P.find(p => '#' + p.slug === location.hash); if (p) { S.sel = p; S.b = Z[p.z].b; S.f = Z[p.z].f; } draw(); }

/* ---------- 3D ---------- */
// Koordinaten nach dem Übersichtsplan: x nach Osten, y nach Süden
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const CCB = [[23, 97], [28.4, 97], [28.4, 127.8], [23, 127.8], [19, 129.5], [14.4, 134], [11, 135.2], [7.6, 134.6], [3.7, 131], [4, 110.6], [23, 104.2]];
const H2 = { A: [[65.7, 83.4], [76.1, 73.1], [95.4, 73.1], [105.7, 83.4]], B: [[65.7, 43], [76.1, 53.5], [76.1, 73.1], [65.7, 83.4]], C: [[65.7, 43], [105.7, 43], [95.4, 53.5], [76.1, 53.5]], D: [[105.7, 43], [105.7, 83.4], [95.4, 73.1], [95.4, 53.5]] };
const HOLE = arc(48.3, 94.7, 3.7, 0, 360, 24);
const SHAPE = {
  plenum: [box(36, 9.8, 60.5, 38)], h1c: [box(36, 38.4, 60.5, 66)], piazza: [box(36, 66.4, 60.5, 74.5)],
  nord: [[[36, 74.9], [60.5, 74.9], ...arc(57.5, 84, 3, 0, 90, 5), ...arc(48.3, 94.7, 9.8, -40, -140, 8), ...arc(39, 84, 3, 90, 180, 5)]],
  galerie: [box(49.5, 75.6, 60, 83)],
  sued: [[[36, 109], [36, 104], ...arc(39, 104, 3, 180, 270, 5), ...arc(48.3, 94.7, 9.8, 140, 40, 8), ...arc(57.5, 104, 3, 270, 360, 5), [60.5, 109]]],
  event: [box(36, 109.4, 60.5, 124.9)],
  essen: [box(36, 9.8, 60.5, 38)], h1c1: [box(36, 38.4, 60.5, 64.6)], maenner: [box(36, 65, 60.5, 124.9), HOLE], frauen: [box(36, 65, 60.5, 124.9), HOLE],
  h2b: [H2.B], h21: [[...H2.C.slice(0, 3), [76.1, 53.5], [76.1, 73.1], [65.7, 83.4]]], h2d: [H2.D],
  h22: [[[105.7, 43], [105.7, 83.4], [65.7, 83.4], [76.1, 73.1], [95.4, 73.1], [95.4, 53.5]]],
  u4: [CCB], ccbeg: [CCB], h41: [CCB],
  foyer2: [[[23, 97], [28.4, 97], [28.4, 114], [4, 114], [4, 110.6], [23, 104.2]]],
  sydney: [[[3.9, 114.4], [11, 114.4], [11, 135.2], [7.6, 134.6], [3.7, 131]]],
  singapore: [[[11.4, 114.4], [19, 114.4], [19, 129.5], [14.4, 134], [11.4, 135.1]]],
  montreal: [[[19.4, 114.4], [28.4, 114.4], [28.4, 127.8], [23, 127.8], [19.4, 129.3]]],
  foyer3: [[[23, 97], [28.4, 97], [28.4, 112], [4, 112], [4, 110.6], [23, 104.2]]],
  sf: [[[4, 112.4], [28.4, 112.4], [28.4, 127.8], [23, 127.8], [19, 129.5], [14.4, 134], [11, 135.2], [7.6, 134.6], [3.7, 131]]]
};
// Übrige Flächen ohne eigenen Ort
const REST = [['h2', 0, H2.A], ['h2', 0, H2.C], ['h2', 0, H2.D], ['h2', 1, H2.A], ['h2', 2, H2.B], ['h2', 2, H2.C]];
const RING = [box(65.4, 42.7, 106, 83.7), box(76.3, 53.7, 95.2, 72.9)], NORTH = box(35.6, 9.4, 60.9, 84.2), SOUTH = box(35.6, 101, 60.9, 125.3), UPPER = [box(35.6, 9.4, 60.9, 125.3), HOLE];
const PLATE = [['h1', 0, [NORTH]], ['h1', 0, [SOUTH]], ['h1', 1, UPPER], ['h1', 2, [box(35.6, 64.6, 60.9, 125.3), HOLE]], ['h2', 0, RING], ['h2', 1, RING], ['h2', 2, RING], ...[-1, 0, 1, 2, 3].map(f => ['ccb', f, [CCB]])];
const GAP = 14, TH = 1.3;

function start3D() {
  const cv = $('c'), view = $('view'), lab = $('lab');
  let gl;
  try { gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); }
  catch { $('msg').textContent = 'Dein Browser zeigt kein 3D an. Die Liste und die Lagepläne funktionieren trotzdem.'; return; }
  $('msg').hidden = true;
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 1500);
  sc.add(new THREE.HemisphereLight(0xfff6e0, 0x3c6b52, .62));
  const sun = new THREE.DirectionalLight(0xfff0d0, .62); sun.position.set(-20, 190, 10); sun.target.position.set(54, 0, 70); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .25; Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 40, far: 330 }); sc.add(sun, sun.target);
  const yOf = f => f * GAP, tint = (h, w = 0, to = '#fff3d6') => new THREE.Color(h).lerp(new THREE.Color(to), w).convertSRGBToLinear();
  const shape = ([o, ...h]) => { const s = new THREE.Shape(o.map(p => new THREE.Vector2(p[0], -p[1]))); h.forEach(q => s.holes.push(new THREE.Path(q.map(p => new THREE.Vector2(p[0], -p[1]))))); return s; };
  const parts = [];
  function add(rings, b, f, hex, zone, lift = 0, th = TH) {
    const v = Math.min(.28, th / 3), g = new THREE.ExtrudeGeometry(shape(rings), { depth: th - 2 * v, bevelEnabled: true, bevelThickness: v, bevelSize: v, bevelOffset: -v, bevelSegments: 2 }); g.translate(0, 0, v); g.rotateX(-Math.PI / 2);
    const o = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tint(hex), transparent: true }));
    m.receiveShadow = true; m.userData = { zone, b, f }; o.add(m); o.position.y = yOf(f) + lift; sc.add(o);
    parts.push({ o, m, b, f, zone, hex, y: o.position.y, up: 0, upTo: 0, op: 1, to: 1 });
  }
  const catOf = id => P.find(p => p.z === id).cat;
  PLATE.forEach(([b, f, s]) => add(s, b, f, '#2b4f3b', null, -.75, .7));
  for (const z of Object.values(Z)) add(SHAPE[z.id], z.b, z.f, CAT[catOf(z.id)][1], z.id, z.id === 'galerie' ? 4.4 : 0);
  REST.forEach(([b, f, s]) => add([s], b, f, '#3d6650', null));
  // Übergänge zwischen den Hallen
  const br = (r, f) => add([r], 'x', f, '#3d6650', null);
  br(box(60.6, 65.2, 65.6, 68.3), 1); br([[28.5, 108.6], [35.9, 107.2], [35.9, 110.2], [28.5, 111.7]], 1);
  // Strassen
  const road = (x0, y0, x1, y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ color: tint('#24503a') })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, -.95, (y0 + y1) / 2); sc.add(m); };
  road(32, 7.5, 33.2, 134); road(62.5, 7.5, 63.5, 134); road(32, 7, 99, 8.1); road(2, 94, 32, 95.2); road(63.5, 94, 107, 95.2);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(112, 72), new THREE.MeshLambertMaterial({ color: tint('#123524'), transparent: true })); ground.rotation.x = -Math.PI / 2; ground.position.set(54, -1.1, 70); ground.receiveShadow = true; sc.add(ground);
  { // weicher Rand der Bodenfläche
    const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'), a = x.createRadialGradient(128, 128, 40, 128, 128, 128); a.addColorStop(0, '#fff'); a.addColorStop(.6, '#999'); a.addColorStop(1, '#000'); x.fillStyle = a; x.fillRect(0, 0, 256, 256); ground.material.alphaMap = new THREE.CanvasTexture(k); ground.material.depthWrite = false; ground.renderOrder = -2;
  }
  const L = [];
  const label = (t, cls, x, y, z, o) => { const s = document.createElement('span'); s.className = cls; if (o.z) { s.style.setProperty('--c', CAT[catOf(o.z.id)][1]); s.innerHTML = ico(catOf(o.z.id)) + '<em></em>'; s.lastChild.textContent = t; } else s.textContent = t; lab.append(s); L.push({ s, t, v: new THREE.Vector3(x, y, z), ...o }); };
  label('Halle 1', 'b', 48, 2 * GAP + 9, 94, { k: 'b', b: 'h1' }); label('Halle 2', 'b', 86, 2 * GAP + 9, 63, { k: 'b', b: 'h2' }); label('CCB', 'b', 16, 3 * GAP + 9, 117, { k: 'b', b: 'ccb' });
  label('Riehenring', 's', 32.6, 0, 22, { k: 's' }); label('Messeplatz', 's', 86, 0, 97, { k: 's' }); label('Clarastrasse', 's', 12, 0, 92, { k: 's' });
  const cen = id => { let a = [1e9, 1e9, -1e9, -1e9]; SHAPE[id][0].forEach(p => { a = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])]; }); return [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2]; };
  const SPOT = { h2b: [71, 63], h21: [79, 48.5], h2d: [100.5, 63], h22: [92, 78], maenner: [48, 78], frauen: [48, 78], foyer2: [17, 109], foyer3: [18, 109], nord: [42, 80], galerie: [55, 79], sued: [42, 106] };
  const SHORT = { h1c: 'Shop & Parkour', nord: 'Infodesk', galerie: 'Staff Café', sued: 'Sanität', event: 'Sport', h1c1: 'Teehaus & Cafés', h2b: 'Duschen & Archery', h21: 'Ministry', h2d: 'Staff Unterkunft', h22: 'Hope Space & MoveNow', ccbeg: 'Rooms', h41: 'Halle 4.1', u4: 'Halle 4.U', foyer2: 'Urban Lounge', foyer3: 'Speeddating', essen: 'Essen', piazza: 'Piazza', plenum: 'Plenum', maenner: 'Schlafen Männer', frauen: 'Schlafen Frauen' };
  for (const z of Object.values(Z)) { const [x, y] = SPOT[z.id] || cen(z.id); label(SHORT[z.id] || z.name, '', x, yOf(z.f) + TH + 1 + (z.id === 'galerie' ? 4.2 : 0), y, { k: 'z', z }); }

  // Eigener Standort: Punkt und Genauigkeitskreis, immer über dem Modell sichtbar
  const flat = (r0, col, op, n) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, 1, 64), new THREE.MeshBasicMaterial({ color: tint(col), transparent: true, opacity: op, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = n; return m; };
  const me = new THREE.Group(), dot = document.createElement('span'); me.add(flat(0, '#4aa3ff', .24, 8), flat(.97, '#bcdcff', .9, 9)); me.visible = false; sc.add(me);
  dot.className = 'me'; dot.style.visibility = 'hidden'; lab.append(dot);
  showMe = s => { me.visible = !!s; dot.style.visibility = s ? 'visible' : 'hidden'; if (s) { me.position.set(s.x, yOf(s.f) + TH + .3, s.y); me.scale.set(s.r, 1, s.r); } kick(); };
  const tint2D = tintMe; tintMe = c => { tint2D(c); me.children[0].material.color = tint(c || '#4aa3ff'); me.children[1].material.color = tint(c || '#bcdcff'); kick(); };
  // Leute aus der Gruppe: Farbpunkt am genauen Ort, der Name erscheint beim Antippen
  let pals = [], named = new Set();
  namePal = id => { named = new Set([id]); kick(); };
  showPals = a => { pals.forEach(p => p.s.remove()); pals = a.map(p => { const s = document.createElement('span'); s.className = 'pal'; s.style.setProperty('--c', p.color); s.innerHTML = '<em></em>'; lab.append(s); return { ...p, s, v: new THREE.Vector3(p.x, yOf(p.f) + TH + .3, p.y) }; }); kick(); };
  queueMicrotask(() => { tintMe(meColor); if (lastMe) showMe(lastMe); showPals(lastPals); });

  const HOME = { yaw: -2.05, pitch: .74 };
  const c = { yaw: HOME.yaw, pitch: HOME.pitch, d: 300, t: new THREE.Vector3(52, 10, 72) }, g = { ...c, t: c.t.clone() };
  const place = o => { cam.position.set(o.t.x + o.d * Math.cos(o.pitch) * Math.sin(o.yaw), o.t.y + o.d * Math.sin(o.pitch), o.t.z + o.d * Math.cos(o.pitch) * Math.cos(o.yaw)); cam.lookAt(o.t); cam.updateMatrixWorld(); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 1, H = 1, raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // Kamera so weit weg, dass alle gezeigten Teile ins Bild passen
  frame = () => {
    const sel = S.sel && S.sel.z, ps = parts.filter(p => p.b !== 'x' && (!S.b || p.b === S.b) && (S.f === null || p.f === S.f));
    sc.updateMatrixWorld();
    const bb = new THREE.Box3(); ps.forEach(p => bb.expandByObject(p.o)); bb.getCenter(g.t);
    // Bei hoher Karte (Handy) steiler und diagonal, damit das Gelände die Fläche füllt
    const tall = cam.aspect < 1.3, home = tall ? { yaw: -2.4, pitch: .9 } : HOME;
    g.yaw = { h1: tall ? -2.45 : -1.15, h2: -.62, ccb: .5 }[S.b] ?? home.yaw; g.pitch = S.f !== null ? .92 : S.b ? (tall ? .8 : .62) : home.pitch;
    const pts = []; ps.forEach(p => { const a = p.m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(a, i).setY(a.getY(i) + p.y)); });
    const fit = () => { let lo = 30, hi = 900; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; place({ ...g, d }); const ok = pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < (S.b ? .74 : .92) && v.y < .84 && v.y > -.9; }); ok ? hi = d : lo = d; } return hi; };
    // Bildmitte nachführen, damit das Modell den Platz ausfüllt
    for (let i = 0; i < 3; i++) {
      g.d = fit(); place(g);
      let a = [9, 9, -9, -9]; for (const p of pts) { const v = p.clone().project(cam); a = [Math.min(a[0], v.x), Math.min(a[1], v.y), Math.max(a[2], v.x), Math.max(a[3], v.y)]; }
      const s = g.d * Math.tan(cam.fov * Math.PI / 360), e = cam.matrixWorld.elements, cx = (a[0] + a[2]) / 2 + (S.b ? .08 : 0), cy = (a[1] + a[3]) / 2;
      g.t.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), cx * s * cam.aspect).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), cy * s);
    }
    g.d = fit();
    if (sel) { const [x, y] = SPOT[sel] || cen(sel); g.t.lerp(new THREE.Vector3(x, yOf(S.f), y), .55); g.d *= .82; }
    g.yaw = c.yaw + Math.atan2(Math.sin(g.yaw - c.yaw), Math.cos(g.yaw - c.yaw));
    place(c); kick();
  };
  paint = () => {
    const q = S.q || S.cat ? new Set(hits().map(p => p.z)) : null;
    for (const p of parts) {
      const out = S.b && p.b !== S.b, above = S.b && S.f !== null && p.b === S.b && p.f > S.f, below = S.f !== null && p.b === S.b && p.f < S.f;
      let o = out ? .09 : above ? .02 : below ? .12 : p.b === 'x' ? .5 : 1;
      if (q && !S.sel && !out) o = q.has(p.zone) ? 1 : .13;
      p.to = o;
      const on = S.sel && p.zone === S.sel.z, fade = S.sel && !on && S.f === p.f && p.zone;
      const hex = on ? '#f7d68a' : p.zone && q && !S.sel && S.cat && q.has(p.zone) ? CAT[S.cat][1] : p.hex;
      p.upTo = on ? 1.6 : 0;
      const w = fade ? .6 : 0, dark = '#2f5641';
      p.m.material.color.copy(tint(hex, w, dark));
    }
    for (const l of L) {
      if (l.k === 'z') { l.show = S.sel ? l.z.b === S.b && l.z.f === S.f : q ? q.has(l.z.id) : S.b ? l.z.b === S.b && (S.f === null || l.z.f === S.f) : true; l.s.classList.toggle('mini', !S.b && !q); l.s.classList.toggle('on', !!S.sel && S.sel.z === l.z.id); l.pr = S.sel && S.sel.z === l.z.id ? 2 : 1; const x = l.pr === 2 ? S.sel.name : l.t; const em = l.s.lastChild; if (em.textContent !== x) { em.textContent = x; l.w = 0; } const mini = !S.b && !q; if (l.mini !== mini) { l.mini = mini; l.w = 0; } }
      else l.show = l.k === 'b' ? !S.b : S.f === null && !q && !S.b;
      if (l.k === 'b') l.pr = 3; if (l.k === 's') l.pr = 0;
    }
    L.sort((a, b) => b.pr - a.pr);
    kick();
  };
  function labels() {
    if (me.visible) { const v = me.position.clone().project(cam); dot.style.transform = `translate(${((v.x + 1) / 2 * W - 11).toFixed(1)}px,${((1 - v.y) / 2 * H - 11).toFixed(1)}px)`; }
    // Platz für die Knöpfe freihalten
    const used = S.b ? [[12, H - 70, 150], [12, H - 52, 150]] : [], right = S.b ? 74 : 4, taken = [], dots = [];
    if (me.visible) { const v = me.position.clone().project(cam); dots.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]); }
    for (const p of pals) {
      const v = p.v.clone().project(cam), here = (!S.b || p.b === S.b) && (S.f === null || p.f === S.f), t = here && S.f !== null ? p.name : `${p.name} · ${p.at}`, em = p.s.lastChild;
      if (em.textContent !== t) { em.textContent = t; p.w = 0; }
      let x = (v.x + 1) / 2 * W; const y = (1 - v.y) / 2 * H, on = named.has(p.id);
      // Stehen mehrere genau aufeinander, rücken die Punkte etwas zur Seite
      while (dots.some(d => Math.hypot(d[0] - x, d[1] - y) < 10)) x += 12;
      dots.push([x, y]); p.x2 = x; p.y2 = y;
      p.s.style.opacity = here || on ? 1 : .55;
      p.s.classList.toggle('op', on);
      p.s.style.transform = `translate(${(x - 9).toFixed(1)}px,${(y - 9).toFixed(1)}px)`;
      p.up = x > -20 && x < W + 20 && v.z < 1; p.s.style.visibility = p.up ? 'visible' : 'hidden';
      if (!on) continue;
      // Name rechts vom Punkt, am Rand links davon. Mehrere rücken untereinander.
      const w = p.w || (p.w = em.offsetWidth), left = x + 14 + w > W - right && x - 14 - w > 4 ? x - 14 - w : Math.max(4, Math.min(W - w - right, x + 14));
      let top = y - 14; for (const o of [0, 30, -30, 60, -60, 90, -90]) if (!taken.some(q => left < q[0] + q[2] && q[0] < left + w && Math.abs(y - 14 + o - q[1]) < 28)) { top += o; break; }
      taken.push([left, top, w]); used.push([left, top, w]);
      em.style.transform = `translate(${(left - x + 7).toFixed(1)}px,${(top - y + 7).toFixed(1)}px)`;
    }
    for (const l of L) {
      let vis = l.show;
      if (vis) {
        const v = l.v.clone().project(cam), w = l.w || (l.w = l.s.offsetWidth), h = 26;
        const x = Math.max(4, Math.min(W - w - right, (v.x + 1) / 2 * W - w / 2)), y0 = (1 - v.y) / 2 * H - h / 2;
        // Bei Überlappung etwas nach oben oder unten ausweichen, solange nur ein Stock gezeigt wird
        const y = (S.f !== null ? [0, 28, -28, 56, -56] : [0]).map(o => y0 + o).find(y => y > 0 && y < H - h && !used.some(r => x < r[0] + r[2] + 2 && r[0] < x + w + 2 && y < r[1] + h && r[1] < y + h));
        vis = y !== undefined;
        if (vis) { used.push([x, y, w]); l.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      }
      l.s.style.visibility = vis ? 'visible' : 'hidden';
    }
  }
  function tick() {
    raf = 0;
    const k = calm ? 1 : .16; let mv = 0;
    for (const a of ['yaw', 'pitch', 'd']) { const e = g[a] - c[a]; c[a] += e * k; mv += Math.abs(e); }
    mv += c.t.distanceTo(g.t); c.t.lerp(g.t, k);
    for (const p of parts) {
      const e = p.to - p.op, u = p.upTo - p.up; p.op += e * k; p.up += u * k; mv += Math.abs(e) + Math.abs(u); p.o.position.y = p.y + p.up;
      p.m.material.opacity = p.op; p.m.material.depthWrite = p.m.castShadow = p.op > .5; p.o.visible = p.op > .035;

    }
    place(c); gl.render(sc, cam); labels();
    if (mv > .02) kick();
  }
  const size = () => { W = view.clientWidth; H = view.clientHeight; if (!W || !H) return; gl.setSize(W, H, false); cv.style.width = W + 'px'; cv.style.height = H + 'px'; cam.aspect = W / H; cam.updateProjectionMatrix(); frame(); };
  const ro = new ResizeObserver(size); ro.observe(view);
  document.fonts?.ready.then(() => { L.forEach(l => l.w = 0); kick(); });

  // Drehen, zoomen, antippen
  const pt = new Map(); let moved = 0, pin = 0;
  const lim = () => { g.pitch = Math.max(.15, Math.min(1.5, g.pitch)); g.d = Math.max(35, Math.min(700, g.d)); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) moved = 0; pin = 0; };
  cv.onpointermove = e => {
    const o = pt.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pt.size === 1) { if (moved > 6) { g.yaw -= dx * .008; g.pitch += dy * .006; } }
    else {
      const [a, b] = [...pt.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) g.d *= pin / n; pin = n; moved = 99;
      const s = g.d * .0006, r = new THREE.Vector3(Math.cos(g.yaw), 0, -Math.sin(g.yaw)), f = new THREE.Vector3(Math.sin(g.yaw), 0, Math.cos(g.yaw)); g.t.addScaledVector(r, -dx * s / 2).addScaledVector(f, -dy * s / 2);
    }
    lim(); kick();
  };
  const ray = new THREE.Raycaster();
  const end = e => {
    if (!pt.delete(e.pointerId)) return; pin = 0;
    if (e.type !== 'pointerup' || moved > 6 || pt.size) return;
    const r = cv.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top;
    // Zuerst die Leute: Antippen zeigt den Namen, bei mehreren an derselben Stelle alle
    const near = pals.filter(p => p.up).map(p => [Math.hypot(p.x2 - tx, p.y2 - ty), p]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 22) {
      const o = near[1]; named = named.has(o.id) ? new Set() : new Set(pals.filter(p => p.up && Math.hypot(p.x2 - o.x2, p.y2 - o.y2) < 16).map(p => p.id)); kick(); return;
    }
    if (named.size) { named = new Set(); kick(); }
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = ray.intersectObjects(parts.filter(p => p.to > .3 && p.b !== 'x' && (p.zone || !S.b)).map(p => p.m))[0]; if (!h) return;
    const u = h.object.userData;
    if (u.zone && (S.b || S.q || S.cat)) select((S.cat || S.q) && hits().find(p => p.z === u.zone) || P.find(p => p.z === u.zone));
    else if (!S.b) { S.b = u.b; draw(); frame(); }
  };
  cv.onpointerup = cv.onpointercancel = end;
  cv.addEventListener('wheel', e => { e.preventDefault(); g.d *= Math.exp(e.deltaY * .001); lim(); kick(); }, { passive: false });
  cv.onkeydown = e => { const k = { ArrowLeft: ['yaw', .15], ArrowRight: ['yaw', -.15], ArrowUp: ['pitch', .1], ArrowDown: ['pitch', -.1] }[e.key]; if (k) g[k[0]] += k[1]; else if (e.key === '+') g.d *= .88; else if (e.key === '-') g.d *= 1.14; else return; e.preventDefault(); lim(); kick(); };
  paint(); size();
  Object.assign(c, { yaw: calm ? g.yaw : g.yaw - .5, pitch: g.pitch, d: g.d * (calm ? 1 : 1.15) }); c.t.copy(g.t); kick();
}
