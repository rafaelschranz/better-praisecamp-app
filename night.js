// Verstecktes Ü18-Panel in den Einstellungen: siebenmal auf den Titel tippen. Keine echte Alterskontrolle, darum steht hier nur,
// was ohnehin öffentlich ist (Lounge, Nachtruhe, Öffnungszeiten), dazu Aussehen und Spielerei. Alles bleibt auf diesem Gerät.
const NIGHT = (() => {
  const KEY = 'better-praisecamp-ue18', box = $('ue'), root = document.documentElement;
  let D = {}, taps = [], asking = false, hint = '', q = -1; try { D = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch {} };
  // Nachtruhe Ü18 nach dem offiziellen Programm: 00:15, in den Nächten auf den 28. bis 31.
  const NIGHTS = [28, 29, 30, 31], AT = 15, LOUNGE = P.find(p => p.name === 'Ü18-Lounge');
  const ASK = ['Wofür bist du heute dankbar?', 'Welcher Moment am Camp ist dir bis jetzt am meisten geblieben?', 'Was gibt dir Hoffnung, wenn es schwierig wird?', 'Welchen Rat hättest du mit 14 gebraucht?', 'Wer hat deinen Glauben am stärksten geprägt?', 'Was würdest du tun, wenn du keine Angst hättest?', 'Welche Frage würdest du Gott gerne direkt stellen?', 'Was möchtest du im neuen Jahr loslassen?', 'Was soll in einem Jahr anders sein?', 'Wann hast du zuletzt deine Meinung geändert?', 'Welches Lied beschreibt dein Jahr?', 'Was wissen die wenigsten hier über dich?', 'Worüber hast du zuletzt Tränen gelacht?', 'Welche Gewohnheit tut dir richtig gut?', 'Wofür können wir für dich beten?', 'Welche Begegnung hat dich dieses Jahr überrascht?', 'Was heisst für dich «unerschütterlich»?', 'Wann fühlst du dich am meisten zu Hause?', 'Welche kleine Sache macht dich sofort glücklich?', 'Was würdest du mit einem freien Jahr machen?'];

  // Pub gleich bei der Halle, nur hier und nicht auf der Karte. Zeiten: finde-offen.ch und bajour.ch, geprüft am 29.12.2026
  const PUB = { name: 'The Pub', to: 'Clarastrasse 56, 4058 Basel', way: 'rund 100 m neben Halle 1' };
  const pub = n => n.day > 30 ? 'Zeiten an Silvester und Neujahr nicht bestätigt' : 'Normalerweise bis 00:00 offen';

  const looks = () => { root.classList.toggle('gold', !!(D.on && D.gold)); root.classList.toggle('disco', !!(D.on && D.disco)); };
  const flip = (k, t, x) => `<button class="sw" role="switch" aria-checked="${!!D[k]}" data-ue="${k}"><span><b>${t}</b><small>${esc(x)}</small></span><u></u></button>`;
  const left = m => m < 60 ? `in ${m} Min.` : `in ${Math.floor(m / 60)} Std.${m % 60 ? ` ${m % 60} Min.` : ''}`;
  function bed() { // Minuten bis zur nächsten Nachtruhe
    const n = now(), d = NIGHTS.find(d => d > n.day || (d === n.day && AT > n.m)); if (d === undefined) return 'Keine Nachtruhe mehr im Programm';
    if (NIGHTS.includes(n.day) && n.m >= AT && n.m < 360) return 'Es ist Nachtruhe';
    return `Um 00:15, ${left((d - n.day) * 1440 + AT - n.m)}`;
  }
  // Heute nach 22 Uhr noch offen, ohne Hilfe, Staff und Schlafplätze
  function late() {
    const n = now();
    return P.filter(p => ['food', 'akt', 'nah', 'gebet'].includes(p.cat) && p !== LOUNGE).map(p => [p, p.hours.find(h => h[0] === n.day && n.m < min(h[2]) && (min(h[2]) > 1320 || (n.m < 360 && min(h[1]) <= n.m)))]).filter(x => x[1]).sort((a, b) => min(b[1][2]) - min(a[1][2]));
  }
  function html() {
    if (asking) return '<h2>Ü18</h2><div class="bx"><p class="tx">Bist du 18 oder älter?</p><div class="bts"><button class="bt" data-ue="yes">Ja, freischalten</button><button class="bt q" data-ue="no">Nein</button></div></div>';
    if (!D.on) return hint ? `<p class="tx" role="status">${hint}</p>` : '';
    const n = now(), st = status(LOUNGE), gig = EVENTS.find(e => e[4] === 'sf' && e[0] === n.day && n.m < evEnd(e)), l = late();
    const go = (p, x) => `<button class="sw" data-ue="go" data-to="${p.slug}"><span><b>${esc(p.name)}</b><small>${esc(x)}</small></span></button>`;
    return `<h2>Ü18</h2><div class="bx">${go(LOUNGE, [spotName('ccb', 3), st?.txt, gig && `${gig[1]} ${gig[3]}`].filter(Boolean).join(' · '))}
<div class="sw"><span><b>Nachtruhe Ü18</b><small>${bed()}</small></span></div>
${flip('bed', 'Vor der Nachtruhe erinnern', !D.bed ? 'Meldung um 00:05' : PUSH.on ? 'Du bekommst um 00:05 eine Meldung' : 'Schalte dafür oben «Meldungen» ein')}
${flip('hide', 'Nachts unsichtbar', 'Die Gruppe sieht von 22:00 bis 07:00 nicht, wo du bist')}
${flip('gold', 'Nachtlook', 'Schwarz und Gold statt Grün')}
${flip('disco', 'Disco', 'Bunte Lichter auf der Karte, braucht mehr Akku')}</div>
${RAIN.html()}
<h2>Heute nach 22 Uhr offen</h2><div class="bx">${l.length ? l.map(([p, h]) => go(p, `${min(h[1]) > n.m ? h[1] + ' ' : ''}bis ${h[2] === '24:00' ? '00:00' : h[2]} · ${Z[p.z].b === 'um' ? 'Umgebung' : spotName(Z[p.z].b, Z[p.z].f)}`)).join('') : '<p class="tx">Heute ist nichts mehr offen.</p>'}</div>
<h2>Pub bei der Halle</h2><div class="bx"><a class="sw" href="https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${encodeURIComponent(PUB.name + ', ' + PUB.to)}" target="_blank" rel="noopener noreferrer"><span><b>${PUB.name}</b><small>Clarastrasse 56 · ${PUB.way}<br>${pub(n)}</small></span></a></div>
<h2>Frage für die Runde</h2><div class="bx"><p class="ueq" role="status">${ASK[q]}</p><div class="bts"><button class="bt" data-ue="ask">Nächste Frage</button></div></div>
<div class="bts"><button class="bt q" data-ue="off">Ü18 wieder verstecken</button></div>`;
  }
  function draw() {
    if (S.view !== 'einstellungen') return; if (q < 0) q = Math.floor(Math.random() * ASK.length);
    const h = html(); if (box.dataset.h === h) return; const f = document.activeElement?.dataset?.ue; box.innerHTML = h; box.dataset.h = h; if (f && box.isConnected) box.querySelector(`[data-ue="${f}"]`)?.focus({ preventScroll: true });
  }
  const show = () => { draw(); box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

  document.querySelector('h1').addEventListener('click', () => {
    if (S.view !== 'einstellungen' || asking) return; if (D.on) return show();
    const t = Date.now(); taps = [...taps.filter(x => t - x < 4000), t]; if (taps.length < 7) return;
    taps = []; asking = true; show();
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-ue]'), k = b?.dataset.ue; if (!k) return;
    if (k === 'kopf') return RAIN.pick(); if (k === 'nass') return RAIN.test(); if (k.startsWith('regen:')) return RAIN.send(k.slice(6));
    if (k === 'go') return select(P.find(p => p.slug === b.dataset.to));
    if (k === 'ask') q = (q + 1 + Math.floor(Math.random() * (ASK.length - 1))) % ASK.length;
    else if (k === 'yes' || k === 'no') { asking = false; if (k === 'yes') D.on = 1; else hint = 'Kein Problem, bis dann.'; }
    else if (k === 'off') D = {};
    else D[k] = D[k] ? 0 : 1;
    if (k !== 'ask') { save(); looks(); dispatchEvent(new Event('night')); }
    draw(); if (k === 'yes') show();
  });
  for (const e of ['view', 'push', 'regen']) addEventListener(e, () => { if (e === 'view' && S.view !== 'einstellungen') { asking = false; hint = ''; } draw(); });
  setInterval(() => { if (!document.hidden) draw(); }, 20000);
  looks(); draw();
  // Für push.js: im gleichen Format wie die gewählten Angebote
  return { beds: () => D.on && D.bed ? NIGHTS.map(d => ({ k: 'ue' + d, d, a: '00:15', t: 'Nachtruhe Ü18' })) : [] };
})();
dispatchEvent(new Event('night'));
