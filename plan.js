// "Ich gehe hin": Angebote aus dem Programm auswählen und sehen, wer aus der Gruppe wo hingeht.
// Die Auswahl liegt auf diesem Gerät. In einer Gruppe schickt group.js sie verschlüsselt an die anderen.
const PLAN = (() => {
  const KEY = 'better-praisecamp-plan', ITEMS = new Map(), SHORT = { 27: 'So', 28: 'Mo', 29: 'Di', 30: 'Mi', 31: 'Do', 32: 'Fr' };
  // Kurze Kennung aus Tag, Beginn und Titel. Ändert sich eines davon im Programm, fällt eine alte Auswahl weg.
  const id = (d, a, t) => { let h = 2166136261; for (const c of `${d}|${a}|${t}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
  const add = (d, a, b, t, slug) => { const k = id(d, a, t); if (!ITEMS.has(k)) ITEMS.set(k, { k, d, a, b, t, slug }); return k; };
  for (const x of EVENTS) add(x[0], x[1], x[2], x[3], placeOf(x)?.slug);
  // Programmpunkte ohne einzelne Angebote, bei denen man trotzdem die Wahl hat
  const CHOICE = /^(Morgensport|Strasseneinsatz|Jesus-Marsch|SPEAKER|Konzert|Ü18 Lounge)|Night/;

  let mine = new Set(), friends = [], me = null;
  const load = () => { try { mine = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { mine = new Set(); } };
  load();
  const tell = () => dispatchEvent(new Event('plan'));
  addEventListener('storage', e => { if (e.key === KEY) { load(); tell(); } });

  // Zwei Kennungen für dasselbe: die alte zählt weiter, neu gewählt wird immer k. Andere Handys können die alte noch senden
  const OLD = {}, has = (set, k) => set.has(k) || (k in OLD && set.has(OLD[k]));
  const same = (old, k) => { OLD[k] = old; ITEMS.delete(old); if (mine.delete(old)) { mine.add(k); try { localStorage.setItem(KEY, JSON.stringify([...mine])); } catch {} } return k; };

  const span = x => [min(x.a), x.b ? min(x.b) : min(x.a) + 60];
  const open = x => { const n = now(); return x.d > n.day || (x.d === n.day && n.m < span(x)[1]); };
  const who = k => [...(mine.has(k) ? [{ name: 'Du', color: me?.color || '#2f8fff' }] : []), ...friends.filter(f => has(f.p, k))];
  // Alle Namen, jeder mit seinem Farbpunkt
  const crowd = (k, t) => { const a = who(k); return a.length ? `<span class="gw">${t ? `<small>${esc(t)}</small>` : ''}${a.map(x => `<span><i style="--c:${x.color}"></i>${esc(x.name)}</span>`).join(' ')}</span>` : ''; };
  // Was du zur gleichen Zeit auch noch gewählt hast
  const sure = x => mine.has(x.k) || x.must; // Pflicht-Treffpunkte zählen auch ohne Auswahl
  const clash = k => { const x = ITEMS.get(k); if (!x || !sure(x)) return ''; const [a, b] = span(x), o = [...ITEMS.values()].find(y => y !== x && sure(y) && y.d === x.d && span(y)[0] < b && a < span(y)[1]); return o ? `<span class="cl2">Gleichzeitig ${o.must ? 'Pflicht' : 'gewählt'}: ${esc(o.t)}</span>` : ''; };
  // ks: mehrere auf einmal, für einen Treffpunkt an mehreren Tagen
  const tick = (k, ks = [k]) => { const on = ks.every(i => mine.has(i)); return `<button class="go" data-pick="${ks.join(' ')}" aria-pressed="${on}" aria-label="${on ? 'Du gehst hin' : 'Ich gehe hin'}: ${esc(ITEMS.get(k).t)}${ks.length > 1 ? ', alle Tage' : ''}"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${on ? 'M4 10.500l4 4 8-9' : 'M10 4v12M4 10h12'}"/></svg></button>`; };
  // Übersicht für den Bereich "Gruppe"
  function list() {
    const a = [...ITEMS.values()].filter(x => open(x) && who(x.k).length && !x.meet).sort((x, y) => x.d - y.d || x.a.localeCompare(y.a) || who(y.k).length - who(x.k).length);
    return `<h2>Wer geht wohin</h2>${a.length ? `<div class="gr">${a.map(x => `<button class="p wh" ${x.slug ? `data-p="${x.slug}"` : 'data-g="prog"'}><time>${SHORT[x.d]}<br>${x.a}</time><span><b>${esc(x.t)}</b>${crowd(x.k)}</span></button>`).join('')}</div>` : ''}<button class="bt q" data-g="prog">Im Programm auswählen</button>`;
  }
  return {
    id, add, same, CHOICE,
    // Treffpunkte aus treff.js: kommen und gehen
    meet(a) { for (const [k, x] of ITEMS) if (x.meet) ITEMS.delete(k); for (const x of a) ITEMS.set(x.k, x);
      // Geänderte Treffpunkte haben eine neue Kennung, die Zusage zieht mit
      let n = 0; for (const x of a) if (x.o && !ITEMS.has(x.o)) { OLD[x.k] = x.o; if (mine.delete(x.o)) { mine.add(x.k); n++; } } else delete OLD[x.k];
      if (n) try { localStorage.setItem(KEY, JSON.stringify([...mine])); } catch {}
      this.last = ''; tell(); },
    who, crowd, clash, tick, list,
    toggle(k) { const ks = k.split(' ').filter(i => ITEMS.has(i)), on = ks.every(i => mine.has(i)); if (!ks.length) return; for (const i of ks) on ? mine.delete(i) : mine.add(i); try { localStorage.setItem(KEY, JSON.stringify([...mine])); } catch {} tell(); },
    // Für die Erinnerungen in push.js
    has: k => mine.has(k), item: k => ITEMS.get(k),
    picked: () => [...mine].map(k => ITEMS.get(k)).filter(Boolean),
    // Feste Pflicht aus dem Camp-Programm (countdown.js), die Pflicht-Treffpunkte kennt treff.js
    must: () => [...ITEMS.values()].filter(x => x.must && !x.meet),
    // Nur was noch kommt, höchstens 60 Einträge
    get pack() { return [...mine].filter(k => ITEMS.has(k) && open(ITEMS.get(k))).slice(-60).join('.'); },
    group(self, others) { const s = JSON.stringify([self, others.map(f => [f.name, f.color, [...f.p]])]); if (s === this.last) return; this.last = s; me = self; friends = others; tell(); }
  };
})();
