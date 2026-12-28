// Treffpunkte: Ort und Zeit abmachen, für die ganze Gruppe, eine Kleingruppe (z. B. Mädels, Jungs) oder einzelne Personen.
// Treffpunkte für einzelne Personen zeigt die App nur diesen; geheim sind sie nicht, der Gruppenschlüssel öffnet sie.
// Jeder Treffpunkt und jede Kleingruppe ist ein eigener verschlüsselter Eintrag, group.js verteilt sie (GROUP.extras, post, drop).
// Zusagen laufen über die Auswahl in plan.js, der Treffpunkt ist dort ein Angebot wie die anderen.
const TREFF = (() => {
  const SEEN = 'better-praisecamp-treff', DAYS = { 27: 'So 27.', 28: 'Mo 28.', 29: 'Di 29.', 30: 'Mi 30.', 31: 'Do 31.', 32: 'Fr 1.' };
  let meets = [], subs = [], sig = '', sure = '', known = new Set();
  try { known = new Set(JSON.parse(localStorage.getItem(SEEN)) || []); } catch {}
  const clock = t => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
  const dayOf = t => Math.floor((t - Date.parse('2026-12-27T00:00+01:00')) / 864e5) + 27;
  const stamp = (d, t) => Date.parse(`${+d === 32 ? '2027-01-01' : '2026-12-' + d}T${t}:00+01:00`);
  const key = id => 't' + id.slice(0, 10), short = s => String(s || '').slice(0, 8), same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const sub = id => subs.find(s => s.id === id), inSub = (s, p) => s.m.some(([i, n]) => (p.pid && i === short(p.pid)) || same(n, p.name));
  const self = () => ({ pid: window.GROUP.pid, name: window.GROUP.name }), forMe = m => m.m ? m.own || inSub(m, self()) : !m.g || m.own || !sub(m.g) || inSub(sub(m.g), self());
  const spot = m => P.find(p => p.slug === m.z), site = m => { const p = spot(m), b = p ? Z[p.z].b : m.b, f = p ? Z[p.z].f : m.f; return b ? `${BLD[b]}, ${f === null ? 'Stock unbekannt' : FL(f)}` : 'draussen'; };
  const title = m => spot(m)?.name || `Bei ${m.own ? 'dir' : m.n}`;
  const left = m => { const n = Math.round((m.at - Date.now()) / 6e4); return n < 0 ? `seit ${-n} Min.` : n < 1 ? 'jetzt' : n < 60 ? `in ${n} Min.` : dayOf(m.at) === dayOf(Date.now()) ? `in ${Math.floor(n / 60)} Std.${n % 60 ? ` ${n % 60} Min.` : ''}` : DAYS[dayOf(m.at)]; };

  // Neuer Stand aus der Gruppe
  function update() {
    const all = window.GROUP?.on ? window.GROUP.extras() : [], s = JSON.stringify(all); if (s === sig) return badge(); sig = s;
    subs = all.filter(e => e.kg).map(e => ({ id: e.id, own: e.own, ...e.kg })).sort((a, b) => a.name.localeCompare(b.name));
    meets = all.filter(e => e.tp && e.tp.at > Date.now() - 36e5).map(e => ({ id: e.id, own: e.own, n: e.n, k: key(e.id), ...e.tp })).filter(m => !m.m || forMe(m)).sort((a, b) => a.at - b.at);
    PLAN.meet(meets.map(m => ({ k: m.k, d: dayOf(m.at), a: clock(m.at), b: dayOf(m.at + 9e5) === dayOf(m.at) ? clock(m.at + 9e5) : '', t: `Treffen: ${title(m)}`, slug: m.z, meet: true })));
    showMeets(meets.map(m => { const p = spot(m); return { t: `${clock(m.at)} ${m.m ? 'Treffen' : sub(m.g)?.name || 'Treffen'}`, z: p?.z, b: p ? Z[p.z].b : m.b, f: p ? Z[p.z].f : m.f, x: m.x, y: m.y }; }));
    badge(); if (S.sel) draw(false); dispatchEvent(new Event('meets'));
  }
  // Punkt an der Navigation: ein Treffpunkt für dich, den du noch nicht gesehen hast
  function badge() {
    if (S.view === 'gruppe' && !document.hidden) { const n = known.size; for (const m of meets) known.add(m.k); if (known.size !== n) try { localStorage.setItem(SEEN, JSON.stringify([...known].slice(-80))); } catch {} }
    document.querySelector('#nav [data-v=gruppe]').classList.toggle('neu', meets.some(m => !m.own && forMe(m) && !known.has(m.k)));
  }
  function card(m) {
    const s = m.m ? { m: m.m, name: m.m.map(x => x[1]).join(', ') } : sub(m.g), yes = PLAN.who(m.k).map(p => p.name === 'Du' ? window.GROUP.name : p.name), wait = s ? s.m.map(x => x[1]).filter(n => !yes.some(y => same(y, n))) : [];
    return `<div class="or tr"><button data-tr="go" data-id="${m.id}"><span><b>${clock(m.at)} · ${esc(title(m))}</b><small>${esc([s ? 'Für ' + s.name : 'Für alle', left(m), m.z ? site(m) : ''].filter(Boolean).join(' · '))}</small>${m.o ? `<small class="no">${esc(m.o)}</small>` : ''}${PLAN.crowd(m.k)}${wait.length ? `<small>Noch offen: ${esc(wait.join(', '))}</small>` : ''}${PLAN.clash(m.k)}</span></button>${PLAN.tick(m.k)}${m.own || window.GROUP.boss ? `<button class="ab0" data-tr="off" data-id="${m.id}">${sure === m.id ? 'Wirklich absagen?' : 'Absagen'}</button>` : ''}</div>`;
  }
  const NEW = z => `<button class="bt q" data-tr="new"${z ? ` data-z="${z}"` : ''}>${z ? 'Hier treffen' : 'Treffpunkt abmachen'}</button>`;
  // Für die Seite "Gruppe": zuerst, was dich angeht
  function html() { const a = meets.filter(forMe), b = meets.filter(m => !forMe(m)); return `<h2>Treffpunkte</h2>${a.map(card).join('')}${b.length ? `<h3 class="tr3">Andere Kleingruppen</h3>${b.map(card).join('')}` : ''}${NEW()}`; }
  const at = p => window.GROUP?.on ? `${meets.filter(m => m.z === p.slug).map(card).join('')}${NEW(p.slug)}` : '';
  const list = () => meets.filter(m => forMe(m) || PLAN.who(m.k).some(p => p.name === 'Du'));

  // Abmachen
  const dlg = $('trd'), form = $('trf'); let F = null;
  const opts = () => { let h = LOC.now?.b ? '<option value="@">Hier, wo ich gerade bin</option>' : ''; for (const b of Object.keys(BLD)) for (const f of [-1, 0, 1, 2, 3]) { const a = P.filter(p => Z[p.z].b === b && Z[p.z].f === f); if (a.length) h += `<optgroup label="${BLD[b]}, ${FL(f)}">${a.map(p => `<option value="${p.slug}">${esc(p.name)}</option>`).join('')}</optgroup>`; } return h; };
  const pad = n => String(n).padStart(2, '0');
  function soon(min) { const t = Math.ceil((Date.now() + min * 6e4) / 3e5) * 3e5; F.d = Math.min(32, Math.max(27, dayOf(t))); F.t = clock(t); }
  const everyone = () => { const me = self(); return [[short(me.pid), me.name], ...window.GROUP.members().map(p => [short(p.pid), p.name])]; };
  const boxes = (all, on) => all.map(([i, n], x) => `<label><input type="checkbox" name="m" value="${x}"${on.some(m => (i && m[0] === i) || same(m[1], n)) ? ' checked' : ''}><span>${esc(n)}${x ? '' : ' (du)'}</span></label>`).join('');
  const ticked = () => [...form.querySelectorAll('[name=m]:checked')].map(x => F.all[x.value]);
  function paintForm() {
    $('trt').textContent = F.sub ? F.sub.id ? 'Kleingruppe ändern' : 'Neue Kleingruppe' : 'Treffpunkt abmachen';
    const err = F.err ? `<p class="tx" role="alert">${F.err}</p>` : '';
    if (F.sub) {
      const all = everyone();
      form.innerHTML = `<label>Name<input id="ts" maxlength="20" autocomplete="off" required placeholder="Mädels" value="${esc(F.sub.name)}"></label><fieldset class="who"><legend>Wer gehört dazu?</legend>${boxes(all, F.sub.m)}</fieldset>${all.length < 2 ? '<p class="tx">Noch ist niemand sonst in der Gruppe.</p>' : ''}${err}<button class="bt">Speichern</button><button type="button" class="bt q" data-tr="back">Zurück</button>${F.sub.id && (sub(F.sub.id)?.own || window.GROUP.boss) ? '<button type="button" class="ab0" data-tr="gone">Kleingruppe löschen</button>' : ''}`;
      F.all = all; return;
    }
    if (F.g === '@') F.all = everyone();
    const n = Math.min(32, Math.max(27, dayOf(Date.now())));
    form.innerHTML = `<label>Wo<select id="tz" required>${opts()}</select></label>
<fieldset class="two"><legend>Wann</legend><select id="td" aria-label="Tag">${Object.keys(DAYS).filter(d => +d >= n).map(d => `<option value="${d}"${+d === F.d ? ' selected' : ''}>${+d === n ? 'Heute' : +d === n + 1 ? 'Morgen' : DAYS[d]}</option>`).join('')}</select><input id="tt" type="time" aria-label="Zeit" required value="${F.t}"></fieldset>
<p class="qk">${[[0, 'Jetzt'], [15, 'In 15 Min.'], [30, 'In 30 Min.'], [60, 'In 1 Std.']].map(([m, t]) => `<button type="button" data-tr="soon" data-m="${m}">${t}</button>`).join('')}</p>
<fieldset class="for"><legend>Für wen</legend>${[['', 'Alle'], ['@', 'Einzelne Personen'], ...subs.map(s => [s.id, `${s.name} (${s.m.length})`])].map(([i, t]) => `<button type="button" data-tr="for" data-id="${i}" aria-pressed="${F.g === i}">${esc(t)}</button>`).join('')}<button type="button" class="pl0" data-tr="sub">Kleingruppe erstellen</button></fieldset>
${F.g === '@' ? F.all.length > 1 ? `<fieldset class="who"><legend>Mit wem</legend>${boxes(F.all, F.m).replace(/^<label>.*?<\/label>/, '')}</fieldset><p class="tx sm">Nur ihr seht diesen Treffpunkt in der App.</p>` : '<p class="tx">Noch ist niemand sonst in der Gruppe.</p>' : ''}${sub(F.g) ? `<p class="tx sm">${esc(sub(F.g).m.map(m => m[1]).join(', '))} <button type="button" class="ln" data-tr="edit">Ändern</button></p>` : ''}
<label>Genauer (freiwillig)<input id="to" maxlength="60" autocomplete="off" placeholder="Beim Eingang links" value="${esc(F.o)}"></label>${err}<button class="bt">Abmachen</button>`;
    $('tz').value = F.z; if (!$('tz').value) $('tz').selectedIndex = 0;
  }
  const keep = () => { if (!F.sub && $('tz')) Object.assign(F, { z: $('tz').value, d: +$('td').value, t: $('tt').value, o: $('to').value }); if (!F.sub && F.g === '@') F.m = ticked(); F.err = ''; };
  function openForm(z) { F = { z: z || '', g: '', m: [], o: '', err: '', sub: null }; soon(15); paintForm(); dlg.showModal(); }
  form.addEventListener('submit', e => {
    e.preventDefault(); keep();
    if (F.sub) {
      const name = $('ts').value.trim(), m = ticked(); F.sub.name = name; F.sub.m = m;
      if (!name || !m.length) F.err = 'Gib einen Namen ein und wähle mindestens eine Person.';
      else if (subs.some(s => s.id !== F.sub.id && same(s.name, name))) F.err = 'Diesen Namen gibt es schon.';
      else { F.g = window.GROUP.post(F.sub.id, { kg: { name, m, v: Date.now() } }); F.sub = null; update(); }
      return paintForm();
    }
    const at = stamp(F.d, F.t), here = LOC.now;
    if (!(at > Date.now() - 6e5)) { F.err = 'Diese Zeit ist schon vorbei.'; return paintForm(); }
    if (F.z === '@' && !here?.b) { F.err = 'Dein Standort ist gerade nicht bekannt. Wähle einen Ort.'; return paintForm(); }
    if (F.g === '@' && !F.m.length) { F.err = 'Wähle mindestens eine Person.'; return paintForm(); }
    const me = self(), id = window.GROUP.post('', { tp: { at, g: F.g === '@' ? '' : F.g, ...(F.g === '@' && { m: [[short(me.pid), me.name], ...F.m] }), o: F.o.trim(), v: Date.now(), ...(F.z === '@' ? { z: '', b: here.b, f: here.f, x: here.x, y: here.y } : { z: F.z }) } });
    dlg.close(); update(); const m = meets.find(m => m.id === id); if (m && forMe({ ...m, own: false })) PLAN.toggle(m.k);
    S.from = ''; if (S.view !== 'gruppe') { view('gruppe'); hash(''); } else dispatchEvent(new Event('meets'));
    $('pan').scrollTop = 0;
  });
  $('trc').onclick = () => dlg.close();
  document.addEventListener('click', e => {
    const pick = e.target.closest('#pan [data-pick]'); if (pick) { PLAN.toggle(pick.dataset.pick); if (S.sel) draw(false); return; }
    const b = e.target.closest('[data-tr]'), t = b?.dataset.tr, id = b?.dataset.id; if (!t) return;
    if (t !== 'off') sure = '';
    if (t === 'new') openForm(b.dataset.z);
    if (t === 'soon') { keep(); soon(+b.dataset.m); paintForm(); }
    if (t === 'for') { keep(); F.g = id; paintForm(); }
    if (t === 'sub') { keep(); F.sub = { id: '', name: '', m: [] }; paintForm(); $('ts').focus(); }
    if (t === 'edit') { keep(); const s = sub(F.g); F.sub = { id: s.id, name: s.name, m: s.m }; paintForm(); }
    if (t === 'back') { F.sub = null; F.err = ''; paintForm(); }
    if (t === 'gone') { window.GROUP.drop(F.sub.id); F.sub = null; F.g = ''; update(); paintForm(); }
    if (t === 'off') { if (sure !== id) sure = id; else { sure = ''; window.GROUP.drop(id); update(); } if (S.sel) draw(false); else if (S.view === 'gruppe') dispatchEvent(new Event('meets')); }
    if (t === 'go') { const m = meets.find(m => m.id === id), p = m && spot(m); if (p) { if (S.sel !== p) select(p); } else if (m) { S.sel = null; S.b = m.b; S.f = m.f; if (S.view === 'programm') { S.from = ''; view('karte'); hash(''); S.b = m.b; S.f = m.f; } draw(); frame(); } }
  });
  addEventListener('view', badge); setInterval(update, 30000);
  return { update, html, at, list, card };
})();
