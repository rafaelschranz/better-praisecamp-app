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
  let notes = {}, open = {}, past = -1;
  try { notes = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch {} };

  const two = n => String(n).padStart(2, '0');
  const parts = ms => { const s = Math.floor(Math.max(0, ms) / 1000); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; };
  const left = ms => { const p = parts(ms); return p.d ? `${p.d} T ${p.h} Std ${p.m} Min` : p.h ? `${p.h} Std ${p.m} Min` : `${p.m} Min ${p.s} Sek`; };
  const time = t => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const day = t => new Date(t).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  const when = e => `${day(e.a)}, ${e.ca ? 'ca. ' : ''}${time(e.a)}${e.b ? '–' + time(e.b) : ''} Uhr${e.p ? ' · ' + e.p : ''}`;
  const blocks = ms => { const p = parts(ms); return `<div class="blk"><div><b>${p.d}</b><span>Tage</span></div><div><b>${two(p.h)}</b><span>Std</span></div><div><b>${two(p.m)}</b><span>Min</span></div><div><b>${two(p.s)}</b><span>Sek</span></div></div>`; };
  const gone = n => EV.filter(e => (e.b || e.a) <= n).length;
  const typing = () => document.activeElement?.tagName === 'TEXTAREA';

  function tick() {
    const now = Date.now();
    if (gone(now) !== past && !typing()) { render(); return; }
    const run = EV.find(e => e.b && now >= e.a && now < e.b), next = EV.find(e => e.a > now);
    let h;
    if (run) h = `<small>Läuft jetzt</small><h3>${safe(run.t)}</h3><div class="w">${safe(when(run))}</div>${blocks(run.b - now)}<div class="w end">bis zum Ende</div>${next ? `<div class="nx">Danach: ${safe(next.t)} · ${safe(when(next))}</div>` : ''}`;
    else if (next) h = `<small>${now < START ? 'Erster Programmpunkt' : 'Als Nächstes'}</small><h3>${safe(next.t)}</h3><div class="w">${safe(when(next))}</div>${blocks(next.a - now)}`;
    else h = '<small>Programm</small><h3>Alle Programmpunkte sind vorbei.</h3>';
    el('cdHero').innerHTML = `<div class="hero">${h}</div>`;
    el('cdCamp').innerHTML = now < START ? '' : now < END ? `<div class="camp">Noch bis zum Lagerende<b>${left(END - now)}</b><div class="cb"><i style="width:${((now - START) / (END - START) * 100).toFixed(1)}%"></i></div></div>` : '<div class="camp"><b>Das Lager ist beendet.</b></div>';
    document.querySelectorAll('#cdNext .ev,#cdDone .ev').forEach(li => {
      const a = +li.dataset.s, b = +li.dataset.b || 0;
      li.querySelector('.evc').textContent = b && now >= a && now < b ? 'läuft, noch ' + left(b - now) : a > now ? 'in ' + left(a - now) : 'vorbei';
      li.classList.toggle('past', (b || a) <= now);
    });
  }
  function row(e) {
    const n = notes[e.id]?.n || '';
    return `<li class="ev" data-id="${e.id}" data-s="${e.a}" data-b="${e.b}"><div class="row"><div class="evt"><div class="evn">${safe(e.t)}</div><div class="evw">${safe(when(e))}</div><div class="evc"></div></div><button class="ib${n ? ' on' : ''}" aria-label="Notiz zu ${safe(e.t)}" aria-expanded="${!!open[e.id]}">${NOTE}</button></div>${open[e.id] ? `<textarea class="nt" rows="3" aria-label="Notiz zu ${safe(e.t)}" placeholder="Notiz zu diesem Programmpunkt …">${safe(n)}</textarea>` : n ? `<p class="nn">${safe(n)}</p>` : ''}</li>`;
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

  let timer;
  function show(v) {
    const on = v === 'countdown'; clearInterval(timer);
    document.body.classList.toggle('mcd', on); el('cd').hidden = !on;
    document.querySelectorAll('#nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    if (on) { render(); timer = setInterval(tick, 1000); }
  }
  el('nav').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    show(b.dataset.v);
    try { history.replaceState(null, '', b.dataset.v === 'countdown' ? '#countdown' : S.sel ? '#' + S.sel.slug : location.pathname + location.search); } catch {}
  };
  addEventListener('hashchange', () => show(location.hash === '#countdown' ? 'countdown' : 'plan'));
  if (location.hash === '#countdown') show('countdown');
})();
