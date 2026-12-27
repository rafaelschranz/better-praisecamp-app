// Countdown: läuft jetzt, als Nächstes, Restzeit des Lagers und Programm mit Notizen.
// Funktionsweise nach dem Countdown auf praisecamp.wnw.li.
(() => {
  const el = id => document.getElementById(id), TZ = 'Europe/Zurich', KEY = 'better-praisecamp-notes';
  const safe = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const at = s => +new Date(s + ':00+01:00');
  const EV = COUNTDOWN_EVENTS.map(e => ({ ...e, a: at(e.s), b: e.e ? at(e.e) : 0 })).sort((x, y) => x.a - y.a);
  const START = EV[0].a, END = (EV.find(e => e.ende) || EV[EV.length - 1]).a;
  const NOTE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 4h14v16H5zM8.500 9h7M8.500 13h7M8.500 17h4"/></svg>';
  // Notizen: { id: { n: Text, t: Titel, s: Beginn } }
  let notes = {}, open = {}, wide = {}, past = -1;
  try { notes = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch {} };

  const two = n => String(n).padStart(2, '0');
  const parts = ms => { const s = Math.floor(Math.max(0, ms) / 1000); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; };
  const left = ms => { const p = parts(ms); return p.d ? `${p.d} T ${p.h} Std ${p.m} Min` : p.h ? `${p.h} Std ${p.m} Min` : `${p.m} Min ${p.s} Sek`; };
  const time = t => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const day = t => new Date(t).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  const when = e => `${day(e.a)}, ${e.ca ? 'ca. ' : ''}${time(e.a)}${e.b ? '–' + time(e.b) : ''} Uhr${e.p ? ' · ' + e.p : ''}`;
  const blocks = ms => { const p = parts(ms); return `<div><b>${p.d}</b><span>Tage</span></div><div><b>${two(p.h)}</b><span>Std</span></div><div><b>${two(p.m)}</b><span>Min</span></div><div><b>${two(p.s)}</b><span>Sek</span></div>`; };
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
  }
  const PIN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/></svg>';
  const spot = e => e.at ? `<button class="pin" data-go="${e.at.slug}">${PIN}<span>${safe(e.at.name)} · ${BLD[Z[e.at.z].b]}, ${FL(Z[e.at.z].f)}</span></button>` : e.all.length ? `<button class="pin" data-all="${e.id}" aria-expanded="${!!wide[e.id]}">${PIN}<span>${e.all.length} Angebote, wo gehst du hin?</span></button>` : '';
  const key = x => PLAN.id(x[0], x[1], x[3]);
  // Kurz unter dem Programmpunkt: wer schon etwas gewählt hat
  const going = e => e.pick ? `<div class="gg">${PLAN.tick(e.pick)}<span>${PLAN.crowd(e.pick) || 'Ich gehe hin'}${PLAN.clash(e.pick)}</span></div>` : wide[e.id] ? '' : e.all.map(x => [x, PLAN.crowd(key(x))]).filter(y => y[1]).map(([x, c]) => `<div class="gs"><b>${safe(x[3])}</b>${c}</div>`).join('');
  const offers = e => wide[e.id] && e.all.length ? `<div class="of">${e.all.map(x => { const z = Z[x[4]]; const k = key(x); return `<div class="or"><button data-go="${placeOf(x).slug}"><b>${safe(x[3])}</b><small>${x[1]} · ${safe(z.name)} · ${BLD[z.b]}, ${FL(z.f)}</small>${PLAN.crowd(k)}${PLAN.clash(k)}</button>${PLAN.tick(k)}</div>`; }).join('')}</div>` : '';
  const gone = n => EV.filter(e => (e.b || e.a) <= n).length;
  const typing = () => document.activeElement?.tagName === 'TEXTAREA';

  let hero = '';
  function tick() {
    const now = Date.now();
    if (gone(now) !== past && !typing()) { render(); return; }
    const run = EV.find(e => e.b && now >= e.a && now < e.b), next = EV.find(e => e.a > now);
    let h;
    if (run) h = `<small>Läuft jetzt</small><h3>${safe(run.t)}</h3><div class="w">${safe(when(run))}</div>${spot(run)}${going(run)}<div class="blk"></div>${offers(run)}<div class="w end">bis zum Ende</div>${next ? `<div class="nx">Danach: ${safe(next.t)} · ${safe(when(next))}</div>` : ''}`;
    else if (next) h = `<small>${now < START ? 'Erster Programmpunkt' : 'Als Nächstes'}</small><h3>${safe(next.t)}</h3><div class="w">${safe(when(next))}</div>${spot(next)}${going(next)}<div class="blk"></div>${offers(next)}`;
    else h = '<small>Programm</small><h3>Alle Programmpunkte sind vorbei.</h3>';
    // Nur die Ziffern jede Sekunde neu, damit ein Tippen auf den Ort nicht verloren geht
    if (hero !== h) { hero = h; el('cdHero').innerHTML = `<div class="hero">${h}</div>`; }
    const bl = el('cdHero').querySelector('.blk'); if (bl) bl.innerHTML = blocks(run ? run.b - now : next.a - now);
    el('cdCamp').innerHTML = now < START ? '' : now < END ? `<div class="camp">Noch bis zum Lagerende<b>${left(END - now)}</b><div class="cb"><i style="width:${((now - START) / (END - START) * 100).toFixed(1)}%"></i></div></div>` : '<div class="camp"><b>Das Lager ist beendet.</b></div>';
    document.querySelectorAll('#cdNext .ev,#cdDone .ev').forEach(li => {
      const a = +li.dataset.s, b = +li.dataset.b || 0;
      li.querySelector('.evc').textContent = b && now >= a && now < b ? 'läuft, noch ' + left(b - now) : a > now ? 'in ' + left(a - now) : 'vorbei';
      li.classList.toggle('past', (b || a) <= now);
    });
  }
  function row(e) {
    const n = notes[e.id]?.n || '';
    return `<li class="ev" data-id="${e.id}" data-s="${e.a}" data-b="${e.b}"><div class="row"><div class="evt"><div class="evn">${safe(e.t)}</div><div class="evw">${safe(when(e))}</div><div class="evc"></div>${spot(e)}${going(e)}</div><button class="ib${n ? ' on' : ''}" aria-label="Notiz zu ${safe(e.t)}" aria-expanded="${!!open[e.id]}">${NOTE}</button></div>${offers(e)}${open[e.id] ? `<textarea class="nt" rows="3" aria-label="Notiz zu ${safe(e.t)}" placeholder="Notiz zu diesem Programmpunkt …">${safe(n)}</textarea>` : n ? `<p class="nn">${safe(n)}</p>` : ''}</li>`;
  }
  function render() {
    const now = Date.now(), up = EV.filter(e => (e.b || e.a) > now), done = EV.filter(e => (e.b || e.a) <= now).reverse();
    past = done.length;
    el('cdNext').innerHTML = up.map(row).join('') || '<li class="empty">Keine weiteren Programmpunkte.</li>';
    el('cdDone').innerHTML = done.map(row).join('');
    el('cdPast').hidden = !done.length; el('cdCount').textContent = `Vergangen (${done.length})`;
    // Notizen zu Punkten, die es im Programm nicht mehr gibt
    const old = Object.keys(notes).filter(id => !EV.some(e => e.id === id));
    el('cdOld').innerHTML = old.length ? `<h2>Frühere Notizen</h2><ul>${old.map(id => `<li class="ev" data-id="${safe(id)}"><div class="evn">${safe(notes[id].t || 'Früherer Programmpunkt')}</div>${notes[id].s ? `<div class="evw">${safe(day(at(notes[id].s)))}</div>` : ''}<textarea class="nt" rows="3" aria-label="Notiz">${safe(notes[id].n)}</textarea></li>`).join('')}</ul>` : '';
    tick();
  }
  el('cd').addEventListener('click', e => {
    const go = e.target.closest('[data-go]'), all = e.target.closest('[data-all]'), pick = e.target.closest('[data-pick]') || e.target.closest('.gg')?.querySelector('[data-pick]');
    if (pick) { const k = pick.dataset.pick, box = pick.closest('.hero') ? '.hero' : '#cd .ev'; PLAN.toggle(k); document.querySelector(`${box} [data-pick="${k}"]`)?.focus({ preventScroll: true }); return; }
    if (go) { openView('plan'); select(P.find(p => p.slug === go.dataset.go)); return; }
    if (all) { const id = all.dataset.all, box = all.closest('.ev') ? '#cd .ev' : '.hero'; wide[id] = !wide[id]; render(); document.querySelector(`${box} [data-all="${id}"]`)?.focus({ preventScroll: true }); return; }
    const li = e.target.closest('.ev'); if (!li || !e.target.closest('button')) return;
    const id = li.dataset.id; open[id] = !open[id]; render();
    document.querySelector(`#cd [data-id="${id}"] ${open[id] ? 'textarea' : 'button'}`)?.focus();
  });
  el('cd').addEventListener('input', e => {
    const id = e.target.closest('.ev')?.dataset.id; if (!id) return;
    const ev = EV.find(x => x.id === id), v = e.target.value;
    if (v) notes[id] = { n: v, t: ev?.t || notes[id]?.t, s: ev?.s || notes[id]?.s }; else delete notes[id];
    save();
  });

  addEventListener('plan', () => { if (!el('cd').hidden && !typing()) { const y = el('cd').scrollTop; render(); el('cd').scrollTop = y; } });

  let timer;
  function show(v) {
    openUp(); const on = v === 'countdown'; clearInterval(timer);
    document.body.classList.toggle('mcd', on); el('cd').hidden = !on;
    document.querySelectorAll('#nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    S.pals = v === 'freunde'; document.body.classList.toggle('fr', S.pals);
    if (!on) { if (S.pals) S.sel = null; draw(); }
    if (on) { render(); timer = setInterval(tick, 1000); }
  }
  el('nav').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    show(b.dataset.v);
    try { history.replaceState(null, '', b.dataset.v !== 'plan' ? '#' + b.dataset.v : S.sel ? '#' + S.sel.slug : location.pathname + location.search); } catch {}
  };
  addEventListener('hashchange', () => show({ '#countdown': 'countdown', '#freunde': 'freunde' }[location.hash] || 'plan'));
  if (['#countdown', '#freunde'].includes(location.hash)) show(location.hash.slice(1));
  openView = show;
})();
