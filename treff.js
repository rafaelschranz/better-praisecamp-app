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
  const spot = m => P.find(p => p.slug === m.z), site = m => { const p = spot(m), b = p ? Z[p.z].b : m.b, f = p ? Z[p.z].f : m.f; return b === 'um' && !p ? 'Draussen' : b ? f === null ? `${BLD[b]}, Stock unbekannt` : spotName(b, f) : 'draussen'; };
  const place = m => spot(m)?.name || (m.p || m.r ? site(m) : '') || `Bei ${m.own ? 'dir' : m.n}`;
  const left = m => { const n = Math.round((m.at - Date.now()) / 6e4); return n < 0 ? `seit ${-n} Min.` : n < 1 ? 'jetzt' : n < 60 ? `in ${n} Min.` : dayOf(m.at) === dayOf(Date.now()) ? `in ${Math.floor(n / 60)} Std.${n % 60 ? ` ${n % 60} Min.` : ''}` : DAYS[dayOf(m.at)]; };

  // Serie: tp.r sind die Tage, die Uhrzeit kommt aus tp.at. Jeder Tag ist ein eigener Termin mit eigener Zusage und Erinnerung.
  // at ist der erste Tag, ältere Versionen der App zeigen nur diesen
  const turns = tp => tp.r?.length ? tp.r.map(d => stamp(d, clock(tp.at))) : [tp.at], end = tp => Math.max(...turns(tp));
  const run = ds => ds.length < 2 ? DAYS[ds[0]] : ds.every((d, i) => !i || d === ds[i - 1] + 1) ? ds.length === 2 ? `${DAYS[ds[0]]} und ${DAYS[ds[1]]}` : `Täglich bis ${DAYS[ds.at(-1)]}` : ds.map(d => DAYS[d].slice(0, 2)).join(', ');
  const row = m => meets.filter(x => x.id === m.id), next = () => meets.filter((m, i) => meets.findIndex(x => x.id === m.id) === i);

  // Auf der Karte: Einzelne Treffpunkte bis 15 Minuten nach dem Beginn. Von einer Serie der nächste Termin, als Punkt und erst 30 Minuten vorher gross
  const big = t => t - Date.now() < 18e5, over = t => t < Date.now() - 9e5;
  const shown = () => { const a = meets.filter(m => !over(m.at)); return a.filter((m, i) => a.findIndex(x => x.id === m.id) === i); };

  // Neuer Stand aus der Gruppe
  function update() {
    const all = window.GROUP?.on ? window.GROUP.extras() : [], live = tp => turns(tp).filter(t => t > Date.now() - 36e5), s = JSON.stringify([all, dayOf(Date.now()), all.map(e => e.tp ? [live(e.tp).length, turns(e.tp).map(t => [big(t), over(t)])] : 0)]); if (s === sig) return badge(); sig = s;
    subs = all.filter(e => e.kg).map(e => ({ id: e.id, own: e.own, ...e.kg })).sort((a, b) => a.name.localeCompare(b.name));
    meets = all.filter(e => e.tp).flatMap(e => live(e.tp).map(at => ({ id: e.id, own: e.own, n: e.n, ...e.tp, at, at0: e.tp.at, k: key(e.id) + (e.tp.r ? dayOf(at) : ''), nk: key(e.id), ...(e.tp.p === 2 && { b: 'um', f: 0 }) }))).filter(m => !m.m || forMe(m)).sort((a, b) => a.at - b.at);
    PLAN.meet(meets.map(m => ({ k: m.k, d: dayOf(m.at), a: clock(m.at), b: dayOf(m.at + 9e5) === dayOf(m.at) ? clock(m.at + 9e5) : '', t: m.t || `Treffen: ${place(m)}`, slug: m.z, meet: true, o: m.u || (m.r ? dayOf(m.at) === dayOf(m.at0) ? m.nk : '' : m.nk + dayOf(m.at)) /* frühere Kennung, wenn aus einem Termin eine Serie wurde oder umgekehrt */, must: m.q === 'p' && forMe(m), r: m.p ? Math.abs(Math.round(m.x * 977 + m.y * 131)) % 30000 : 0 })));
    showMeets(shown().map(m => { const p = spot(m); return { id: m.id, mine: forMe(m), soon: big(m.at), t: m.t || 'Treffpunkt', day: !!m.r && !big(m.at), /* Serie: vorher nur ein Punkt */ sub: m.r && !big(m.at) ? `${dayOf(m.at) === dayOf(Date.now()) ? '' : DAYS[dayOf(m.at)].slice(0, 3)}${clock(m.at)}` : `${clock(m.at)} · ${m.m ? 'nur ihr' : sub(m.g)?.name || 'alle'}${m.q === 'p' ? ' · Pflicht' : ''}`, z: p?.z, b: p ? Z[p.z].b : m.b, f: p ? Z[p.z].f : m.f, x: m.x, y: m.y, mv: m.own || window.GROUP.boss, by: m.n }; }));
    badge(); if (S.sel) draw(false); dispatchEvent(new Event('meets'));
  }
  // Punkt an der Navigation: ein Treffpunkt für dich, den du noch nicht gesehen hast
  function badge() {
    if (S.view === 'gruppe' && !document.hidden) { const n = known.size; for (const m of meets) known.add(m.nk); if (known.size !== n) try { localStorage.setItem(SEEN, JSON.stringify([...known].slice(-80))); } catch {} }
    document.querySelector('#nav [data-v=gruppe]').classList.toggle('neu', meets.some(m => !m.own && forMe(m) && !known.has(m.nk)));
  }
  // one: nur dieser Tag (Programm), sonst bei einer Serie der nächste Termin mit allen Tagen
  function card(m, one) {
    const all = one ? [m] : row(m), ser = all.length > 1, rest = row(m).length > 1, must = m.q === 'p', s = m.m ? { m: m.m, name: m.m.map(x => x[1]).join(', ') } : sub(m.g), yes = PLAN.who(m.k).map(p => p.name === 'Du' ? window.GROUP.name : p.name), wait = s && !must ? s.m.map(x => x[1]).filter(n => !yes.some(y => same(y, n))) : [];
    return `<div class="or tr${must ? ' pf' : ''}"><button data-tr="go" data-id="${m.id}"><span><b>${clock(m.at)} · ${esc(m.t || place(m))}${m.q ? `<em class="q${m.q}">${m.q === 'p' ? 'Pflicht' : 'Optional'}</em>` : ''}</b><small>${esc([rest ? run(row(m).map(x => dayOf(x.at))) : '', s ? 'Für ' + s.name : 'Für alle', left(m), m.t ? place(m) : '', m.z ? site(m) : ''].filter(Boolean).join(' · '))}</small>${m.o ? `<small class="no">${esc(m.o)}</small>` : ''}${must ? '' /* Pflicht braucht keine Zusage */ : PLAN.crowd(m.k, ser ? DAYS[dayOf(m.at)] : '')}${wait.length ? `<small>Noch offen: ${esc(wait.join(', '))}</small>` : ''}${PLAN.clash(m.k)}</span></button>${must ? '' : PLAN.tick(m.k, all.map(x => x.k))}${ser && !must ? `<div class="sd" role="group" aria-label="Tage, an denen du kommst">${all.map(x => `<button data-pick="${x.k}" aria-pressed="${PLAN.has(x.k)}">${DAYS[dayOf(x.at)]}</button>`).join('')}</div>` : ''}${m.own || window.GROUP.boss ? off(m, rest) : ''}</div>`;
  }
  const off = (m, rest) => {
    const b = (t, x) => `<button class="ab0" data-tr="off" data-id="${m.id}" data-k="${m.k}"${x ? ` data-x="${x}"` : ''}>${t}</button>`;
    return sure !== m.k ? `<span class="ab1"><button class="ab0" data-tr="chg" data-k="${m.k}">Ändern</button>${b('Absagen')}</span>` : rest ? `<span class="ab1">${b(`Nur ${DAYS[dayOf(m.at)]} absagen`, 'day')}${b('Alle Tage absagen', 'all')}</span>` : b('Wirklich absagen?', 'all');
  };
  const NEW = z => `<button class="bt q" data-tr="new"${z ? ` data-z="${z}"` : ''}>${z ? 'Hier treffen' : 'Treffpunkt abmachen'}</button>`;
  // Für die Seite "Gruppe": zuerst, was dich angeht
  function html() { const a = next().filter(forMe), b = next().filter(m => !forMe(m)); return `<h2>Treffpunkte</h2>${a.map(m => card(m)).join('')}${known.has('mv') || !meets.some(m => m.own) ? '' : '<p class="tx sm mvh">Verschieben: Schild oder Punkt auf der Karte lang drücken und ziehen.</p>'}${b.length ? `<h3 class="tr3">Andere Kleingruppen</h3>${b.map(m => card(m)).join('')}` : ''}${NEW()}`; }
  const at = p => window.GROUP?.on ? `${next().filter(m => m.z === p.slug).map(m => card(m)).join('')}${NEW(p.slug)}` : '';
  const list = () => meets.filter(m => forMe(m) || PLAN.who(m.k).some(p => p.name === 'Du'));

  // Abmachen
  const dlg = $('trd'), form = $('trf'); let F = null, keyed = false; // keyed: mit der Tastatur bedient, dann bleibt der Fokus beim Knopf
  const opts = () => { let h = F.ed && !F.ed.m.z ? `<option value="=">Bisheriger Ort (${esc(site(F.ed.m))})</option>` : ''; h += LOC.now?.b ? '<option value="@">Hier, wo ich gerade bin</option>' : ''; for (const b of Object.keys(BLD)) for (const f of [-1, 0, 1, 2, 3]) { const a = P.filter(p => p.cat !== 'wc' && Z[p.z].b === b && Z[p.z].f === f); if (a.length) h += `<optgroup label="${spotName(b, f)}">${a.map(p => `<option value="${p.slug}">${esc(p.name)}</option>`).join('')}</optgroup>`; } return h; };
  const pad = n => String(n).padStart(2, '0');
  const quick = min => Math.ceil((Date.now() + min * 6e4) / 3e5) * 3e5, first = () => Math.min(32, Math.max(27, dayOf(Date.now())));
  function setTime(t) { F.d = Math.min(32, Math.max(first(), dayOf(t))); F.t = clock(t); }
  const soon = min => setTime(quick(min));
  const until = t => { const n = Math.round((t - Date.now()) / 6e4), h = Math.floor(n / 60); return n < -10 ? 'schon vorbei' : n < 1 ? 'jetzt' : n < 60 ? `in ${n} Min.` : n < 1440 ? `in ${h} Std.${n % 60 ? ` ${n % 60} Min.` : ''}` : `in ${Math.round(n / 1440)} ${Math.round(n / 1440) === 1 ? 'Tag' : 'Tagen'}`; };
  // Zeitwahl: grosse Zeit mit − und +, antippen öffnet die Auswahl des Handys (unsichtbares Zeitfeld darüber)
  function when() {
    const n = first(), at = stamp(F.d, F.t);
    return `<p class="qk days">${Object.keys(DAYS).filter(d => +d >= n).map(d => `<button type="button" data-tr="day" data-d="${d}" aria-pressed="${+d === F.d}">${+d === n ? 'Heute' : +d === n + 1 ? 'Morgen' : DAYS[d]}</button>`).join('')}</p>
<div class="clk"><button type="button" data-tr="min" data-m="-5" aria-label="5 Minuten früher">−</button><div><b>${F.t}</b><small>${until(at)}</small><input id="tt" type="time" aria-label="Zeit" value="${F.t}"></div><button type="button" data-tr="min" data-m="5" aria-label="5 Minuten später">+</button></div>
<p class="qk">${[[0, 'Jetzt'], [15, '15 Min.'], [30, '30 Min.'], [60, '1 Std.']].map(([m, t]) => `<button type="button" data-tr="soon" data-m="${m}" aria-pressed="${at === quick(m)}">${t}</button>`).join('')}</p>`;
  }
  // Wiederholen: w '' einmal, 'all' jeden Tag bis zum Lagerende, 'pick' einzelne Tage (x). Der erste Tag ist immer der gewählte
  const later = () => Object.keys(DAYS).map(Number).filter(d => d > F.d && stamp(d, F.t) < CAMP_END), days = () => [F.d, ...later().filter(d => F.w === 'all' || (F.w === 'pick' && F.x.includes(d)))];
  function again() {
    const l = later(), ds = days(); if (!l.length || F.ed?.one) return '';
    return `<fieldset><legend>Wiederholen</legend><p class="qk two tri">${[['', 'Einmal'], ['all', 'Jeden Tag'], ['pick', 'Tage wählen']].map(([w, t]) => `<button type="button" data-tr="rep" data-w="${w}" aria-pressed="${F.w === w}">${t}</button>`).join('')}</p>${F.w === 'pick' ? `<p class="qk rd">${l.map(d => `<button type="button" data-tr="rd" data-d="${d}" aria-pressed="${F.x.includes(d)}">${DAYS[d]}</button>`).join('')}</p>` : ''}${F.w ? `<p class="tx sm">${ds.length > 1 ? `${ds.map(d => DAYS[d]).join(', ')}, jeweils um ${F.t}` : `Wähle, an welchen Tagen nach ${DAYS[F.d]} ihr euch wieder trefft.`}</p>` : ''}</fieldset>`;
  }
  const paintWhen = f => { $('tw').innerHTML = when(); $('ta').innerHTML = again(); if (f && keyed) form.querySelector(f)?.focus({ preventScroll: true }); };
  const everyone = () => { const me = self(); return [[short(me.pid), me.name], ...window.GROUP.members().map(p => [short(p.pid), p.name])]; };
  const boxes = (all, on) => all.map(([i, n], x) => `<label><input type="checkbox" name="m" value="${x}"${on.some(m => (i && m[0] === i) || same(m[1], n)) ? ' checked' : ''}><span>${esc(n)}${x ? '' : ' (du)'}</span></label>`).join('');
  const ticked = () => [...form.querySelectorAll('[name=m]:checked')].map(x => F.all[x.value]);
  function paintForm() {
    $('trt').textContent = F.sub ? F.sub.id ? 'Kleingruppe ändern' : 'Neue Kleingruppe' : F.ed ? 'Treffpunkt ändern' : 'Treffpunkt abmachen';
    const err = F.err ? `<p class="tx" role="alert">${F.err}</p>` : '';
    if (F.sub) {
      const all = everyone();
      form.innerHTML = `<label>Name<input id="ts" maxlength="20" autocomplete="off" required placeholder="Mädels" value="${esc(F.sub.name)}"></label><fieldset class="who"><legend>Wer gehört dazu?</legend>${boxes(all, F.sub.m)}</fieldset>${all.length < 2 ? '<p class="tx">Noch ist niemand sonst in der Gruppe.</p>' : ''}${err}<button class="bt">Speichern</button><button type="button" class="bt q" data-tr="back">Zurück</button>${F.sub.id && (sub(F.sub.id)?.own || window.GROUP.boss) ? '<button type="button" class="ab0" data-tr="gone">Kleingruppe löschen</button>' : ''}`;
      F.all = all; return;
    }
    if (F.g === '@') F.all = everyone();
    form.innerHTML = `${F.ed?.ser ? `<fieldset><legend>Was willst du ändern?</legend><p class="qk two">${[['', 'Alle Tage'], ['1', `Nur ${DAYS[dayOf(F.ed.m.at)]}`]].map(([v, t]) => `<button type="button" data-tr="one" data-v="${v}" aria-pressed="${!!v === F.ed.one}">${t}</button>`).join('')}</p></fieldset>` : ''}<div class="cd2"><label>Name<input id="tn" maxlength="30" autocomplete="off" placeholder="Mittagessen (freiwillig)" value="${esc(F.n)}"></label><label>Wo<select id="tz" required>${opts()}</select></label><label>Genauer<input id="to" maxlength="60" autocomplete="off" placeholder="Eingang links (freiwillig)" value="${esc(F.o)}"></label></div>
<fieldset><legend>Wann</legend><div id="tw">${when()}</div></fieldset>
<div id="ta">${again()}</div>
<fieldset class="for"><legend>Für wen</legend><div class="ch">${[['', 'Alle'], ['@', 'Einzelne'], ...subs.map(s => [s.id, `${s.name} (${s.m.length})`])].map(([i, t]) => `<button type="button" data-tr="for" data-id="${i}" aria-pressed="${F.g === i}">${esc(t)}</button>`).join('')}<button type="button" class="pl0" data-tr="sub">+ Kleingruppe</button></div></fieldset>
<fieldset><legend>Müssen alle kommen?</legend><p class="qk two">${[['o', 'Optional'], ['p', 'Pflicht']].map(([q, t]) => `<button type="button" data-tr="must" data-q="${q}" aria-pressed="${F.q === q}">${t}</button>`).join('')}</p><p class="tx sm">${F.q === 'p' ? 'Zusagen braucht es nicht. Alle Eingeladenen werden 10 Minuten vorher erinnert, wenn sie Meldungen eingeschaltet haben.' : 'Erinnert wird nur, wer zusagt.'}</p></fieldset>
${F.g === '@' ? F.all.length > 1 ? `<fieldset class="who"><legend>Mit wem</legend>${boxes(F.all, F.m).replace(/^<label>.*?<\/label>/, '')}</fieldset><p class="tx sm">Nur ihr seht diesen Treffpunkt in der App.</p>` : '<p class="tx">Noch ist niemand sonst in der Gruppe.</p>' : ''}${sub(F.g) ? `<p class="tx sm">${esc(sub(F.g).m.map(m => m[1]).join(', '))} <button type="button" class="ln" data-tr="edit">Ändern</button></p>` : ''}
<div class="end">${err}<button class="bt">${F.ed ? 'Speichern' : 'Abmachen'}</button></div>`;
    $('tz').value = F.z; if (!$('tz').value) $('tz').selectedIndex = 0;
  }
  const keep = () => { if (!F.sub && $('tz')) Object.assign(F, { z: $('tz').value, o: $('to').value, n: $('tn').value }); if (!F.sub && F.g === '@') F.m = ticked(); F.err = ''; };
  function openForm(z) { F = { ed: null, z: z || '', q: 'o', w: '', x: [], g: '', n: '', m: [], o: '', err: '', sub: null }; soon(15); paintForm(); dlg.showModal(); }
  // Hinweise stehen beim Knopf, der immer zu sehen ist. Weiter oben im Formular blieben sie verdeckt, und der Knopf schien nichts zu tun
  form.noValidate = true;
  form.addEventListener('submit', e => { e.preventDefault(); try { send(); } catch (x) { F.err = `Das hat nicht geklappt (${esc(String(x?.message || x))}).`; paintForm(); } });
  function send() {
    keep();
    if (F.sub) {
      const name = $('ts').value.trim(), m = ticked(); F.sub.name = name; F.sub.m = m;
      if (!name || !m.length) F.err = 'Gib einen Namen ein und wähle mindestens eine Person.';
      else if (subs.some(s => s.id !== F.sub.id && same(s.name, name))) F.err = 'Diesen Namen gibt es schon.';
      else { F.g = window.GROUP.post(F.sub.id, { kg: { name, m, v: Date.now() } }); F.sub = null; update(); }
      return paintForm();
    }
    const at = stamp(F.d, F.t), here = LOC.now;
    if (!(at > Date.now() - 6e5)) { F.err = 'Diese Zeit ist schon vorbei.'; return paintForm(); }
    const ds = days(); if (F.w === 'pick' && ds.length < 2 && later().length) { F.err = 'Wähle mindestens einen weiteren Tag oder «Einmal».'; return paintForm(); }
    if (F.z === '@' && !here?.b) { F.err = 'Dein Standort ist gerade nicht bekannt. Wähle einen Ort.'; return paintForm(); }
    if (F.g === '@' && !F.m.length) { F.err = 'Wähle mindestens eine Person.'; return paintForm(); }
    if (F.ed) return change(at, ds);
    const me = self(), id = window.GROUP.post('', { tp: { at, ...(ds.length > 1 && { r: ds }), t: F.n.trim(), q: F.q, g: F.g === '@' ? '' : F.g, ...(F.g === '@' && { m: [[short(me.pid), me.name], ...F.m] }), o: F.o.trim(), v: Date.now(), ...(F.z === '@' ? { z: '', b: here.b, f: here.f, x: here.x, y: here.y } : { z: F.z }) } });
    dlg.close(); update(); const m = meets.find(m => m.id === id); if (m) { if (m.q !== 'p' && forMe({ ...m, own: false })) PLAN.toggle(row(m).map(x => x.k).join(' ')); notify(m); }
    S.from = ''; if (S.view !== 'gruppe') { view('gruppe'); hash(''); } else dispatchEvent(new Event('meets'));
    $('pan').scrollTop = 0;
  }
  function change(at, ds) {
    const { m, one } = F.ed, me = self(), old = one ? [m] : row(m), rest = one ? row(m).filter(x => x.k !== m.k) : [], here = LOC.now, all = F.all || [];
    if (!old.length || !meets.some(x => old.some(y => y.k === x.k))) { F.err = 'Diesen Treffpunkt gibt es nicht mehr.'; return paintForm(); }
    // Wer schon eingeladen war und hier nicht zur Wahl steht (du selbst, wer eingeladen hat, wer gerade fehlt), bleibt dabei
    const mine = x => x[0] === short(me.pid) || same(x[1], me.name), stay = m.m ? m.m.filter((x, i) => !i || mine(x) || !all.some(([a, n]) => a === x[0] || same(n, x[1]))) : [[short(me.pid), me.name]];
    const p = pack(m, m), to = F.z === '=' ? { z: '', b: p.b, f: p.f, x: p.x, y: p.y, ...(p.p && { p: p.p }) } : F.z === '@' ? { z: '', b: here.b, f: here.f, x: here.x, y: here.y } : { z: F.z };
    const tp = { at, t: F.n.trim(), q: F.q, g: F.g === '@' ? '' : F.g, o: F.o.trim(), v: Date.now(), ...(F.g === '@' && { m: [...stay, ...F.m.filter(x => !stay.some(y => y[0] === x[0] || same(y[1], x[1])))] }), ...to };
    if (back?.id === m.id) { tell = null; flush(); }
    let id = m.id;
    if (rest.length) { window.GROUP.post(m.id, { tp: { ...p, at: rest[0].at, r: rest.map(x => dayOf(x.at)) } }); id = window.GROUP.post('', { tp: { ...tp, u: m.k } }); }
    else window.GROUP.post(id, { tp: { ...tp, ...(ds.length > 1 ? { r: ds } : m.u && { u: m.u }) } });
    dlg.close(); update();
    const now = meets.filter(x => x.id === id), n = now[0]; if (!n) return;
    known.add(n.nk);
    // Schon geplante Erinnerungen kennen den alten Termin. Das Gerät merkt sich darum den neuen (sw.js)
    const list = old.map(x => { const y = one || (old.length < 2 && now.length < 2) ? n : now.find(y => dayOf(y.at) === dayOf(x.at)); return [x.k, y ? dayOf(y.at) : 0, y ? clock(y.at) : '']; }); for (const y of now) if (!list.some(x => x[0] === y.k)) list.push([y.k, dayOf(y.at), clock(y.at)]);
    const moved = list.some((x, i) => i < old.length && (x[1] !== dayOf(old[i].at) || x[2] !== clock(old[i].at))) || now.length !== old.length;
    if (moved || place(n) !== place(m) || site(n) !== site(m) || n.o !== m.o || (n.q === 'p') !== (m.q === 'p')) notify(n, false, false, false, list);
    if (S.sel) draw(false); else dispatchEvent(new Event('meets'));
  }
  // Ändern: one nur dieser Tag einer Serie, sonst alle, die noch kommen
  function openEdit(m, one) {
    const r = row(m), all = r.filter(x => x.at > Date.now() - 6e5), n = one || !all.length ? m : all[0], ds = all.map(x => dayOf(x.at));
    F = { ...F, d: dayOf(n.at), t: clock(n.at), w: '', x: [], ed: { m, one, ser: r.length > 1 } };
    if (!one && ds.length > 1) { F.x = ds.slice(1); F.w = later().length === F.x.length ? 'all' : 'pick'; }
  }
  form.addEventListener('change', e => { if (e.target.id === 'tt') { if (e.target.value) F.t = e.target.value; paintWhen(); } });
  form.addEventListener('click', e => { if (e.target.id === 'tt') try { e.target.showPicker(); } catch {} });
  $('trc').onclick = () => dlg.close();
  document.addEventListener('click', e => {
    const pick = e.target.closest('#pan [data-pick]'); if (pick) { PLAN.toggle(pick.dataset.pick); if (S.sel) draw(false); return; }
    const b = e.target.closest('[data-tr]'), t = b?.dataset.tr, id = b?.dataset.id; if (!t) return; keyed = !e.detail;
    if (t !== 'off') sure = '';
    if (t === 'new') openForm(b.dataset.z);
    if (t === 'chg') { const m = meets.find(m => m.k === b.dataset.k); if (m) { F = { q: m.q || 'o', z: m.z || '=', g: m.m ? '@' : sub(m.g) ? m.g : '', n: m.t, m: m.m || [], o: m.o, err: '', sub: null }; openEdit(m, false); paintForm(); dlg.showModal(); form.scrollTop = 0; } }
    if (t === 'one') { keep(); openEdit(F.ed.m, !!b.dataset.v); paintForm(); if (keyed) form.querySelector(`[data-tr=one][data-v="${b.dataset.v}"]`).focus({ preventScroll: true }); }
    if (t === 'soon') { soon(+b.dataset.m); paintWhen(`[data-tr=soon][data-m="${b.dataset.m}"]`); }
    if (t === 'day') { F.d = +b.dataset.d; paintWhen(`[data-tr=day][data-d="${F.d}"]`); }
    if (t === 'rep') { F.w = b.dataset.w; paintWhen(`[data-tr=rep][data-w="${F.w}"]`); }
    if (t === 'rd') { const d = +b.dataset.d; F.x = F.x.includes(d) ? F.x.filter(x => x !== d) : [...F.x, d]; paintWhen(`[data-tr=rd][data-d="${d}"]`); }
    if (t === 'min') { const m = +b.dataset.m * 6e4, at = stamp(F.d, F.t); setTime(m < 0 ? Math.ceil((at + m) / 3e5) * 3e5 : Math.floor((at + m) / 3e5) * 3e5); paintWhen(`[data-tr=min][data-m="${b.dataset.m}"]`); }
    if (t === 'for') { keep(); F.g = id; paintForm(); }
    if (t === 'must') { keep(); F.q = b.dataset.q; paintForm(); if (keyed) form.querySelector(`[data-q=${F.q}]`).focus({ preventScroll: true }); }
    if (t === 'sub') { keep(); F.sub = { id: '', name: '', m: [] }; paintForm(); $('ts').focus(); }
    if (t === 'edit') { keep(); const s = sub(F.g); F.sub = { id: s.id, name: s.name, m: s.m }; paintForm(); }
    if (t === 'back') { F.sub = null; F.err = ''; paintForm(); }
    if (t === 'gone') { window.GROUP.drop(F.sub.id); F.sub = null; F.g = ''; update(); paintForm(); }
    if (t === 'off') {
      const k = b.dataset.k, m = meets.find(m => m.k === k); if (!b.dataset.x || sure !== k) sure = k; else {
        sure = ''; if (back?.id === id) { tell = null; flush(); }
        const rest = b.dataset.x === 'day' && m ? row(m).filter(x => x !== m) : [];
        if (m && m.at > Date.now()) notify(m, true, false, rest.length > 0); else if (m && !rest.length && row(m)[1]) notify(row(m)[1], true);
        // Nur dieser Tag: Die übrigen bleiben, at rückt auf den nächsten
        if (rest.length) window.GROUP.post(id, { tp: { ...pack(m, m), at: rest[0].at, r: rest.map(x => dayOf(x.at)) } }); else window.GROUP.drop(id);
        update();
      }
      if (S.sel) draw(false); else dispatchEvent(new Event('meets')); }
    if (t === 'go') go(id);
  });
  // Meldung an alle, die der Treffpunkt angeht und die Meldungen eingeschaltet haben
  function notify(m, off, moved, one, list) {
    const ds = one ? [] : row(m).filter(x => x.at > Date.now()).map(x => dayOf(x.at)), s = m.m ? m : sub(m.g), to = window.GROUP.members().filter(p => p.ps && (!s || inSub(s, p))).map(p => p.ps), d = dayOf(m.at), day = d === dayOf(Date.now()) ? 'Heute' : d === dayOf(Date.now()) + 1 ? 'Morgen' : DAYS[d];
    PUSH.tell(to, { t: `${off ? 'Abgesagt' : moved ? 'Verschoben' : list ? 'Geändert' : 'Treffpunkt'}: ${m.t || place(m)}`, b: [`${ds.length > 1 ? run(ds) : day}, ${clock(m.at)}`, m.q === 'p' ? 'Pflicht' : m.q && !off ? 'Optional' : '', m.t ? place(m) : '', m.z ? site(m) : ''].filter(Boolean).join(' · ') + (off ? '' : `. Von ${window.GROUP.name}`), g: one ? m.k : m.nk, u: '#gruppe', ...(list && { n: list }), ...(off && { x: ds.length > 1 ? row(m).map(x => x.k) : [m.k] }) /* so heissen die geplanten Erinnerungen */ }, Math.max(600, (m.at - Date.now()) / 1000));
  }
  const go = id => {
    const m = meets.find(m => m.id === id), p = m && spot(m); if (!m) return;
    if (p) { if (S.sel !== p) select(p); return; }
    S.sel = null; if (S.view === 'programm') { S.from = ''; view('karte'); hash(''); } const out = m.b === 'um'; S.b = out && Math.abs(m.x - 55) < 75 && Math.abs(m.y - 72) < 90 ? '' : m.b; S.f = out ? null : m.f; draw(); frame();
  };
  // Pin auf der Karte angetippt
  addEventListener('pin', e => { const m = meets.find(m => m.id === e.detail); if (m && !m.z && S.view !== 'gruppe') { S.from = ''; view('gruppe'); hash(''); } else go(e.detail); });
  // Pin auf der Karte verschoben. Draussen (p: 2) steht b auf h1, damit ältere Versionen der App den Eintrag lesen können.
  // Die Meldung geht erst hinaus, wenn «Rückgängig» nicht mehr dasteht
  const pack = (m, o) => ({ at: m.at0, ...(m.r && { r: m.r }), t: m.t, g: m.g, o: m.o, ...(m.q && { q: m.q }), ...(m.m && { m: m.m }), v: Date.now(), z: o.z || '', ...(Number.isFinite(o.x) && { b: o.b === 'um' ? 'h1' : o.b, f: o.f, x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 }), ...(o.p && { p: o.p }) });
  const und = $('und'); let late = 0, tell = null, back = null;
  const flush = () => { clearTimeout(late); und.hidden = true; back = null; const f = tell; tell = null; f?.(); };
  addEventListener('pinmove', e => {
    const { id, b, f, x, y, zone } = e.detail, m = meets.find(m => m.id === id); if (!m || !(m.own || window.GROUP.boss)) return;
    const z = !zone ? '' : spot(m)?.z === zone ? m.z : P.find(p => p.z === zone)?.slug || '';
    if (tell && back?.id !== id) flush();
    clearTimeout(late); const first = back?.tp || pack(m, m);
    window.GROUP.post(id, { tp: pack(m, { z, b, f, x, y, p: b === 'um' ? 2 : 1 }) });
    known.add('mv'); try { localStorage.setItem(SEEN, JSON.stringify([...known].slice(-80))); } catch {}
    update(); const n = meets.find(m => m.id === id); back = { id, tp: first }; tell = () => { if (n && n.at > Date.now()) notify(n, false, true); };
    und.firstChild.textContent = n && spot(n) ? `Neu: ${place(n)}, ${site(n)}` : `Neu: ${n ? site(n) : ''}`; und.hidden = false; late = setTimeout(flush, 7000);
  });
  und.lastChild.onclick = () => { clearTimeout(late); und.hidden = true; if (back) { window.GROUP.post(back.id, { tp: { ...back.tp, v: Date.now() } }); update(); } back = tell = null; };
  document.addEventListener('visibilitychange', () => { if (document.hidden && tell) flush(); });
  addEventListener('view', badge); setInterval(update, 30000);
  const mySubs = () => subs.filter(s => inSub(s, self()));
  // Pflicht: Die Erinnerung kommt auch ohne Zusage. Gleiche Form wie PLAN.picked()
  const must = () => meets.filter(m => m.q === 'p' && forMe(m) && !PLAN.has(m.k)).map(m => PLAN.item(m.k));
  const where = m => [m.t || !spot(m) ? place(m) : '', m.z ? site(m) : '', m.o].filter(Boolean).join(' · ');
  return { must, where, end, update, html, at, list, card, mySubs };
})();
