// Bereich "Programm": was gerade läuft, dazu das Programm nach Tagen. Antippen zeigt Ort, Angebote und Notiz.
// Funktionsweise nach dem Countdown auf praisecamp.wnw.li.
(() => {
  const el = id => document.getElementById(id), TZ = 'Europe/Zurich', KEY = 'better-praisecamp-notes';
  const safe = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const at = s => +new Date(s + ':00+01:00');
  const EV = COUNTDOWN_EVENTS.map(e => ({ ...e, a: at(e.s), b: e.e ? at(e.e) : 0 })).sort((x, y) => x.a - y.a);
  const START = EV[0].a, END = (EV.find(e => e.ende) || EV[EV.length - 1]).a;
  // Notizen: { id: { n: Text, t: Titel, s: Beginn } }
  let notes = {}, open = '', more = '', state = '', chosen = 0, over = false, minute = 0;
  try { notes = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch {} };

  const two = n => String(n).padStart(2, '0');
  const parts = ms => { const s = Math.floor(Math.max(0, ms) / 1000); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; };
  const left = ms => { const p = parts(ms); return p.d ? `${p.d} T ${p.h} Std ${p.m} Min` : p.h ? `${p.h} Std ${p.m} Min` : `${p.m} Min ${p.s} Sek`; };
  const time = t => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const day = t => new Date(t).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  // Uhr im Kopf: unter einem Tag läuft sie sekundengenau
  const clock = ms => { const p = parts(ms); return p.d ? `${p.d} T ${p.h} Std` : p.h ? `${p.h}:${two(p.m)}:${two(p.s)}` : `${p.m}:${two(p.s)}`; };
  // Was nach Mitternacht läuft, gehört noch zum Abend davor
  const name = e => e.t.replace("SPEAKER'S HEART", 'Speaker’s Heart').replace(/ \((Zeit|Beginn) nicht angegeben\)/, '');
  const DAY1 = +new Date('2026-12-27T00:00+01:00'), dayOf = t => Math.max(0, Math.min(5, Math.floor((t - 5 * 36e5 - DAY1) / 864e5)));
  // Ort auf der Karte: fest nach Titel, sonst alle passenden Angebote aus dem Programm in data.js
  const SPOTS = [[/^(Plenum|PraiseCamp Opener|Silvesterprogramm|Konzert SOFYKA)/, 'plenum'], [/^Konzert Simon Miles|^Tageseinstieg|^Leitertag/, 'san-francisco'], [/^(Frühstück|Mittagessen|Abendessen)/, 'mahlzeiten'], [/^SPEAKER/, 'speaker-s-heart'], [/^Ü18 Lounge/, 'ue18-lounge'], [/^Morgensport/, 'sport'], [/^Staff Celebration/, 'staff-celebration'], [/^(Strasseneinsatz|Jesus-Marsch)/, 'treffpunkt-strasseneinsaetze-jesus-marsch']];
  const MANY = { 'Morgen Worship': x => x[5] === 'Morgen Worship', 'Selection Night': x => x[5].startsWith('Selection Night'), Konzerte: x => x[3].startsWith('Konzert') };
  const fixed = x => /^(Plenum|Morgensport|Strasseneinsatz|Jesus-Marsch|Speaker|Leitertag|Tageseinstieg|Staff|Konzert|Frühstück|Mittagessen|Abendessen)/.test(x[3]) || x[5] === 'Morgen Worship';
  for (const e of EV) {
    const s = SPOTS.find(([r]) => r.test(e.t)); e.at = s && P.find(p => p.slug === s[1]); e.all = [];
    const test = MANY[e.t] || (e.t.startsWith('Seminare') ? x => !fixed(x) : null);
    if (test) e.all = EVENTS.filter(x => { const t = at(`${x[0] === 32 ? '2027-01-01' : '2026-12-' + x[0]}T${x[1]}`); return t >= e.a && t < e.b && test(x); });
    // Kennungen für die Auswahl "Ich gehe hin" (plan.js)
    if (!e.all.length && PLAN.CHOICE.test(e.t)) e.pick = PLAN.add(e.s.startsWith('2027') ? 32 : +e.s.slice(8, 10), e.s.slice(11), e.e.slice(11), e.t, e.at?.slug);
    // Plenum und Kleingruppen sind für alle Pflicht und stehen immer in "Mein Tag"
    if (/^(Plenum|Kleingruppen)$/.test(e.t)) { e.must = PLAN.add(e.s.startsWith('2027') ? 32 : +e.s.slice(8, 10), e.s.slice(11), e.e.slice(11), e.t, e.at?.slug); PLAN.item(e.must).must = true; }
    // Thema und Leute stehen beim passenden Angebot in data.js, die Beschreibungen in info.js
    e.d = e.s.startsWith('2027') ? 32 : +e.s.slice(8, 10);
    const kind = { Plenum: 'Plenum:', 'PraiseCamp Opener': 'Opener:', "SPEAKER'S HEART": 'Speaker’s Heart' }[e.t], x = e.x = kind && EVENTS.find(x => x[0] === e.d && x[1] === e.s.slice(11) && x[3].startsWith(kind));
    e.th = x?.[3].includes(': ') ? x[3].split(': ').slice(1).join(': ').split(', danach')[0] : ''; e.who = x ? INFO.names(x) : '';
    if (e.at?.slug === 'mahlzeiten') { e.mn = menuList(e.d, e.s.slice(11)); e.th = MENU[`${e.d}|${e.s.slice(11)}`]?.t || ''; }
    // Am 31.12. folgt auf das Plenum das Silvester-Plenum
    if (e.t === 'Plenum' && e.d === 31) { e.who = e.who.replace(', Geru Furrer', ''); e.x = [...x.slice(0, 5), e.who]; }
    if (e.t.startsWith('Silvester')) { e.th = 'Silvester-Plenum'; e.who = 'Geru Furrer'; e.x = [e.d, '', '', 'Plenum', 'plenum', e.who]; }
    // Das Konzert in der Ü18-Lounge steht auch einzeln im Programm. Beides ist eine Auswahl
    if (e.t === 'Ü18 Lounge') { const c = EVENTS.filter(x => x[4] === 'sf' && x[3].startsWith('Konzert') && dayOf(at(`${x[0] === 32 ? '2027-01-01' : '2026-12-' + x[0]}T${x[1]}`)) === dayOf(e.a)); e.th = c.map(x => `${x[3]}, ${x[1]}`).join(''); if (c[0]) e.pick = PLAN.same(e.pick, PLAN.id(c[0][0], c[0][1], c[0][3])); }
  }
  const about = e => e.x ? INFO.of(e.x) : INFO.point(e.d, name(e).replace('Gruppenleiter', 'Gruppenleitende')) + (e.mn ? e.mn + MENU_NOTE : '');
  const PIN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>';
  const site = p => spotName(Z[p.z].b, Z[p.z].f);
  const key = x => PLAN.id(x[0], x[1], x[3]);
  // Zugeklappt: wer aus der Gruppe was gewählt hat
  const going = e => (e.pick ? [[e.pick, '']] : e.all.map(x => [key(x), x[3]])).map(([k, t]) => PLAN.crowd(k, t)).join('');
  const CHEV = on => `<svg class="ch" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${on ? 'M4 13l6-6 6 6' : 'M4 7l6 6 6-6'}"/></svg>`;
  const pin = (p, t) => `<button class="pin" data-go="${p.slug}">${PIN}<span>${safe(t)} auf der Karte</span></button>`;
  // Ein Angebot: antippen zeigt Beschreibung, Leute und Ort
  const offer = (e, x) => {
    const k = key(x), p = placeOf(x), on = more === k, who = INFO.names(x), room = x[5].includes(' · ') && who ? x[5].split(' · ')[0] : '';
    return `<div class="or"><button data-more="${k}" aria-expanded="${on}"><span><b>${safe(x[3])}${CHEV(on)}</b>${who ? `<small>${safe(who)}</small>` : ''}<small>${x[1] !== time(e.a) ? x[1] + ' · ' : ''}${Z[x[4]].name === 'Erdgeschoss' ? '' : safe(Z[x[4]].name) + ', '}${site(p)}</small>${PLAN.crowd(k)}${PLAN.clash(k)}</span></button>${PLAN.tick(k)}${on ? `<div class="ab">${INFO.of(x)}${pin(p, room || p.name)}</div>` : ''}</div>`;
  };
  const pick = e => `<div class="or"><div><b>Ich gehe hin</b>${PLAN.crowd(e.pick)}${PLAN.clash(e.pick)}</div>${PLAN.tick(e.pick)}</div>`;
  const typing = () => document.activeElement?.tagName === 'TEXTAREA';

  const running = now => EV.filter(e => e.b && now >= e.a && now < e.b);
  function tick() {
    const now = Date.now(), run = running(now), next = EV.find(e => e.a > now), key = EV.filter(e => (e.b || e.a) <= now).length + '|' + run.map(e => e.id);
    if (key !== state && !typing()) { state = key; render(); return; }
    if (Math.floor(now / 6e4) !== minute) paintMine();
    for (const t of el('cdHero').querySelectorAll('.tm')) t.textContent = clock(t.dataset.t - now);
  }
  function head(now) {
    const all = running(now), run = all[0], next = EV.find(e => e.a > now), e = run || next;
    if (!e) return '<div class="hero"><span><small>Programm</small><b>Alle Programmpunkte sind vorbei.</b></span></div>';
    // Läuft mehreres gleichzeitig: alles zeigen, zuerst, wo du hingehst, dann was zuerst aufhört
    if (all.length > 1) {
      const mine = e => PLAN.picked().filter(x => e.pick === x.k || e.all.some(y => key(y) === x.k));
      return `<div class="hero run"><small>Läuft jetzt</small>${all.map(e => [e, mine(e)]).sort((x, y) => (y[1].length || y[0].must ? 1 : 0) - (x[1].length || x[0].must ? 1 : 0) || x[0].b - y[0].b).map(([e, m]) => `<button data-jump="${e.id}"><span><b>${safe(name(e))}</b>${m.length ? `<small>${e.pick ? 'Du gehst hin' : `Du: ${safe(m.map(x => x.t).join(', '))}`}</small>` : e.who ? `<small>mit ${safe(e.who)}</small>` : ''}</span><span class="tr"><small>noch</small> <b class="tm" data-t="${e.b}">${clock(e.b - now)}</b></span></button>`).join('')}${next ? `<span class="nx">Danach ${time(next.a)} ${safe(name(next))}</span>` : ''}</div>`;
    }
    return `<button class="hero" data-jump="${e.id}"><span><small>${run ? 'Läuft jetzt' : now < START ? 'Erster Programmpunkt' : 'Als Nächstes'}</small><b>${safe(name(e))}</b>${e.who ? `<small>mit ${safe(e.who)}</small>` : ''}</span><span class="tr"><small>${run ? 'noch' : 'in'}</small><b class="tm" data-t="${run ? run.b : next.a}">${clock((run ? run.b : next.a) - now)}</b></span>${run && next ? `<span class="nx">Danach ${time(next.a)} ${safe(name(next))}</span>` : ''}</button>`;
  }
  function row(e, now) {
    const n = notes[e.id]?.n || '', on = open === e.id, live = e.b && now >= e.a && now < e.b;
    const sub = e.all.length ? `${e.all.length} Angebote` : e.at ? site(e.at) : '';
    return `<li class="ev${(e.b || e.a) <= now ? ' past' : ''}${live ? ' live' : ''}" data-id="${e.id}"><button class="er" data-open="${e.id}" aria-expanded="${on}"><time>${e.ca ? 'offen' : time(e.a)}</time><span><b>${safe(name(e))}</b>${e.th || e.who ? `<small class="th">${safe([e.th, e.who && 'mit ' + e.who].filter(Boolean).join(' · '))}</small>` : ''}${[live ? 'Läuft' : '', e.b ? 'bis ' + time(e.b) : '', sub].filter(Boolean).length ? `<small>${[live ? 'Läuft' : '', e.b ? 'bis ' + time(e.b) : '', sub].filter(Boolean).join(' · ')}</small>` : ''}${on ? '' : going(e)}${!on && n ? `<small class="nn">${safe(n)}</small>` : ''}</span>${CHEV(on)}</button>${on ? `<div class="bd"><div class="ab">${about(e)}${!e.all.length && e.at ? pin(e.at, e.at.name) : ''}</div>${e.pick ? pick(e) : ''}${e.all.map(x => offer(e, x)).join('')}<label class="nl">Deine Notiz zu «${safe(name(e))}»<textarea class="nt" rows="1" placeholder="Nur auf diesem Gerät">${safe(n)}</textarea></label></div>` : ''}</li>`;
  }
  // "Mein Tag": nur, was dich an diesem Tag angeht: gewählte Angebote, zugesagte Treffpunkte und Pflicht
  const MEET = 9e5, HOUR = 36e5;
  function myDay(d, now) {
    const a = [...new Map([...PLAN.picked(), ...PLAN.must(), ...TREFF.must()].map(x => [x.k, x])).values()].map(x => {
      const on = t => at(`${x.d === 32 ? '2027-01-01' : '2026-12-' + x.d}T${t}`), s = on(x.a), m = x.meet && TREFF.list().find(m => m.k === x.k), e = !m && EV.find(e => e.pick === x.k || e.must === x.k || e.all.some(y => key(y) === x.k)), p = P.find(p => p.slug === x.slug);
      let b = m ? s + MEET : x.b ? on(x.b) : s + HOUR; if (b < s) b += 864e5; // läuft über Mitternacht
      return { k: x.k, s, b, m, e, t: e && (e.pick || e.must) ? name(e) : x.t, must: x.must, w: m ? TREFF.where(m) : [x.b ? 'bis ' + x.b : '', e?.must && e.th, p && !x.t.includes(p.name) ? p.name : '', p ? site(p) : ''].filter(Boolean).join(' · ') };
    }).filter(x => dayOf(x.s) === d - 1).sort((x, y) => x.s - y.s || x.b - y.b);
    const today = d - 1 === dayOf(now), rest = today && !over ? a.filter(x => x.b > now) : a, next = today && rest.find(x => x.s > now);
    if (!a.length) return d - 1 < dayOf(now) ? '' : '<h2>Mein Tag</h2><p class="tx">Noch nichts gewählt. Tippe im Programm bei einem Angebot auf +, dann steht es hier.</p>';
    if (!rest.length) return '<h2>Mein Tag</h2><p class="tx">Für heute ist alles vorbei.</p>';
    return `<h2>Mein Tag</h2><ul>${rest.map(x => {
      const o = a.find(y => y !== x && a.indexOf(y) < a.indexOf(x) && y.b > x.s), n = Math.ceil((x.s - now) / 6e4), soon = x.s <= now && x.b > now ? 'Läuft' : x === next && n < 60 ? `in ${n} Min.` : x === next ? `in ${Math.floor(n / 60)} Std.${n % 60 ? ` ${n % 60} Min.` : ''}` : '';
      return `<li><button class="my" ${x.m ? `data-tr="go" data-id="${x.m.id}"` : `data-mine="${x.k}"`}><time>${time(x.s)}</time><span><b>${safe(x.t)}${x.must ? '<em class="qp">Pflicht</em>' : ''}</b>${soon || x.w ? `<small>${soon ? `<em>${soon}</em>${x.w ? ' · ' : ''}` : ''}${safe(x.w)}</small>` : ''}${o ? `<small class="cl2">Überschneidet sich mit ${safe(o.t)}</small>` : ''}</span></button></li>`;
    }).join('')}</ul>${a.some(x => !x.must) || d - 1 < dayOf(now) ? '' : '<p class="note">Tippe im Programm bei einem Angebot auf +, dann steht es auch hier.</p>'}`;
  }
  const paintMine = () => { const now = Date.now(); minute = Math.floor(now / 6e4); el('cdMine').innerHTML = myDay(chosen || dayOf(now) + 1, now); };
  function render() {
    const now = Date.now(), today = dayOf(now), d = chosen || today + 1, all = EV.filter(e => dayOf(e.a) === d - 1), done = d - 1 === today ? all.filter(e => (e.b || e.a) <= now) : [];
    el('cdDays').innerHTML = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr'].map((t, i) => `<button data-day="${i + 1}" aria-pressed="${i + 1 === d}" aria-label="${day(DAY1 + i * 864e5 + 432e5)}">${t}<small>${i < 5 ? 27 + i : 1}</small></button>`).join('');
    el('cdHero').innerHTML = d - 1 === today ? head(now) : ''; paintMine();
    el('cdNext').innerHTML = (done.length ? `<li><button class="ov" data-over aria-expanded="${over}">${over ? 'Vergangenes ausblenden' : `${done.length} vergangene anzeigen`}</button></li>` : '') + [...all.filter(e => over || !done.includes(e)).map(e => [e.a, row(e, now)]), ...TREFF.list().filter(m => dayOf(m.at) === d - 1).map(m => [m.at, `<li class="ev trl">${TREFF.card(m, true)}</li>`])].sort((x, y) => x[0] - y[0]).map(x => x[1]).join('');
    el('cdEnd').textContent = now >= START && now < END ? `Noch ${left(END - now)} bis zum Lagerende.` : '';
    // Notizen zu Punkten, die es im Programm nicht mehr gibt
    const old = Object.keys(notes).filter(id => !EV.some(e => e.id === id));
    el('cdOld').innerHTML = old.length ? `<h2>Frühere Notizen</h2><ul>${old.map(id => `<li class="ev" data-id="${safe(id)}"><div class="evn">${safe(notes[id].t || 'Früherer Programmpunkt')}</div>${notes[id].s ? `<div class="evw">${safe(day(at(notes[id].s)))}</div>` : ''}<textarea class="nt" rows="3" aria-label="Notiz">${safe(notes[id].n)}</textarea></li>`).join('')}</ul>` : '';
  }
  // Einen Programmpunkt aufklappen und ins Bild holen
  function jump(id) { const e = EV.find(e => e.id === id); chosen = dayOf(e.a) + 1; if ((e.b || e.a) <= Date.now()) over = true; open = id; render(); document.querySelector(`#cdNext [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
  el('cd').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.pick) { PLAN.toggle(d.pick); document.querySelector(`#cd [data-pick="${d.pick}"]`)?.focus({ preventScroll: true }); }
    else if (d.more) { more = more === d.more ? '' : d.more; render(); document.querySelector(`#cd [data-more="${d.more}"]`)?.focus({ preventScroll: true }); }
    else if (d.go) select(P.find(p => p.slug === d.go));
    else if (d.day) { chosen = +d.day === dayOf(Date.now()) + 1 ? 0 : +d.day; open = ''; over = false; render(); el('cd').scrollTop = 0; }
    else if (d.jump) jump(d.jump);
    else if (d.mine) { const e = EV.find(e => e.pick === d.mine || e.must === d.mine || e.all.some(x => key(x) === d.mine)); if (e) { more = e.pick || e.must ? '' : d.mine; jump(e.id); document.querySelector(`#cdNext [data-more="${d.mine}"]`)?.scrollIntoView({ block: 'center' }); } }
    else if (d.open) { open = open === d.open ? '' : d.open; render(); document.querySelector(`#cd [data-open="${d.open}"]`)?.focus({ preventScroll: true }); }
    else if ('over' in d) { over = !over; render(); }
  });
  el('cd').addEventListener('input', e => {
    const id = e.target.closest('.ev')?.dataset.id; if (!id) return;
    const ev = EV.find(x => x.id === id), v = e.target.value;
    if (v) notes[id] = { n: v, t: ev?.t || notes[id]?.t, s: ev?.s || notes[id]?.s }; else delete notes[id];
    save();
  });

  for (const e of ['plan', 'meets']) addEventListener(e, () => { if (!el('cd').hidden && !typing()) { const y = el('cd').scrollTop; render(); el('cd').scrollTop = y; } });

  let timer, top = 0;
  el('cd').addEventListener('scroll', () => { if (!el('cd').hidden) top = el('cd').scrollTop; }, { passive: true });
  function show() {
    clearInterval(timer); if (S.view !== 'programm') return;
    const y = top; state = ''; tick(); el('cd').scrollTop = y; timer = setInterval(tick, 1000);
  }
  addEventListener('view', show);
  if (S.view === 'programm') { view('programm'); hash('', true); }
})();
window.ready = true; // siehe Rettung in index.html
