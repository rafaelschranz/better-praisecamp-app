// Eine alte gespeicherte Seite mit diesem neuen Skript passt nicht zusammen: einmal frisch laden
if (!document.querySelector('#side #grip')) {
  let done = true; try { done = sessionStorage.fresh === '1'; sessionStorage.fresh = '1'; } catch {}
  if (!done && navigator.onLine) { const go = () => location.reload(); window.caches ? caches.open('better-praisecamp-files').then(c => c.delete('./')).then(go, go) : go(); }
}
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CAT = { prog: ['Bühnen & Räume', '#f2a07b'], food: ['Essen & Kaffee', '#f3c969'], akt: ['Aktivitäten', '#7ccdb8'], gebet: ['Gebet & Gespräch', '#d79ac9'], schlaf: ['Schlafen & Duschen', '#8aa9e6'], hilfe: ['Hilfe', '#ee6c62'], staff: ['Staff', '#a9b697'], nah: ['In der Umgebung', '#e9b7a6'], wc: ['Toiletten', '#dfe9e2'] };
const ICON = {
  prog: '<path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  food: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.7 2.7 0 0 1 0 5.4H16M7.5 3v2.5M12 3v2.5"/>',
  akt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
  gebet: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  schlaf: '<path d="M20 14.500A8.300 8.300 0 0 1 9.500 4 8.300 8.300 0 1 0 20 14.500z"/>',
  hilfe: '<path d="M9.500 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  nah: '<path d="M5 8h14l-1 12H6zM8.500 8V7a3.500 3.500 0 0 1 7 0v1"/>',
  wc: '<circle cx="7" cy="4.500" r="1.500"/><circle cx="17" cy="4.500" r="1.500"/><path d="M4.500 9h5v6h-5zM7 15v6M17 9l-3.500 7h7zM17 16v5"/>',
  staff: '<circle cx="12" cy="8" r="3.700"/><path d="M4.500 20.500c.6-4 3.700-6 7.500-6s6.900 2 7.500 6"/>'
};
const ico = c => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[c]}</svg>`;
const BLD = { h1: 'Halle 1', h2: 'Halle 2', ccb: 'CCB', um: 'Umgebung' };
const FL = f => f < 0 ? 'UG' : f ? f + '. OG' : 'EG';
const DAY = { 27: 'Sonntag, 27.12.', 28: 'Montag, 28.12.', 29: 'Dienstag, 29.12.', 30: 'Mittwoch, 30.12.', 31: 'Donnerstag, 31.12.', 32: 'Freitag, 1.1.' };
const Z = Object.fromEntries(ZONES.map(([id, b, f, name, plans]) => [id, { id, b, f, name, plans }]));
const P = PLACES.map(([name, z, cat, hours, text]) => ({ name, z, cat, hours, text, slug: (cat === 'wc' ? name + ' ' + z.slice(2) : name).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }));
{ const old = P.find(p => p.z === 'mplatz'); if (location.hash === '#maennerschlafplatz') history.replaceState(null, '', '#' + old.slug); } // hiess am 28.12. kurz anders
const spotName = (b, f) => b === 'um' ? BLD.um : `${BLD[b]}, ${FL(f)}`; // Halle und Stock, draussen ohne Stock
const where = z => `${spotName(z.b, z.f)}, ${z.name}`.replace(', EG, Erdgeschoss', ', Erdgeschoss');
const SAVER = 'better-praisecamp-save';
const S = { view: 'karte', saver: (() => { try { return localStorage.getItem(SAVER) !== '0'; } catch { return true; } })(), from: '', b: '', f: null, cat: '', q: '', sel: null, pals: false };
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
    return (!S.cat || p.cat === S.cat) && (q || !S.b || z.b === S.b) && (q || S.f === null || z.f === S.f || (z.id in MID && S.cat && S.f > z.f && S.b === z.b)) && (!q || norm(p.name + (p.cat === 'wc' ? ' WC Klo ' : ' ') + p.text + ' ' + where(z)).includes(q));
  });
}
const row = p => {
  const s = status(p);
  return `<button class="p" data-p="${p.slug}" style="--c:${CAT[p.cat][1]}"><i>${ico(p.cat)}</i><span><b>${esc(p.name)}</b>${S.q || S.cat ? `<small>${esc(where(Z[p.z]))}</small>` : `<small>${esc(Z[p.z].name)}</small>`}</span>${s ? `<span class="st${s.open ? ' o' : ''}">${s.txt}</span>` : ''}</button>`;
};
const evRow = (e, n, z) => `<div class="e${evLive(e, n) ? ' n' : ''}"><time>${e[1]}${e[2] ? '–' + e[2] : ''}</time><span>${esc(e[3])}${evLive(e, n) && e[2] ? ' (läuft)' : ''}<small>${esc([z ? where(Z[e[4]]) : '', e[5]].filter(Boolean).join(' · '))}</small>${z ? '' : `<details class="ab"><summary>Mehr dazu</summary>${INFO.of(e)}</details>`}</span></div>`;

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
  const h = hits(), n = now(), order = ['h1', 'h2', 'ccb', 'um'];
  let o = S.q || S.cat || S.b || S.f !== null ? '' : cards();
  if (S.q || S.cat) o = h.length ? `<div class="gr">${h.map(row).join('')}</div>` : '';
  else for (const b of order) for (const f of [-1, 0, 1, 2, 3]) {
    const g = h.filter(p => Z[p.z].b === b && Z[p.z].f === f);
    if (g.length) o += `<h2>${spotName(b, f)}</h2><div class="gr">${g.map(row).join('')}</div>`;
  }
  if (S.q) {
    const q = norm(S.q.trim()), ev = EVENTS.filter(e => evNext(e, n) && norm(e[3] + ' ' + e[5]).includes(q)).slice(0, 25);
    let d = 0;
    if (ev.length) o += '<h3>Im Programm</h3>' + ev.map(e => (d !== e[0] ? (d = e[0], `<h2>${DAY[d]}</h2>`) : '') + evRow(e, n, 1).replace('<div class="e', `<div data-z="${e[4]}" class="e`)).join('');
  }
  return (o || `<p class="tx">${S.cat === 'wc' && !S.q ? 'Für diesen Stock haben wir keinen Plan mit Toiletten' : `Nichts gefunden${S.q ? ' für «' + esc(S.q) + '»' : ' auf diesem Stock'}`}. ${S.q || S.cat ? 'Versuch ein anderes Wort oder nimm den Filter heraus.' : ''}</p>`) + (S.cat === 'wc' ? '<p class="note">Aus Messeplänen von 2025 und 2026 und nach Angaben vor Ort, die Stellen sind ungefähr. In Halle 1 führen Treppenhäuser bei den Toiletten vom EG bis oben. Für Halle 2 im 2. OG und das CCB im UG, 2. und 3. Stock haben wir keinen Plan mit Toiletten.</p>' : '') + '<p class="note">Stand 27.12.2026, Quelle app.praisecamp.ch, Umgebung nach Angaben von Coop und Verzeichnissen, Stand 28.12.2026. Das 3D-Modell ist schematisch, massgebend sind die Lagepläne beim jeweiligen Ort.</p>';
}
function detail(p) {
  const z = Z[p.z], s = status(p), n = now(), others = P.filter(x => x.z === p.z && x !== p);
  const days = [...new Set(p.hours.map(h => h[0]))], ev = EVENTS.filter(e => e[4] === p.z && evNext(e, n));
  const only = { 'speaker-s-heart': /Speaker/, 'staff-celebration': /^$/, 'infodesk': /^$/, 'mahlzeiten': /^$/, 'security': /^$/, 'sport': /Morgensport/, 'parkour-zone': /Gott hat|Breaking|Parkour/i };
  const evs = p.slug in only ? ev.filter(e => only[p.slug].test(e[3] + e[5])) : ev;
  let d = 0;
  return `<button class="bk" data-back>‹ ${{ programm: 'Programm', gruppe: 'Gruppe', ort: 'Zurück' }[S.from] || 'Alle Orte'}</button><div class="hd" style="--c:${CAT[p.cat][1]}"><i>${ico(p.cat)}</i><div><h2 class="ti" tabindex="-1">${esc(p.name)}</h2><div class="wo">${esc(where(z))}</div></div></div>${s ? `<div class="pl${s.open ? ' o' : ''}">${s.open ? 'Jetzt ' + s.txt : s.txt === 'geschlossen' ? 'Geschlossen' : 'Öffnet ' + s.txt}</div>` : ''}
<p class="tx">${esc(p.text)}</p>
${NEAR[p.z] ? `<p class="tx">${NEAR[p.z].way} ab Messeplatz</p><a class="bt q foa" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(p.name + ', ' + NEAR[p.z].to)}" target="_blank" rel="noopener noreferrer">Weg anzeigen</a>` : ''}${typeof TREFF === 'undefined' || p.cat === 'wc' ? '' /* Direktlink: treff.js kommt erst noch */ : TREFF.at(p)}
<div class="im">${z.plans.map(f => `<button data-img="${f}" class="${/^(CCB|Event)/.test(f) ? 'l' : ''}" aria-label="Lageplan vergrössern"><img src="plan/${f}.webp" loading="lazy" alt="Lageplan ${esc(where(z))}"></button>`).join('')}</div>
${p.slug === 'mahlzeiten' && Object.keys(MENU).some(k => +k.split('|')[0] >= n.day) ? `<h3>Menü</h3>${p.hours.filter(h => h[0] >= n.day && MENU[`${h[0]}|${h[1]}`]).map(h => `<h4>${DAY[h[0]]}, ${h[1] < '15' ? 'Mittag' : 'Abend'}</h4>${menuList(h[0], h[1])}`).join('')}${MENU_NOTE}` : ''}
${days.length ? `<h3>Öffnungszeiten</h3><dl class="hr">${days.map(x => `<dt class="${x === n.day ? 't' : ''}">${DAY[x]}</dt><dd class="${x === n.day ? 't' : ''}">${p.hours.filter(h => h[0] === x).map(h => h[1] === '00:00' && h[2] === '24:00' ? 'rund um die Uhr' : h[1] + '–' + h[2]).join(', ')}</dd>`).join('')}</dl>` : ''}
${evs.length ? `<h3>Programm in diesem Bereich</h3>${evs.map(e => (d !== e[0] ? (d = e[0], `<h2>${DAY[d]}</h2>`) : '') + evRow(e, n)).join('')}` : ''}
${others.length ? `<h3>Auch hier</h3><div class="also">${others.map(x => `<button data-p="${x.slug}" style="--c:${CAT[x.cat][1]}">${ico(x.cat)}${esc(x.name)}</button>`).join('')}</div>` : ''}`;
}
let paint = () => {}, frame = () => {};
// So viele Pixel der Karte deckt der untere Bereich zu; das 3D-Modell passt sich dem Rest an
let under = 0, cover = () => {};
// Eigener Standort auf der Karte; bis das 3D-Modell geladen ist, wird er nur gemerkt
let lastMe = null, showMe = o => { lastMe = o; };
// Farbe des eigenen Punkts, leer heisst Blau
let meColor = '', tintMe = c => { meColor = c; document.documentElement.style.setProperty('--me', c || '#2f8fff'); };
// Leute aus der Gruppe (group.js): Punkte auf der Karte und Liste im Bereich "Gruppe"
// Treffpunkte (treff.js) als Schilder auf der Karte
let lastMeets = [], showMeets = a => { lastMeets = a; };
let lastPals = [], showPals = a => { lastPals = a; }, people = () => '', namePal = () => {};
function draw(top = true) {
  $('cat').innerHTML = Object.entries(CAT).map(([k, [t, c]]) => `<button data-c="${k}" style="--c:${c}" aria-pressed="${S.cat === k}">${ico(k)}${esc(t)}</button>`).join('');
  $('bl').innerHTML = [['', 'Alle'], ...Object.entries(BLD)].map(([k, t]) => `<button data-b="${k}" aria-pressed="${S.b === k}">${t}</button>`).join('');
  // Ohne Halle gilt der Stock für das ganze Gelände
  const fs = [...new Set(ZONES.filter(z => !S.b || z[1] === S.b).map(z => z[2]))].sort((a, b) => a - b);
  $('fl').hidden = !!S.q || S.b === 'um'; $('rst').hidden = !S.b && !S.sel;
  $('fl').innerHTML = fs.reverse().map( /* oberster Stock zuoberst, wie im Haus */ f => `<button data-f="${f}" aria-label="${FL(f)}" aria-pressed="${S.f === f}">${f < 0 ? 'UG' : f || 'EG'}</button>`).join('');
  $('clr').hidden = !S.q; $('cat').hidden = !!S.sel || !S.filter && !S.cat; $('flt').setAttribute('aria-expanded', !$('cat').hidden); $('flt').classList.toggle('on', !!S.cat);
  // Suche und Details brauchen mehr Platz, sonst gehört er der Karte
  document.body.classList.toggle('mid', !!(S.q || S.sel)); document.body.classList.toggle('gp', !!S.pals);
  $('pan').innerHTML = S.sel ? detail(S.sel) : S.pals ? people() : list();
  if (top) $('pan').scrollTop = 0;
  paint();
}
// Navigation: fünf Bereiche (Karte, Programm, Fotos, Gruppe, Einstellungen), dazu jeder Ort mit eigener Adresse.
// Jeder Schritt kommt in den Verlauf, damit "Zurück" vom Handy dorthin führt, wo du warst.
const VIEWS = ['karte', 'programm', 'fotos', 'gruppe', 'einstellungen'], FULL = { programm: ['cd', 'Programm'], fotos: ['fo', 'Fotos'], einstellungen: ['set', 'Einstellungen'] }, FORMER = { countdown: 'programm', freunde: 'gruppe' };
function hash(s, swap) {
  s ||= S.view === 'karte' ? '' : S.view; if (location.hash === (s ? '#' + s : '')) return;
  try { history[swap ? 'replaceState' : 'pushState']({ from: S.from }, '', s ? '#' + s : location.pathname + location.search); } catch {}
}
let before = null; // Ausschnitt der Karte, bevor ein Ort geöffnet wurde
function shut() { if (S.sel && before) [S.b, S.f] = before; S.sel = before = null; }
function view(v) {
  openUp(); const come = S.view !== v; S.view = v; S.pals = v === 'gruppe';
  if (S.pals) { shut(); if (come) { S.b = ''; S.f = null; } S.cat = ''; S.q = $('q').value = ''; }
  const full = v in FULL; // ohne Karte
  document.body.classList.toggle('mcd', full); for (const [k, [id]] of Object.entries(FULL)) $(id).hidden = v !== k; document.querySelector('h1').textContent = FULL[v]?.[1] || 'PraiseCamp 2026'; document.body.classList.toggle('fr', S.pals);
  $('side').setAttribute('aria-label', S.pals ? 'Gruppe' : 'Orte');
  document.querySelectorAll('#nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (!full) { draw(); frame(); }
  dispatchEvent(new Event('view'));
}
function route() { // Adresse im Verlauf oder in einem Link öffnen
  const h = location.hash.slice(1); if (h.startsWith('gruppe=')) return; // Einladung, siehe group.js
  if ($('dlg').open) $('dlg').close();
  const p = P.find(p => p.slug === h), v = FORMER[h] || (VIEWS.includes(h) ? h : 'karte'); S.from = history.state?.from || '';
  if (p) { if (S.sel !== p || S.view !== 'karte') select(p, S.from); return; }
  shut(); view(v); hash('', true);
}
function select(p, from = S.view !== 'karte' ? S.view : S.sel ? 'ort' : 'liste') {
  openUp(); const z = Z[p.z]; if (!S.sel) before = S.view === 'gruppe' ? ['', null] : [S.b, S.f]; S.sel = p; S.b = z.b; S.f = z.f; S.from = from;
  if (S.view !== 'karte') view('karte'); else { draw(); frame(); }
  hash(p.slug); document.querySelector('.ti')?.focus({ preventScroll: true });
}
function reset() { S.sel = null; S.b = ''; S.f = null; hash(''); draw(); frame(); }

$('cat').onclick = e => { const b = e.target.closest('button'); if (!b) return; openUp(); const x = $('cat').scrollLeft; S.cat = S.cat === b.dataset.c ? '' : b.dataset.c; S.sel = null; S.b = ''; S.f = null; hash(''); draw(); $('cat').scrollLeft = x; frame(); };
// Unterer Bereich in drei Stufen: bis auf den Griff eingeklappt, normal, gross. Die Navigation darunter bleibt immer stehen
const level = () => { const c = document.body.classList; return c.contains('min') ? 0 : c.contains('big') ? 2 : 1; };
let settle = () => {};
function size(n) {
  const c = document.body.classList, low = document.activeElement?.closest('#side,#nav');
  c.toggle('min', n === 0); c.toggle('big', n === 2);
  $('grip').setAttribute('aria-expanded', n > 0);
  $('grip').setAttribute('aria-label', n ? 'Liste verkleinern' : 'Liste einblenden');
  if (low && !n) $('grip').focus({ preventScroll: true });
  settle();
}
const openUp = () => { if (!level()) size(1); };

// Ziehen mit dem Finger: Der Bereich folgt direkt und federt beim Loslassen auf die nächste Stufe
{
  const side = $('side'), nav = $('nav'), pan = $('pan'), grip = $('grip'), head = document.querySelector('header'), c = document.body.classList;
  const phone = matchMedia('(max-width:759px)'), calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const inner = [$('me'), pan];
  let T = 0, v = 0, raf = 0, last = 0, hold = null, stops = [0, 0, 0], navH = 0, block = 0, was = false;
  function measure() {
    const all = document.body.clientHeight; navH = nav.offsetHeight;
    const max = all - head.offsetHeight - 10, part = c.contains('mid') || c.contains('lm') ? .42 : c.contains('fr') ? .38 : .27;
    stops = [navH + 36, Math.min(max, navH + 16 + part * all), max];
  }
  // Beim Bewegen nur verschieben, die Höhe ändert sich erst in Ruhe
  function put(moving) {
    const [lo, , max] = stops, near = clamp((T - lo) / 60), free = $('view').clientHeight - T + 16;
    side.style.paddingBottom = navH + 'px';
    side.style.height = (moving ? max : T) + 'px'; side.style.transform = moving ? `translate3d(0,${max - T}px,0)` : '';
    for (const e of inner) e.style.opacity = near < 1 ? near : '';
    side.classList.toggle('mv', moving); document.body.dataset.shut = !moving && !level() ? '1' : '';
    under = T - 16; $('lab').style.opacity = $('c').style.opacity = clamp((free - 60) / 60); // von einem schmalen Streifen Karte sieht man nichts Brauchbares
    for (const id of ['rst', 'loc', 'fl']) { const e = $(id).style, o = clamp((free - (id === 'fl' ? $('fl').childElementCount * 42 + 26 : 130)) / 50); e.transform = id === 'rst' ? '' : `translateY(${-under}px)`; e.opacity = o; e.visibility = o ? '' : 'hidden'; }
    cover();
  }
  function step(t) {
    raf = 0;
    if (hold) { put(true); return; }
    const goal = stops[level()], w = 19, dt = clamp((t - last) / 1000, .001, .032), x = T - goal, j = (v + w * x) * dt, e = Math.exp(-w * dt); last = t;
    T = goal + (x + j) * e; v = (v - w * j) * e;
    if (Math.abs(T - goal) < .4 && Math.abs(v) < 12) { T = goal; v = 0; put(false); return; }
    put(true); raf = requestAnimationFrame(step);
  }
  const next = () => { if (!raf) raf = requestAnimationFrame(step); };
  settle = jump => {
    if (!phone.matches) {
      cancelAnimationFrame(raf); raf = 0; hold = null; T = under = 0; document.body.dataset.shut = '';
      for (const e of [side, ...inner, $('rst'), $('loc'), $('fl'), $('lab'), $('c')]) for (const k of ['height', 'transform', 'opacity', 'visibility', 'paddingBottom']) e.style[k] = '';
      cover(); return;
    }
    if (hold) return;
    measure(); const cd = c.contains('mcd');
    if (jump === true || !T || calm.matches || cd || was) { cancelAnimationFrame(raf); raf = 0; v = 0; T = stops[level()]; was = cd; put(false); return; }
    if (T !== stops[level()] || v) { if (!raf) last = performance.now() - 16; next(); }
  };
  // Zeiten kommen aus den Ereignissen selbst, damit ein langsames Bild den Schwung nicht verfälscht
  const grab = (y, now) => { cancelAnimationFrame(raf); raf = 0; v = 0; measure(); hold = { y, T, p: [[now, y]] }; };
  function pull(y, now, list) {
    const [lo, , max] = stops, raw = hold.T - (y - hold.y);
    hold.p = hold.p.filter(p => now - p[0] < 90); hold.p.push([now, y]);
    T = raw > max ? max + (list ? 0 : Math.min(14, (raw - max) * .2)) : raw < lo ? lo - Math.min(10, (lo - raw) * .2) : raw;
    // Ganz oben angekommen, scrollt dieselbe Bewegung die Liste weiter
    if (list) pan.scrollTop = Math.max(0, raw - max);
    next();
  }
  function drop(now) {
    if (!hold) return;
    const p = hold.p.filter(p => now - p[0] < 90), a = p[0], b = p[p.length - 1], from = hold.T; hold = null;
    v = p.length > 1 && b[0] > a[0] ? clamp((a[1] - b[1]) / (b[0] - a[0]) * 1000, -3500, 3500) : 0;
    // Schwung zählt mit: ein kurzer Wisch oder ein Viertel des Wegs reicht für die nächste Stufe
    const far = T + v * .16, d = far - from, near = stops.reduce((m, x, i) => Math.abs(x - far) < Math.abs(stops[m] - far) ? i : m, 0);
    const step = d > 0 ? stops.findIndex(x => x > from + 1) : [2, 1, 0].find(i => stops[i] < from - 1) ?? -1;
    const go = step >= 0 && Math.abs(d) > .25 * Math.abs(stops[step] - from);
    size(!go ? near : d > 0 ? Math.max(near, step) : Math.min(near, step));
  }
  // Griff, Hallen und Standortkarte: direkt ziehen
  let at = null;
  side.addEventListener('pointerdown', e => { if (phone.matches && e.isPrimary && !e.button && !pan.contains(e.target)) { at = e.clientY; if (grip.contains(e.target)) grip.setPointerCapture(e.pointerId); } });
  side.addEventListener('pointermove', e => {
    if (at === null || !e.isPrimary) return;
    if (!hold) { if (Math.abs(e.clientY - at) < 5) return; side.setPointerCapture(e.pointerId); grab(e.clientY, e.timeStamp); }
    pull(e.clientY, e.timeStamp);
  });
  for (const t of ['pointerup', 'pointercancel']) side.addEventListener(t, e => { if (at === null || !e.isPrimary) return; at = null; if (hold) { block = performance.now(); drop(e.timeStamp); } });
  addEventListener('pointerup', () => { if (!hold) at = null; });
  side.addEventListener('click', e => { if (performance.now() - block < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  // Liste: am Anfang der Liste zieht der Finger den Bereich, sonst scrollt sie
  // (Der leere Zuhörer sorgt dafür, dass der Browser vor dem Scrollen nachfragt.)
  pan.addEventListener('touchmove', () => {}, { passive: false });
  pan.addEventListener('touchstart', e => {
    if (!phone.matches || hold || e.touches.length > 1 || e.target.closest('input,textarea,select')) return;
    const el = e.target, { clientX: x0, clientY: y0 } = e.touches[0]; let mode = '';
    const move = e => {
      const { clientX: x, clientY: y } = e.touches[0], dx = x - x0, dy = y - y0;
      if (!mode) {
        if (!dx && !dy) return;
        mode = e.cancelable && Math.abs(dy) > Math.abs(dx) && (dy > 0 ? pan.scrollTop <= 0 : T < stops[2] - 1 && pan.scrollTop <= 0) ? 'pull' : 'scroll';
        if (mode === 'pull') grab(y, e.timeStamp);
      }
      if (mode === 'pull') { if (e.cancelable) e.preventDefault(); pull(y, e.timeStamp, true); }
    };
    // Am Element selbst, weil die Liste während des Ziehens neu gezeichnet werden kann
    const end = e => { el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); if (mode === 'pull') drop(e.timeStamp); };
    el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }, { passive: true });
  grip.onclick = () => size(level() === 1 ? 0 : 1);
  grip.onkeydown = e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); size(clamp(level() + d, 0, 2)); } };
  new MutationObserver(() => settle()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const ro = new ResizeObserver(() => settle(true)); [document.body, nav, head].forEach(e => ro.observe(e));
  phone.addEventListener('change', () => settle(true));
}
$('bl').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.b = b.dataset.b; S.f = null; S.sel = null; S.q = $('q').value = ''; hash(''); draw(); frame(); };
$('fl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const f = +b.dataset.f; S.f = S.f === f && !S.sel ? null : f; S.sel = null; S.q = $('q').value = ''; hash(''); draw(); frame(); };
$('q').oninput = e => { openUp(); S.q = e.target.value; S.sel = null; if (S.q) { S.b = ''; S.f = null; } draw(); frame(); };
$('clr').onclick = () => { S.q = $('q').value = ''; draw(); $('q').focus(); };
$('rst').onclick = reset;
$('flt').onclick = () => { S.filter = $('cat').hidden; if (!S.filter && S.cat) { S.cat = ''; frame(); } draw(); };
$('pan').onclick = e => {
  const t = e.target.closest('[data-p],[data-back],[data-img],[data-z]'); if (!t) return;
  if (t.dataset.p) select(P.find(p => p.slug === t.dataset.p));
  else if (t.dataset.z) select(P.find(p => p.z === t.dataset.z));
  else if (t.dataset.img) { const z = Z[S.sel.z]; $('di').src = `plan/${t.dataset.img}.webp`; $('di').alt = 'Lageplan ' + where(z); $('dt').textContent = where(z); $('zoom').className = t.className; $('dlg').showModal(); }
  else if (S.from && history.state?.from === S.from) history.back();
  else { shut(); hash(''); draw(); frame(); }
};
$('zoom').onclick = () => $('zoom').classList.toggle('z');
$('dc').onclick = () => $('dlg').close();
$('nav').onclick = e => {
  const v = e.target.closest('button')?.dataset.v; if (!v) return;
  // Nochmals auf den gleichen Bereich: zurück an den Anfang
  if (v === S.view) { if (FULL[v]) $(FULL[v][0]).scrollTo({ top: 0, behavior: 'smooth' }); else { S.cat = ''; S.q = $('q').value = ''; reset(); } return; }
  S.from = ''; view(v); hash(S.sel && v === 'karte' ? S.sel.slug : '');
};
addEventListener('popstate', route);
// Start: Programm und Gruppe zeichnen sich, sobald ihre Skripte geladen sind
{ const h = location.hash.slice(1), p = P.find(p => p.slug === h); if (p) { S.sel = p; S.b = Z[p.z].b; S.f = Z[p.z].f; } else S.view = FORMER[h] || (VIEWS.includes(h) ? h : 'karte'); draw(); }

/* ---------- 3D ---------- */
// Koordinaten nach dem Übersichtsplan: x nach Osten, y nach Süden
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const CCB = [[23, 97], [28.4, 97], [28.4, 127.8], [23, 127.8], [19, 129.5], [14.4, 134], [11, 135.2], [7.6, 134.6], [3.7, 131], [4, 110.6], [23, 104.2]];
// Untergeschoss ohne den Anbau bei Montreal, 3. Stock nur der hintere Teil mit runder Kante (Venue-Übersicht der Messe Basel)
const CCB_U = [[23, 97], [28.4, 97], [28.4, 127.8], [3.7, 127.8], [4, 110.6], [23, 104.2]];
const CCB_3 = [[4, 110.6], [17.5, 106], [21, 106.4], [23.4, 108.4], [24.2, 111.4], [23.8, 115], [22.4, 118.6], [20, 122.2], [17.2, 125.4], [16.6, 131.6], [14.4, 134], [11, 135.2], [7.6, 134.6], [3.7, 131]];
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
  u4: [CCB_U], ccbeg: [CCB], h41: [CCB],
  foyer2: [[[12.3, 127.3], [12.3, 125], [14.7, 125], [15, 121.7], [15, 111.9], [16.8, 110.9], [21.8, 108], [23, 111.1], [25.1, 110.1], [25.2, 107.4], [25.5, 105.1], [27.6, 108.9], [26.2, 109.9], [26.2, 126.4], [24.1, 126.4], [20.7, 127.9], [16.8, 128.4], [14.1, 128.1]]],
  sydney: [[[5.2, 118.1], [5.2, 115.2], [8, 112.1], [11.7, 112.1], [14.6, 115.2], [14.6, 118.1]]],
  singapore: [[[5.2, 118.5], [5.2, 121.9], [8.1, 124.8], [11.7, 124.8], [14.6, 121.7], [14.6, 118.5]]],
  montreal: [[[4.2, 132.4], [4.2, 128], [6.4, 125.5], [11.5, 125.5], [12, 127.6], [9.9, 134.3], [6.8, 134.3]]],
  foyer3: [[[7.6, 127.2], [9, 125.1], [11.3, 127.2], [14.6, 123.2], [14.6, 113.6], [16.6, 110.7], [17.4, 110.6], [17.7, 111.8], [19.2, 116.5], [17.1, 117.1], [17.1, 119.4], [19.2, 120.1], [15.9, 122], [14.9, 125.3], [13, 128.2], [12, 127.9], [11.4, 130]]],
  sf: [[[5, 123.3], [5, 113.4], [11.4, 109.7], [14.2, 113.7], [14.2, 123.1], [11, 126.9]]]
};
// Rolltreppen im Norden von Halle 1: Gebäude, unterer Stock, Fuss (x), Zwischenpodest (x), y vom ersten und vom zweiten Lauf je Bahn.
// Zuerst hoch zum Podest, dort wenden und zurück in den nächsten Stock. Nach Fotos, die Lage ist ungefähr.
const ESC = [
  ['h1', 0, 46.6, 39.4, [66.9, 65.7], [64.2, 63]],
  ['h1', 0, 49.8, 57, [66.9, 65.7], [64.2, 63]], // vom Podest geht es auch hinüber in Halle 2
  ['h1', 1, 46.6, 39.4, [67.8], [66.2]],
  ['h1', 1, 49.8, 57, [67.8], [66.2]]
];
// Gerade Rolltreppen: Gebäude, unterer Stock, je Bahn [x, y] unten und [x, y] oben. Die Bahnen sind länger als in echt, damit sie nicht zu steil werden.
// CCB nach den technischen Plänen von Halle 4.0 und 4.1 und den Foyerplänen, Halle 2 nur ungefähr (Bereich A, Richtung unbekannt).
const RUNS = [
  ['ccb', -1, [[5.2, 122.6, 5.2, 113.8], [6.5, 113.8, 6.5, 122.6]]],
  ['ccb', 0, [[5.2, 122.6, 5.2, 113.8], [6.5, 113.8, 6.5, 122.6]]],
  ['ccb', -1, [[17.6, 118.9, 26, 118.9], [17.6, 117.6, 26, 117.6]]],
  ['ccb', 0, [[26, 120.2, 17.6, 120.2], [26, 116.3, 17.6, 116.3]]],
  ['ccb', 0, [[26.9, 108.3, 19.5, 111.4], [26.4, 107.1, 19, 110.2]]],
  ['ccb', 1, [[27.2, 109.2, 19.8, 112.4], [26.7, 108, 19.3, 111.2]]],
  ['ccb', 2, [[23, 111, 16.8, 116.6], [22.1, 110, 15.9, 115.6]]],
  ['h2', 0, [[81.7, 77.7, 89.7, 77.7], [81.7, 79, 89.7, 79]]],
  ['h2', 1, [[89.7, 77.7, 81.7, 77.7], [89.7, 79, 81.7, 79]]]
];
// Übrige Flächen ohne eigenen Ort
const REST = [['h2', 0, H2.A], ['h2', 0, H2.C], ['h2', 0, H2.D], ['h2', 1, H2.A], ['h2', 2, H2.B], ['h2', 2, H2.C]];
const RING = [box(65.4, 42.7, 106, 83.7), box(76.3, 53.7, 95.2, 72.9)], NORTH = box(35.6, 9.4, 60.9, 84.2), SOUTH = box(35.6, 101, 60.9, 125.3), UPPER = [box(35.6, 9.4, 60.9, 125.3), HOLE];
const PLATE = [['h1', 0, [NORTH]], ['h1', 0, [SOUTH]], ['h1', 1, UPPER], ['h1', 2, [box(35.6, 64.6, 60.9, 125.3), HOLE]], ['h2', 0, RING], ['h2', 1, RING], ['h2', 2, RING], ...[-1, 0, 1, 2, 3].map(f => ['ccb', f, [{ '-1': CCB_U, 3: CCB_3 }[f] || CCB]])];
// Höhe der Böden, rund 1,5 Einheiten pro Meter. CCB aus der Venue-Übersicht der Messe Basel: Raumhöhen 4.U 5 m, 4.0 4,5 m, 4.1 3,5 m, 2. Stock rund 4 m,
// dazu je 0,7 m Decke (Annahme). REST_H: Zwischenpodeste in Halle 1, eben dazu liegen das 1. OG von Halle 2 und das 1. OG vom CCB samt Passerelle (x).
const GAP = 14, TH = 1.3, REST_H = 7.8;
const FLOOR = { h1: [0, GAP, 2 * GAP], h2: [0, REST_H, 2 * REST_H], ccb: { '-1': -8.6, 0: 0, 1: REST_H, 2: 14.1, 3: 21.2 }, x: [0, REST_H] };

function start3D() {
  const cv = $('c'), view = $('view'), lab = $('lab');
  let gl;
  try { gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch { $('msg').textContent = 'Dein Browser zeigt kein 3D an. Die Liste und die Lagepläne funktionieren trotzdem.'; return; }
  $('msg').hidden = true;
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; // Schatten nur neu rechnen, wenn sich Hallen bewegen
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 1500);
  sc.add(new THREE.HemisphereLight(0xfff6e0, 0x3c6b52, .62));
  const sun = new THREE.DirectionalLight(0xfff0d0, .62); sun.position.set(-20, 190, 10); sun.target.position.set(54, 0, 70); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .25; Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 40, far: 330 }); sc.add(sun, sun.target);
  const yOf = (f, b) => FLOOR[b]?.[f] ?? 0, tint = (h, w = 0, to = '#fff3d6') => new THREE.Color(h).lerp(new THREE.Color(to), w).convertSRGBToLinear();
  const shape = ([o, ...h]) => { const s = new THREE.Shape(o.map(p => new THREE.Vector2(p[0], -p[1]))); h.forEach(q => s.holes.push(new THREE.Path(q.map(p => new THREE.Vector2(p[0], -p[1]))))); return s; };
  const parts = [];
  function add(rings, b, f, hex, zone, lift = 0, th = TH) {
    const v = Math.min(.28, th / 3), g = new THREE.ExtrudeGeometry(shape(rings), { depth: th - 2 * v, bevelEnabled: true, bevelThickness: v, bevelSize: v, bevelOffset: -v, bevelSegments: 2 }); g.translate(0, 0, v); g.rotateX(-Math.PI / 2);
    const o = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tint(hex), transparent: true }));
    m.receiveShadow = true; m.userData = { zone, b, f }; o.add(m); o.position.y = yOf(f, b) + lift; sc.add(o);
    parts.push({ o, m, b, f, zone, hex, y: o.position.y, up: 0, upTo: 0, op: 1, to: 1 });
  }
  const catOf = id => P.find(p => p.z === id).cat;
  PLATE.forEach(([b, f, s]) => add(s, b, f, '#2b4f3b', null, -.75, .7));
  for (const z of Object.values(Z)) if (SHAPE[z.id]) add(SHAPE[z.id], z.b, z.f, CAT[catOf(z.id)][1], z.id, z.id === 'galerie' ? 4.4 : 0);
  REST.forEach(([b, f, s]) => add([s], b, f, '#3d6650', null));
  // Rolltreppen: ohne Stockwahl als glatte Rampen (e: 'all', im CCB und in Halle 2 erst mit gewählter Halle: 'hall'), auf einem Stock als dunkle Öffnung im Boden mit einem Schild ('one')
  const put = (g, b, on, e, hex = '#e4eee7') => {
    const o = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tint(hex), transparent: true }));
    m.userData = { b, f: on }; o.add(m); o.position.y = yOf(on, b) + TH; sc.add(o);
    parts.push({ o, m, b, f: on, e, zone: null, hex, y: o.position.y, up: 0, upTo: 0, op: 0, to: 0 });
  };
  const turn = (g, [x0, y0, x1, y1]) => { g.rotateY(-Math.atan2(y1 - y0, x1 - x0)); g.translate(x0, 0, y0); return g; };
  const WIDE = 2.2, SLAB = .7;
  // Rampe von (x0, y0) auf Höhe h0 nach (x1, y1) auf Höhe h1
  const ramp = (l, h0, h1, b, on, e) => {
    const n = Math.hypot(l[2] - l[0], l[3] - l[1]), s = new THREE.Shape([[0, h0], [n, h1], [n, h1 - SLAB], [0, h0 - SLAB]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: WIDE, bevelEnabled: false }); g.translate(0, 0, -WIDE / 2); put(turn(g, l), b, on, e);
  };
  const pad = (l, b, on) => {
    const n = Math.hypot(l[2] - l[0], l[3] - l[1]), w = 1.5, r = .7, s = new THREE.Shape();
    s.moveTo(r, -w); s.lineTo(n - r, -w); s.quadraticCurveTo(n, -w, n, r - w); s.lineTo(n, w - r); s.quadraticCurveTo(n, w, n - r, w); s.lineTo(r, w); s.quadraticCurveTo(0, w, 0, w - r); s.lineTo(0, r - w); s.quadraticCurveTo(0, -w, r, -w);
    const g = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false }); g.rotateX(-Math.PI / 2); put(turn(g, l), b, on, 'one', '#1b3a2b');
  };
  // Toiletten auf halber Höhe: kleine Plattform am Treppenhaus
  const SHAFT = '#6f9680', RISE = id => id in MID ? REST_H : 0;
  for (const id in MID) for (const [x, y] of WC[id]) for (const [w, h, at] of [[3, .4, REST_H - .2], [1.6, REST_H - .4, (REST_H - .4) / 2]]) { const g = new THREE.BoxGeometry(w, h, w); g.translate(x, at, y); put(g, Z[id].b, Z[id].f, 'wc', SHAFT); }
  const mean = ls => [0, 1, 2, 3].map(k => ls.reduce((a, l) => a + l[k], 0) / ls.length);
  const spots = []; // Stellen mit Rolltreppen je Stock. Was näher als 6 beieinander liegt, bekommt zusammen eine Fläche und ein Schild
  const spot = (b, on, t, l) => {
    const x = (l[0] + l[2]) / 2, y = (l[1] + l[3]) / 2, s = spots.find(s => s.b === b && s.f === on && Math.hypot(s.x - x, s.y - y) < 6);
    if (s) s.t.push(t); else { spots.push({ b, f: on, x, y, t: [t] }); pad(l, b, on); }
  };
  const nameOf = f => f < 0 ? 'UG' : f || 'EG';
  const both = (b, f, l) => { spot(b, f, '↑ ' + nameOf(f + 1), l); spot(b, f + 1, '↓ ' + nameOf(f), l); };
  for (const [b, f, foot, mid, one, two] of ESC) {
    const [y1, y2] = [one, two].map(a => a.reduce((p, q) => p + q) / a.length), g = new THREE.BoxGeometry(WIDE, SLAB, Math.abs(y1 - y2) + WIDE);
    ramp([foot, y1, mid, y1], 0, REST_H, b, f, 'all'); ramp([mid, y2, foot, y2], REST_H, GAP, b, f, 'all');
    g.translate(mid + Math.sign(mid - foot) * WIDE / 2, REST_H - SLAB / 2, (y1 + y2) / 2); put(g, b, f, 'all');
    both(b, f, [foot, (y1 + y2) / 2, mid, (y1 + y2) / 2]);
  }
  // Beide Bahnen zusammen als eine Rampe. Die zweite kann in den Daten umgekehrt laufen, bergauf ist immer die Richtung der ersten
  for (const [b, f, [p, q]] of RUNS) {
    const l = mean([p, (p[2] - p[0]) * (q[2] - q[0]) + (p[3] - p[1]) * (q[3] - q[1]) < 0 ? [q[2], q[3], q[0], q[1]] : q]);
    ramp(l, 0, yOf(f + 1, b) - yOf(f, b), b, f, 'hall'); both(b, f, l);
  }
  // Treppenhäuser bei diesen Toiletten: ohne Stockwahl ein schmaler Schacht bis zum obersten Stock, auf den oberen Stockwerken eine Öffnung mit Schild
  const stairs = [];
  for (const id in MID) { const { b, f } = Z[id]; WC[id].forEach(([x, y], i) => {
    const top = MID[id][i], h = yOf(top, b) - yOf(f, b) + .25, g = new THREE.BoxGeometry(1.6, h, 1.6); g.translate(x, h / 2, y); put(g, b, f, 'stair', SHAFT);
    for (let n = f + 1; n <= top; n++) { pad([x - 1.6, y, x + 1.6, y], b, n); stairs.push({ b, f: n, id, x, y, t: `${n < top ? `↑ ${n + 1}\u2002` : ''}↓ WC` }); }
  }); }
  spot('h1', 0, '→ Halle 2', [49.8, 65, 57, 65]);
  // Übergänge zwischen den Hallen
  const br = (r, f) => add([r], 'x', f, '#3d6650', null);
  br([[28.5, 108.6], [35.9, 107.2], [35.9, 110.2], [28.5, 111.7]], 1);
  { // Vom Podest zwischen EG und 1. OG in Halle 2, 1. OG
    const a = [58.6, REST_H], b = [65.8, REST_H], s = new THREE.Shape([[a[0], a[1]], [b[0], b[1]], [b[0], b[1] - SLAB], [a[0], a[1] - SLAB]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: false }), o = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: tint('#e4eee7'), transparent: true })); g.translate(0, 0, 65.2);
    m.userData = { b: 'x', f: 0 }; o.add(m); o.position.y = TH; sc.add(o); parts.push({ o, m, b: 'x', f: 0, e: 'way', zone: null, hex: '#e4eee7', y: TH, up: 0, upTo: 0, op: 0, to: 0 });
  }
  // Strassen
  const road = (x0, y0, x1, y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ color: tint('#24503a') })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, -.95, (y0 + y1) / 2); sc.add(m); };
  road(32, 7.5, 33.2, 134); road(62.5, 7.5, 63.5, 134); road(32, 7, 99, 8.1); road(2, 94, 32, 95.2); road(63.5, 94, 107, 95.2);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(112, 72), new THREE.MeshLambertMaterial({ color: tint('#123524'), transparent: true })); ground.rotation.x = -Math.PI / 2; ground.position.set(54, -1.1, 70); ground.receiveShadow = true; sc.add(ground);
  const soilTint = () => { ground.material.color.copy(tint(document.documentElement.classList.contains('gold') ? '#2a2415' : '#123524')); }; // Nachtlook, siehe night.js
  addEventListener('night', () => { soilTint(); kick(); });
  { // weicher Rand der Bodenfläche
    const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'), a = x.createRadialGradient(128, 128, 40, 128, 128, 128); a.addColorStop(0, '#fff'); a.addColorStop(.6, '#999'); a.addColorStop(1, '#000'); x.fillStyle = a; x.fillRect(0, 0, 256, 256); ground.material.alphaMap = new THREE.CanvasTexture(k); ground.material.depthWrite = false; ground.renderOrder = -2;
  }
  // Umgebung: weiterer Boden, zwei Strassen und ein kleiner Block pro Laden, nur wenn dieser Bereich offen ist
  const near = new THREE.Group(); near.visible = false; sc.add(near);
  { const m = new THREE.Mesh(new THREE.CircleGeometry(420, 72), ground.material.clone()); m.rotation.x = -Math.PI / 2; m.position.set(20, -1.3, 110); m.renderOrder = -3; near.add(m);
    const way = (x0, y0, x1, y1) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(x1 - x0, y1 - y0), 1.6), new THREE.MeshBasicMaterial({ color: tint('#24503a') })); w.rotation.set(-Math.PI / 2, 0, -Math.atan2(y1 - y0, x1 - x0)); w.position.set((x0 + x1) / 2, -.94, (y0 + y1) / 2); near.add(w); };
    way(2, 94.6, -62, 94.6); way(107, 94.6, 208, 54);
    for (const n of Object.values(NEAR)) { const o = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 12), new THREE.MeshLambertMaterial({ color: tint(CAT.nah[1]) })); o.position.set(n.at[0], 1.5, n.at[1] - 8); near.add(o); } }
  const L = [];
  const label = (t, cls, x, y, z, o) => { const s = document.createElement('span'); s.className = cls; if (o.z) { s.style.setProperty('--c', CAT[catOf(o.z.id)][1]); s.innerHTML = ico(catOf(o.z.id)) + '<em></em>'; s.lastChild.textContent = t; } else s.textContent = t; lab.append(s); L.push({ s, t, v: new THREE.Vector3(x, y, z), ...o }); };
  label('Halle 1', 'b', 48, 2 * GAP + 9, 94, { k: 'b', b: 'h1' }); label('Halle 2', 'b', 86, 2 * REST_H + 9, 63, { k: 'b', b: 'h2' }); label('CCB', 'b', 16, yOf(3, 'ccb') + 9, 117, { k: 'b', b: 'ccb' });
  label('Riehenring', 's', 26, 0, 8, { k: 's' }); label('Messeplatz', 's', 86, 0, 97, { k: 's' }); label('Clarastrasse', 's', 12, 0, 92, { k: 's' });
  const cen = id => { let a = [1e9, 1e9, -1e9, -1e9]; SHAPE[id][0].forEach(p => { a = [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])]; }); return [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2]; };
  const SPOT = { ...POINT, ...Object.fromEntries(Object.entries(NEAR).map(([k, n]) => [k, n.at])), h2b: [71, 63], h21: [79, 48.5], h2d: [100.5, 63], h22: [92, 78], maenner: [48, 88], frauen: [48, 78], foyer2: [22, 120.5], foyer3: [16, 118.4], nord: [42, 80], galerie: [55, 79], sued: [42, 106] };
  // CCB ohne Stockwahl: Schilder an der sichtbaren Kante. Sydney und Singapore liegen unter dem 3. Stock und bleiben dann weg.
  const STACK = { u4: [25, 127], ccbeg: [16, 131.5], h41: [9, 134.5], foyer2: [23.5, 122.5], montreal: [8, 132], foyer3: [12.3, 128.6], sydney: null, singapore: null };
  const SHORT = { mplatz: 'Schlafplatz Männer MK', migros: 'Migros', klara: 'Klara', coop: 'Coop', pronto: 'Coop Pronto', mcd: 'McDonald’s', bk: 'Burger King', h1c: 'Shop & Parkour', nord: 'Infodesk', galerie: 'Staff Café', sued: 'Sanität', event: 'Sport', h1c1: 'Teehaus & Cafés', h2b: 'Duschen & Archery', h21: 'Ministry', h2d: 'Staff Unterkunft', h22: 'Hope Space & MoveNow', ccbeg: 'Rooms', h41: 'Halle 4.1', u4: 'Halle 4.U', foyer2: 'Urban Lounge', foyer3: 'Speeddating', essen: 'Essen', piazza: 'Piazza', plenum: 'Plenum', maenner: 'Schlafen Männer', frauen: 'Schlafen Frauen' };
  for (const z of Object.values(Z)) { if (WC[z.id]) { for (const [x, y] of WC[z.id]) label('WC', 'w', x, yOf(z.f, z.b) + RISE(z.id) + TH + 1, y, { k: 'w', b: z.b, f: z.f, id: z.id }); continue; } const [x, y] = SPOT[z.id] || cen(z.id); label(SHORT[z.id] || z.name, '', x, yOf(z.f, z.b) + TH + 1 + (z.id === 'galerie' ? 4.2 : 0), y, { k: 'z', z }); }

  for (const l of L) if (l.z && l.z.id in STACK) { const a = STACK[l.z.id]; l.v1 = l.v; l.v2 = a && new THREE.Vector3(a[0], yOf(l.z.f, 'ccb') + TH / 2, a[1]); }
  for (const { b, f, x, y, t } of spots) label(t.sort((p, q) => '↑→↓'.indexOf(p[0]) - '↑→↓'.indexOf(q[0])).join('\u2002'), 'e', x, yOf(f, b) + TH + 1, y, { k: 'e', b, f });
  for (const { b, f, id, x, y, t } of stairs) label(t, 'e stg', x, yOf(f, b) + TH + 1, y, { k: 'e', b, f, id });
  label('→ Halle 1', 'e', 67, yOf(1, 'h2') + TH + 1, 66.3, { k: 'e', b: 'h2', f: 1 });

  // Eigener Standort: Punkt und Genauigkeitskreis, immer über dem Modell sichtbar
  const flat = (r0, col, op, n) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, 1, 64), new THREE.MeshBasicMaterial({ color: tint(col), transparent: true, opacity: op, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = n; return m; };
  const me = new THREE.Group(), dot = document.createElement('span'); me.add(flat(0, '#4aa3ff', .24, 8), flat(.97, '#bcdcff', .9, 9)); me.visible = false; sc.add(me);
  dot.className = 'me'; dot.style.visibility = 'hidden'; lab.append(dot);
  showMe = s => { me.visible = !!s; dot.style.visibility = s ? 'visible' : 'hidden'; if (s) { me.position.set(s.x, yOf(s.f, s.b) + TH + .3, s.y); me.scale.set(s.r, 1, s.r); } kick(); };
  const tint2D = tintMe; tintMe = c => { tint2D(c); me.children[0].material.color = tint(c || '#4aa3ff'); me.children[1].material.color = tint(c || '#bcdcff'); kick(); };
  // Leute aus der Gruppe: Farbpunkt am genauen Ort, der Name erscheint beim Antippen
  let pals = [], named = new Set();
  namePal = id => { named = new Set([id]); kick(); };
  showPals = a => { pals.forEach(p => p.s.remove()); pals = a.map(p => { const s = document.createElement('span'); s.className = 'pal'; s.style.setProperty('--c', p.color); s.innerHTML = '<em></em>'; lab.append(s); return { ...p, s, v: new THREE.Vector3(p.x, yOf(p.f, p.b) + TH + .3, p.y) }; }); kick(); };
  queueMicrotask(() => { tintMe(meColor); if (lastMe) showMe(lastMe); showPals(lastPals); showMeets(lastMeets); });
  // Pin mit Name und Zeit über dem Ort
  let pins = [], drag = null, opened = new Set(); // opened: Serien, deren Punkt angetippt ist
  showMeets = a => {
    lastMeets = a; if (drag) return; // erst nach dem Loslassen neu zeichnen
    pins.forEach(p => p.s.remove());
    pins = a.map(m => {
      const at = m.z && !Number.isFinite(m.x) && L.find(l => l.k === 'z' && l.z.id === m.z); if (!at && !Number.isFinite(m.x)) return null;
      const s = document.createElement('span'); s.className = `mt${m.mine ? '' : ' other'}${m.day ? ' day' : m.soon ? ' soon' : ''}`; s.innerHTML = '<b></b><i></i>'; s.firstChild.textContent = m.t; s.lastChild.textContent = m.sub; lab.append(s);
      return { ...m, s, at, f: m.f ?? 0, v: at ? null : new THREE.Vector3(m.x, yOf(m.f ?? 0, m.b) + TH + 1, m.y) };
    }).filter(Boolean); kick();
  };

  const HOME = { yaw: -2.05, pitch: .74 };
  const c = { yaw: HOME.yaw, pitch: HOME.pitch, d: 300, t: new THREE.Vector3(52, 10, 72) }, g = { ...c, t: c.t.clone() };
  const place = o => { cam.position.set(o.t.x + o.d * Math.cos(o.pitch) * Math.sin(o.yaw), o.t.y + o.d * Math.sin(o.pitch), o.t.z + o.d * Math.cos(o.pitch) * Math.cos(o.yaw)); cam.lookAt(o.t); cam.updateMatrixWorld(); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // H ist die sichtbare Höhe, F die ganze Fläche samt dem Teil unter dem unteren Bereich
  let W = 1, H = 1, F = 1, raf = 0, own = false;
  const cut = () => cam.setViewOffset(W, H, 0, 0, W, F), memo = {}, tmp = new THREE.Vector3();
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // Kamera so weit weg, dass alle gezeigten Teile ins Bild passen
  frame = () => {
    const sel = S.sel && S.sel.z, um = S.b === 'um', ps = parts.filter(p => p.b !== 'x' && !p.e && (!S.b || um || (p.b === S.b && (S.f === null || p.f === S.f))));
    own = false; cam.clearViewOffset();
    const pts = memo[S.b + S.f + (um ? sel : '')] ||= (() => {
      const m = new Map(); ps.forEach(p => { const a = p.m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(a, i); v.y += p.y; m.set([v.x, v.y, v.z].map(n => Math.round(n)).join(), v); } }); if (um) for (const [k, n] of Object.entries(NEAR)) if (sel ? k === sel : k !== 'bk') for (const x of [-9, 9]) for (const y of [-9, 9]) m.set(k + x + y, new THREE.Vector3(n.at[0] + x, 4, n.at[1] + y)); return [...m.values()];
    })();
    new THREE.Box3().setFromPoints(pts).getCenter(g.t);
    // Bei hoher Karte (Handy) steiler und diagonal, damit das Gelände die Fläche füllt
    const tall = cam.aspect < 1.3, up = tall ? Math.max(0, Math.min(1, (.95 - cam.aspect) / .35)) : 0, home = tall ? { yaw: -2.4 - .45 * up, pitch: .9 + .1 * up } : HOME; // je höher der Platz, desto mehr steht die lange Halle auf
    g.yaw = { h1: tall ? -2.45 - .4 * up : -1.15, h2: -.62, ccb: .5 }[S.b] ?? home.yaw; g.pitch = S.f !== null && S.b ? .92 : S.b ? (tall ? .8 : .62) : home.pitch;
    const fit = () => { let lo = 30, hi = 1500; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; place({ ...g, d }); const ok = pts.every(p => { const v = tmp.copy(p).project(cam); return Math.abs(v.x) < (S.b ? .86 : .92) && v.y < .84 && v.y > -.9; }); ok ? hi = d : lo = d; } return hi; };
    // Bildmitte nachführen, damit das Modell den Platz ausfüllt
    for (let i = 0; i < 3; i++) {
      g.d = fit(); place(g);
      let a = [9, 9, -9, -9]; for (const p of pts) { const v = tmp.copy(p).project(cam); a = [Math.min(a[0], v.x), Math.min(a[1], v.y), Math.max(a[2], v.x), Math.max(a[3], v.y)]; }
      const s = g.d * Math.tan(cam.fov * Math.PI / 360), e = cam.matrixWorld.elements, cx = (a[0] + a[2]) / 2, cy = (a[1] + a[3]) / 2;
      g.t.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), cx * s * cam.aspect).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), cy * s);
    }
    { // Rechts unten steht die Stockwahl: das Modell rückt nach links, soweit dort Platz ist
      place(g); const n = $('fl').hidden ? 0 : $('fl').childElementCount, top = (n * 42 + 40) / H * 2 - 1, edge = 1 - 124 / W; let l = 9, r = -9;
      for (const p of pts) { const v = tmp.copy(p).project(cam); l = Math.min(l, v.x); if (v.y < top) r = Math.max(r, v.x); }
      const e = cam.matrixWorld.elements, by = Math.max(0, Math.min(r - edge, l + (S.b ? .93 : .97))); if (n) g.t.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), by * g.d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    }
    if (sel && !um && !WC[sel]) { const [x, y] = SPOT[sel] || cen(sel); g.t.lerp(new THREE.Vector3(x, yOf(S.f, S.b), y), .55); g.d *= .82; }
    g.yaw = c.yaw + Math.atan2(Math.sin(g.yaw - c.yaw), Math.cos(g.yaw - c.yaw));
    cut(); place(c); kick();
  };
  paint = () => {
    const q = S.q || S.cat ? new Set(hits().map(p => p.z)) : null;
    near.visible = S.b === 'um';
    for (const p of parts) {
      const out = S.b && S.b !== 'um' && p.b !== S.b, mine = !S.b || p.b === S.b, above = S.f !== null && S.b !== 'um' && mine && p.f > S.f, below = S.f !== null && S.b !== 'um' && mine && p.f < S.f;
      let o = p.e ? (p.e === 'way' ? (S.f === null || S.b === 'um') && S.b !== 'ccb' : p.e === 'all' ? S.f === null && !out : p.e === 'wc' ? !out && (S.sel ? S.sel.z in MID : S.cat === 'wc' ? S.f === null || S.f === p.f : S.f === p.f) : p.e === 'stair' ? S.f === null && !out : p.e === 'hall' ? S.f === null && S.b === p.b : S.f === p.f && !out) ? p.e === 'stair' ? .4 : p.e === 'wc' ? .6 : 1 : 0 : out ? .09 : above ? .02 : below ? .12 : p.b === 'x' ? .5 : 1;
      if (q && !S.sel && !out && !p.e) o = q.has(p.zone) ? 1 : S.cat === 'wc' ? Math.min(o, .5) : .13;
      p.to = o;
      const on = S.sel && p.zone === S.sel.z, fade = S.sel && S.b !== 'um' && !on && S.f === p.f && p.zone;
      const hex = on ? '#f7d68a' : p.zone && q && !S.sel && S.cat && q.has(p.zone) ? CAT[S.cat][1] : p.hex;
      p.upTo = on ? 1.6 : 0;
      const w = fade ? .6 : 0, dark = '#2f5641';
      p.m.material.color.copy(tint(hex, w, dark));
    }
    for (const l of L) {
      if (l.k === 'z') { l.show = S.sel ? l.z.b === S.b && l.z.f === S.f : q ? q.has(l.z.id) : (S.b ? l.z.b === S.b : l.z.b !== 'um') && (S.f === null || l.z.f === S.f); if (l.v1) { const st = S.b === 'ccb' && S.f === null && !q; l.v = st && l.v2 || l.v1; if (st && !l.v2) l.show = false; } l.s.classList.toggle('mini', !S.b && S.f === null && !q); l.s.classList.toggle('on', !!S.sel && S.sel.z === l.z.id); l.pr = S.sel && S.sel.z === l.z.id ? 2 : 1; const x = l.pr === 2 ? S.sel.name : l.t; const em = l.s.lastChild; if (em.textContent !== x) { em.textContent = x; l.w = 0; } const mini = !S.b && S.f === null && !q; if (l.mini !== mini) { l.mini = mini; l.w = 0; } }
      else if (l.k === 'w') { const on = S.sel?.z === l.id; l.show = on || !S.sel && (q ? q.has(l.id) && (S.f === null || S.f === l.f || !(l.id in MID)) : S.b === l.b && S.f === l.f); l.s.classList.toggle('on', on); l.pr = 4; }
      else if (l.k === 'e') l.show = S.b === l.b && S.f === l.f;
      else l.show = l.k === 'b' ? !S.b || S.b === 'um' : S.f === null && !q && !S.b;
      if (l.k === 'b') l.pr = 3; if (l.k === 's') l.pr = 0; if (l.k === 'e') l.pr = l.t[0] !== '↓' ? .6 : .5;
    }
    L.sort((a, b) => b.pr - a.pr);
    kick();
  };
  function labels() {
    let late = false;
    if (me.visible) { const v = me.position.clone().project(cam); dot.style.transform = `translate(${((v.x + 1) / 2 * W - 11).toFixed(1)}px,${((1 - v.y) / 2 * F - 11).toFixed(1)}px)`; }
    // Platz für die Knöpfe freihalten
    const used = [[8, H - 66, 58], [8, H - 40, 58], ...S.b === 'um' ? [] : Array.from({ length: Math.ceil($('fl').childElementCount * 42 / 26) + 1 }, (_, i) => [W - 60, H - 52 - i * 26, 56])], right = 4, col = S.b === 'um' ? right : 62 /* Stockwahl am rechten Rand */, taken = [], dots = [];
    if (me.visible) { const v = me.position.clone().project(cam); dots.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * F]); }
    for (const p of pals) {
      const v = p.v.clone().project(cam), here = (!S.b || p.b === S.b) && (S.f === null || p.f === S.f), t = here && S.f !== null ? p.name : `${p.name} · ${p.at}`, em = p.s.lastChild;
      if (em.textContent !== t) { em.textContent = t; p.w = 0; }
      let x = (v.x + 1) / 2 * W; const y = (1 - v.y) / 2 * F, on = named.has(p.id);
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
    // Treffpunkte haben Vorrang vor den Ortsnamen. Stehen mehrere am selben Ort, rücken sie nach oben
    const set = [];
    for (const p of pins) {
      const v = (p.at ? p.at.v : p.v).clone().project(cam), here = (!S.b || p.b === S.b) && (S.f === null || p.f === S.f), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * F - (p.at?.show && !p.at.s.classList.contains('mini') ? 21 : 12);
      // Serien sind nur ein Punkt, bis man sie antippt oder verschiebt
      const dot = !!p.day && !p.big && !opened.has(p.id); if (p.dot !== dot) { p.dot = dot; p.w = 0; p.s.classList.toggle('dot', dot); }
      const w = p.w || (p.w = p.s.offsetWidth), h = dot ? 14 : p.day ? 26 : 46, left = dot ? x - 7 : Math.max(4, Math.min(W - w - col, x - w / 2)); let top = dot ? y - 7 : y - h - 14, on = false;
      p.up = !S.q && !S.cat && (here || !S.b) && x > 6 && x < W - 6 && y > 20 && y < H - 6 && v.z < 1;
      if (p.up && !dot) for (let q; (q = set.find(r => left < r[0] + r[2] + 4 && r[0] < left + w + 4 && top < r[1] + r[4] + 4 && r[1] < top + h + 4));) { top = q[1] - h - 8; on = Math.abs(q[3] - x) < 2; }
      p.up &&= top > -h / 2; if (p.up && !dot) { top = Math.max(4, top); set.push([left, top, w, x, h]); used.push([left, top, w], [left, top + h - 26, w]); }
      p.box = [left, top, w, h]; p.tip = [x, y]; p.s.style.zIndex = dot ? 0 : 40 - pins.indexOf(p); // Stiele der oberen Schilder laufen hinter den unteren durch
      p.s.style.visibility = p.up ? 'visible' : 'hidden'; p.s.style.opacity = here ? 1 : .6;
      p.s.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
      p.s.style.setProperty('--x', `${Math.max(12, Math.min(w - 12, x - left)).toFixed(1)}px`); p.s.style.setProperty('--h', `${on ? 8 : Math.max(0, y - top - h).toFixed(1)}px`); p.s.classList.toggle('on2', on);
    }
    for (const l of L) {
      let vis = l.show;
      if (l.k === 'w') { // Toiletten: kleines Zeichen, immer genau an seiner Stelle. Auf einem Stock weichen ihm die anderen Schilder, sonst dürfen sie sich überdecken
        const v = l.v.clone().project(cam), x = (v.x + 1) / 2 * W - 13, y = (1 - v.y) / 2 * F - 11;
        vis &&= v.z < 1 && x > 0 && x < W - 26 && y > 0 && y < H - 26;
        if (vis) { l.x2 = x + 13; l.y2 = y + 11; if (S.f !== null) used.push([x, y - 2, 26]); l.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
        l.up = vis; l.s.style.visibility = vis ? 'visible' : 'hidden'; continue;
      }
      if (vis && l.k === 'e') { // Rolltreppen: auf der Fläche, sonst daneben, wo Platz ist
        const v = l.v.clone().project(cam), w = l.w || (l.w = l.s.offsetWidth), ax = (v.x + 1) / 2 * W - w / 2, ay = (1 - v.y) / 2 * F - 13;
        const free = ([dx, dy], pad) => { const x = ax + dx, y = ay + dy; return x > 4 && x + w < W - right && y > 0 && y < H - 26 && !used.some(r => x < r[0] + r[2] + 2 + pad && r[0] < x + w + 2 + pad && y < r[1] + 26 + pad && r[1] < y + 26 + pad); };
        if (!(l.up && l.at && free(l.at, 0))) l.at = v.z < 1 && [[0, 0], [0, -26], [0, 26], [44, 0], [-44, 0], [44, -26], [-44, -26], [44, 26], [-44, 26], [84, 0], [-84, 0], [84, -26], [-84, -26], [84, 26], [-84, 26]].slice(0, l.id ? 5 : 15).find(q => free(q, l.up ? 4 : 0));
        vis = !!l.at;
        if (vis) { const x = ax + l.at[0], y = ay + l.at[1]; l.x2 = x + w / 2; l.y2 = y + 13; used.push([x, y, w]); l.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      } else if (vis && S.b === 'um' && l.k === 'z') { // Läden liegen eng beieinander: Name neben dem Block, side in NEAR sagt, wo zuerst
        const v = new THREE.Vector3(l.v.x, 3, l.v.z - 8).project(cam), w = l.w || (l.w = l.s.offsetWidth), ax = (v.x + 1) / 2 * W - w / 2, ay = (1 - v.y) / 2 * F - 13, d = w / 2 + 11;
        const free = ([dx, dy], pad) => { const x = ax + dx, y = ay + dy; return x > 4 && x + w < W - right && y > 0 && y < H - 26 && !used.some(r => x < r[0] + r[2] + 2 + pad && r[0] < x + w + 2 + pad && y < r[1] + 26 + pad && r[1] < y + 26 + pad); };
        const at = [...(NEAR[l.z.id].side === 'u' ? [[0, 26], [d, 26]] : NEAR[l.z.id].side === 'r' ? [[d, 0], [d, -12]] : []), [-d, 0], [d, 0], [-d, 12], [d, -12], [d, 12], [-d, -12], [0, 26], [0, -26], [d, -26], [d, 26], [0, 0]], o = l.up && l.oi >= 0 && free(at[l.oi], 0) ? l.oi : -1, i = v.z < 1 ? at.findIndex((q, i) => i === o || free(q, 8)) : -1;
        l.oi = i >= 0 ? i : at.findIndex(q => free(q, 0)); l.at = v.z < 1 && at[l.oi];
        vis = !!l.at;
        if (vis) { const x = ax + l.at[0], y = ay + l.at[1]; l.x2 = x + w / 2; l.y2 = y + 13; l.o = 0; l.e = 0; used.push([x, y, w]); l.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      } else if (vis) {
        const v = l.v.clone().project(cam), w = l.w || (l.w = l.s.offsetWidth), h = 26;
        // Das Label deckt immer seinen Ort. Am Rand rückt es nur so weit, dass es ihn noch berührt; ist der Ort nicht im Bild, verschwindet es.
        const ax = (v.x + 1) / 2 * W, y0 = (1 - v.y) / 2 * F - h / 2, mid = ax - w / 2, far = Math.max(0, w / 2 - 14);
        const x = Math.max(mid - far, Math.min(mid + far, Math.max(4, Math.min(W - w - right, mid))));
        // Bei Überlappung etwas nach oben oder unten ausweichen, solange nur ein Stock gezeigt wird. Ein einmal
        // gewählter Platz bleibt, bis die Mitte deutlich frei ist, damit nichts hin und her springt.
        const free = (o, pad) => { const y = y0 + o; return y > 0 && y < H - h && !used.some(r => x < r[0] + r[2] + 2 + pad && r[0] < x + w + 2 + pad && y < r[1] + h + pad && r[1] < y + h + pad); };
        // Lieber nicht unter den Punkt einer Person
        const clear = o => !dots.some(d => d[0] > x - 9 && d[0] < x + w + 9 && d[1] > y0 + o - 9 && d[1] < y0 + o + h + 9);
        const o = ax < 6 || ax > W - 6 || y0 + h / 2 < 6 || y0 + h / 2 > H - 16 || v.z > 1 ? undefined : S.f === null && S.b !== 'um' ? (free(0, l.up ? 0 : 4) ? 0 : undefined) : l.up && l.o && !free(0, 8) && free(l.o, 0) ? l.o : ([0, 28, -28].find(o => free(o, 0) && clear(o)) ?? [0, 28, -28].find(o => free(o, 0)));
        if (o !== undefined) { l.o = o; l.e = l.up ? l.e + (o - l.e) * .3 : o; if (Math.abs(o - l.e) < .5) l.e = o; else late = true; }
        const y = o === undefined ? undefined : y0 + l.e;
        vis = y !== undefined;
        if (vis) { l.x2 = x + w / 2; l.y2 = y + 13; used.push([x, y, w]); l.s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      }
      l.up = vis; l.s.style.visibility = vis ? 'visible' : 'hidden';
    }
    return late;
  }
  // Zeit statt Bilder zählen, damit es bei 30, 60 und 120 Bildern pro Sekunde gleich läuft
  let then = 0, slow = 0, ratio = Math.min(devicePixelRatio || 1, 2);
  const vel = { yaw: 0, pitch: 0, x: 0, z: 0 };
  function tick(now) {
    raf = 0; if (S.view !== 'karte' && S.view !== 'gruppe') return; // Karte nicht zu sehen
    const gap = now - then, dt = Math.max(1, Math.min(50, gap)) / 1000, run = gap < 120; then = now;
    // Kommt das Handy nicht nach, etwas weniger fein zeichnen
    if (run && ratio > 1.25) { slow = Math.max(0, slow + (gap > 40 ? 1 : -.5)); if (slow > 12) { slow = 0; ratio = Math.max(1.25, ratio - .4); gl.setPixelRatio(ratio); } }
    // Nach dem Loslassen gleitet die Karte aus
    if (!pt.size) {
      const f = Math.exp(-dt * 5);
      if (Math.abs(vel.yaw) + Math.abs(vel.pitch) + (Math.abs(vel.x) + Math.abs(vel.z)) * .01 > .02) { g.yaw += vel.yaw * dt; g.pitch += vel.pitch * dt; g.t.x += vel.x * dt; g.t.z += vel.z * dt; lim(); for (const a in vel) vel[a] *= f; }
      else still();
    }
    // Unter dem Finger folgt die Kamera fast direkt, sonst weich
    const k = calm ? 1 : 1 - Math.exp(-dt * 10), kc = calm ? 1 : own ? 1 - Math.exp(-dt * 38) : k; let mv = 0, sh = 0;
    for (const a of ['yaw', 'pitch', 'd']) { const e = g[a] - c[a]; c[a] += e * kc; mv += Math.abs(e) * (a === 'd' ? 1 : 20); }
    mv += c.t.distanceTo(g.t); c.t.lerp(g.t, kc);
    for (const p of parts) {
      const e = p.to - p.op, u = p.upTo - p.up; if (!e && !u && p.set) continue;
      const m = Math.abs(e) + Math.abs(u); mv += m; sh += m; p.set = m < .004;
      if (p.set) { p.op = p.to; p.up = p.upTo; } else { p.op += e * k; p.up += u * k; }
      p.o.position.y = p.y + p.up; p.m.material.opacity = p.op; p.m.material.depthWrite = p.m.castShadow = p.op > .5; p.o.visible = p.op > .035;
    }
    if (sh) gl.shadowMap.needsUpdate = true;
    place(c); gl.render(sc, cam); const late = labels();
    if (late || mv > .02 || vel.yaw || vel.pitch || vel.x || vel.z) kick();
  }
  // Der untere Bereich verdeckt mehr oder weniger: Ausschnitt anpassen, ohne die Zeichenfläche neu anzulegen
  cover = () => {
    const h = Math.max(60, F - under); if (!W || F < 2 || Math.abs(h - H) < .1) return;
    H = h; cut(); { const y = Math.max(0, F - H - 60); gl.setScissor(0, y, W, F - y); }
    if (own) { kick(); return; }
    const o = { ...g, t: g.t.clone() }; frame();
    // Gleiche Blickrichtung: Abstand direkt mitnehmen, damit nichts nachschwingt
    if (Math.abs(o.yaw - g.yaw) + Math.abs(o.pitch - g.pitch) < .001) { c.d *= g.d / o.d; c.t.add(g.t).sub(o.t); }
  };
  const size = () => { const w = view.clientWidth, f = view.clientHeight; if (!w || !f || (w === W && f === F)) return; W = w; F = f; H = Math.max(60, F - under); gl.setSize(W, F, false); gl.setScissorTest(true); { const y = Math.max(0, F - H - 60); gl.setScissor(0, y, W, F - y); } cv.style.width = W + 'px'; cv.style.height = F + 'px'; cut(); frame(); };
  const ro = new ResizeObserver(size); ro.observe(view);
  document.fonts?.ready.then(() => { L.forEach(l => l.w = 0); kick(); });

  // Treffpunkt verschieben: Schild lang drücken, dann ziehen. Es schwebt über dem Finger, damit man die Stelle sieht
  const LIFT = 38, ray = new THREE.Raycaster(), soil = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let hold = 0, slack = 6;
  const drop = () => { clearTimeout(hold); hold = 0; };
  const pinAt = (x, y) => { const r = cv.getBoundingClientRect(), tx = x - r.left, ty = y - r.top; return pins.findLast(p => p.up && ((tx > p.box[0] - 6 && tx < p.box[0] + p.box[2] + 6 && ty > p.box[1] - 6 && ty < p.box[1] + p.box[3] + 8) || Math.hypot(tx - p.tip[0], ty - p.tip[1]) < 20)); };
  function under3D(x, y) {
    const r = cv.getBoundingClientRect(), sx = Math.max(8, Math.min(W - 8, x - r.left)), sy = Math.max(8, Math.min(H - 8, y - r.top - LIFT));
    ray.setFromCamera(new THREE.Vector2(sx / r.width * 2 - 1, 1 - sy / r.height * 2), cam);
    const um = S.b === 'um', hits = ray.intersectObjects(parts.filter(p => p.b !== 'x' && !p.e && (um || p.b !== 'um') && (um || !S.b || p.b === S.b) && (um || S.f === null || p.f === S.f)).map(p => p.m)), top = hits[0]?.object.userData;
    if (top) {
      if (um && top.b !== 'um') return null;
      // Im selben Gebäude bleibt der Stock, sonst gilt der oberste, den man sieht
      const h = [drag.from, drag.p].map(o => o.b === top.b && hits.find(h => h.object.userData.b === o.b && h.object.userData.f === o.f)).find(Boolean) || hits[0], u = h.object.userData;
      return { b: u.b, f: u.f, x: h.point.x, y: h.point.z, zone: u.zone || '' };
    }
    if ((S.b && !um) || (S.f !== null && !um)) return null;
    const q = ray.ray.intersectPlane(soil, new THREE.Vector3()), n = um ? 320 : 75;
    return q && Math.abs(q.x - 55) < n && Math.abs(q.z - 72) < n + 15 ? { b: 'um', f: 0, x: q.x, y: q.z, zone: '' } : null;
  }
  function aim(x, y) {
    const o = under3D(x, y), p = drag.p, say = t => { if (p.s.lastChild.textContent !== t) { p.s.lastChild.textContent = t; p.w = 0; kick(); } };
    if (!o) return say(S.b && S.b !== 'um' ? `Nur in ${S.f === null ? BLD[S.b] : spotName(S.b, S.f)}` : 'Hier geht es nicht');
    drag.to = o; p.at = null; p.b = o.b; p.f = o.f; p.v = new THREE.Vector3(o.x, yOf(o.f, o.b) + TH + 1, o.y);
    const n = P.find(p => p.z === o.zone)?.name, t = o.b === 'um' ? n || 'Draussen' : n ? `${n} · ${FL(o.f)}` : spotName(o.b, o.f);
    say(t); kick();
  }
  function lift(p, x, y) {
    hold = 0; p = pins.find(q => q.id === p.id); if (!p) return; /* während des Drückens neu gezeichnet */ still(); moved = 99; p.big = true;
    if (!p.mv) { p.s.lastChild.textContent = `Nur ${p.by} kann das verschieben`; p.w = 0; kick(); setTimeout(() => showMeets(lastMeets), 2500); return; }
    try { navigator.vibrate?.(15); } catch {}
    drag = { p, from: { b: p.b, f: p.f }, to: null, x, y }; p.s.classList.add('lift'); p.s.lastChild.textContent = 'Zieh mich an den neuen Ort'; p.w = 0; kick();
  }

  // Drehen, zoomen, antippen
  const pt = new Map(); let moved = 0, two = null, seen = 0, fresh = false;
  // Eine laufende Fahrt endet dort, wo der Finger sie anhält
  const take = () => { own = true; if (!fresh) return; fresh = false; g.yaw = c.yaw; g.pitch = c.pitch; g.d = c.d; g.t.copy(c.t); const t = g.t, q = memo[S.b + S.f + (S.b === 'um' ? S.sel && S.sel.z : '')] || [], X = q.map(p => p.x), Z = q.map(p => p.z); room = [Math.min(t.x, ...X), Math.max(t.x, ...X), Math.min(t.z, ...Z), Math.max(t.z, ...Z)]; };
  // Die Bildmitte bleibt über dem gezeigten Teil, sonst schiebt man die Karte ganz weg
  let room = [4, 106, 10, 135];
  const still = () => { vel.yaw = vel.pitch = vel.x = vel.z = 0; };
  const lim = () => { g.pitch = Math.max(.15, Math.min(1.5, g.pitch)); g.d = Math.max(35, Math.min(1400, g.d)); g.t.x = Math.max(room[0], Math.min(room[1], g.t.x)); g.t.z = Math.max(room[2], Math.min(room[3], g.t.z)); };
  // Tempo der letzten Bewegungen, geglättet
  const push = (o, now) => { const dt = Math.max(4, now - seen) / 1000, w = Math.min(1, dt * 25); seen = now; for (const a in vel) vel[a] += ((o[a] || 0) / dt - vel[a]) * w; };
  // Zwei Finger: Mitte, Abstand und Winkel
  const pair = () => { const [a, b] = [...pt.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, n: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  cv.oncontextmenu = e => e.preventDefault(); // langer Druck auf Android
  cv.onpointerdown = e => {
    if (pt.size > 1 || drag) return;
    cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 1) { moved = 0; fresh = true; }
    still(); seen = e.timeStamp; two = pt.size === 2 ? pair() : null;
    drop(); const p = pt.size === 1 && e.button === 0 && pinAt(e.clientX, e.clientY); slack = p ? 14 : 6;
    if (p) hold = setTimeout(() => lift(p, ...(pt.get(e.pointerId) || [e.clientX, e.clientY])), 420);
  };
  cv.onpointermove = e => {
    const o = pt.get(e.pointerId); if (!o) return;
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; if (!dx && !dy) return;
    pt.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (drag) { if (drag.to || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) aim(e.clientX, e.clientY); return; }
    if (pt.size === 1) {
      if (moved <= slack) return; drop();
      take(); const p = g.pitch; g.yaw -= dx * .0075; g.pitch += dy * .006; lim(); push({ yaw: -dx * .0075, pitch: g.pitch - p }, e.timeStamp);
    } else {
      // Die Karte bleibt unter den Fingern: verschieben, zoomen und drehen zusammen
      take(); const q = pair(), s = 2 * g.d * Math.tan(cam.fov * Math.PI / 360) / H, mx = (q.x - two.x) * s, my = (q.y - two.y) * s / Math.max(.45, Math.sin(g.pitch));
      const x = -mx * Math.cos(g.yaw) - my * Math.sin(g.yaw), z = mx * Math.sin(g.yaw) - my * Math.cos(g.yaw);
      moved = 99; g.t.x += x; g.t.z += z; g.d *= two.n / q.n; g.yaw += Math.atan2(Math.sin(q.a - two.a), Math.cos(q.a - two.a)); two = q; lim(); push({ x, z }, e.timeStamp);
    }
    kick();
  };
  const end = e => {
    if (!pt.delete(e.pointerId)) return; two = null; drop();
    if (drag) {
      const { p, to } = drag; drag = null; still();
      if (to && e.type === 'pointerup') dispatchEvent(new CustomEvent('pinmove', { detail: { id: p.id, ...to } }));
      showMeets(lastMeets); return;
    }
    // Finger vor dem Loslassen angehalten oder zweiter Finger noch auf der Karte: nicht gleiten
    if (calm || pt.size || moved <= slack || e.timeStamp - seen > 60) still(); else kick();
    if (e.type !== 'pointerup' || moved > slack || pt.size) return;
    const r = cv.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top;
    const pin = pins.find(p => p.up && !p.dot && tx > p.box[0] - 4 && tx < p.box[0] + p.box[2] + 4 && ty > p.box[1] - 4 && ty < p.box[1] + p.box[3] + 8);
    if (pin) { dispatchEvent(new CustomEvent('pin', { detail: pin.id })); return; }
    // Dann die Leute: Antippen zeigt den Namen, bei mehreren an derselben Stelle alle
    const near = pals.filter(p => p.up).map(p => [Math.hypot(p.x2 - tx, p.y2 - ty), p]).sort((a, b) => a[0] - b[0])[0];
    // Punkte der Serien ebenso: Antippen zeigt Name und Zeit, der nächste Tipp darauf öffnet den Treffpunkt
    const dot = pins.filter(p => p.up && p.dot).map(p => [Math.hypot(p.tip[0] - tx, p.tip[1] - ty), p]).sort((a, b) => a[0] - b[0])[0];
    if (dot && dot[0] < 22 && !(near && near[0] <= dot[0])) {
      const o = dot[1]; opened = new Set(pins.filter(p => p.up && p.dot && Math.hypot(p.tip[0] - o.tip[0], p.tip[1] - o.tip[1]) < 12).map(p => p.id)); kick(); return;
    }
    if (near && near[0] < 22) {
      const o = near[1]; named = named.has(o.id) ? new Set() : new Set(pals.filter(p => p.up && Math.hypot(p.x2 - o.x2, p.y2 - o.y2) < 16).map(p => p.id)); kick(); return;
    }
    if (named.size || opened.size) { named = new Set(); opened = new Set(); kick(); }
    const wc = L.filter(l => l.up && (l.k === 'w' ? Math.abs(tx - l.x2) < 17 && Math.abs(ty - l.y2) < 17 : l.k === 'e' && l.id && Math.abs(tx - l.x2) < l.w / 2 + 4 && Math.abs(ty - l.y2) < 17)).sort((a, b) => Math.hypot(tx - a.x2, ty - a.y2) - Math.hypot(tx - b.x2, ty - b.y2))[0]; if (wc) return select(P.find(p => p.z === wc.id));
    const shop = L.find(l => l.up && l.k === 'z' && l.z.b === 'um' && Math.abs(tx - l.x2) < l.w / 2 + 6 && Math.abs(ty - l.y2) < 22); if (shop) return select(P.find(p => p.z === shop.z.id));
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    const h = ray.intersectObjects(parts.filter(p => p.to > .3 && p.b !== 'x' && !p.e && (p.zone || !S.b)).map(p => p.m))[0]; if (!h) return;
    const u = h.object.userData;
    if (u.zone && (S.b || S.f !== null || S.q || S.cat)) select((S.cat || S.q) && hits().find(p => p.z === u.zone) || P.find(p => p.z === u.zone));
    else if (!S.b) { S.b = u.b; draw(); frame(); }
  };
  cv.onpointerup = cv.onpointercancel = end;
  cv.addEventListener('wheel', e => { e.preventDefault(); own = true; g.d *= Math.exp(e.deltaY * .001); lim(); kick(); }, { passive: false });
  cv.onkeydown = e => { const k = { ArrowLeft: ['yaw', .15], ArrowRight: ['yaw', -.15], ArrowUp: ['pitch', .1], ArrowDown: ['pitch', -.1] }[e.key]; if (k) g[k[0]] += k[1]; else if (e.key === '+') g.d *= .88; else if (e.key === '-') g.d *= 1.14; else return; own = true; e.preventDefault(); lim(); kick(); };
  paint(); size();
  Object.assign(c, { yaw: calm ? g.yaw : g.yaw - .5, pitch: g.pitch, d: g.d * (calm ? 1 : 1.15) }); c.t.copy(g.t); kick();
}
