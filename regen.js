// «Let it rain» aus dem Ü18-Panel: Bei jemandem aus der Gruppe regnet es in der App Köpfe.
// Das Bild liegt nie in diesem Repo. Es kommt vom Handy und liegt verschlüsselt in einem eigenen Raum der Gruppe (window.GROUP.heads),
// den die App nur öffnet, wenn es regnet. Ein Kopf ist ein kleines JPEG (j) und dazu der Umriss (r): 72 Abstände von der Mitte.
const RAIN = (() => {
  const KEY = 'better-praisecamp-kopf', DONE = 'better-praisecamp-regen', N = 72, SIZE = 144, SECONDS = 9, CALL = ['Time Has Come', 'Nour shall come down on YOU'];
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const ok = h => !!h && /^[\w-]{22}$/.test(h.k) && /^[A-Za-z0-9+/=]{100,7000}$/.test(h.j) && Array.isArray(h.r) && h.r.length === N && h.r.every(x => Number.isFinite(x) && x >= 0 && x <= 100);
  const told = () => dispatchEvent(new Event('regen')), done = new Set(get(DONE) || []);
  let own = get(KEY), pic = null, text = '', until = 0, busy = false, wet = false; if (!ok(own) || !own.s) own = null; // s: selbst gewählt
  const load = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = src; });
  const sheet = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };

  // Das iPhone macht beim Sichern aus durchsichtig oft schwarz. Ist der Rand rundum einfarbig, gilt er darum als Hintergrund
  function plain(d, M, [l, t, r, b]) {
    const at = (i, j) => (j * M + i) * 4, c = [0, 1, 2].map(k => d[at(l, t) + k]), like = p => d[p + 3] > 128 && Math.abs(d[p] - c[0]) + Math.abs(d[p + 1] - c[1]) + Math.abs(d[p + 2] - c[2]) < 24;
    const edge = []; for (let i = l; i <= r; i++) edge.push([i, t], [i, b]); for (let j = t; j <= b; j++) edge.push([l, j], [r, j]);
    if (edge.filter(([i, j]) => like(at(i, j))).length < edge.length * .85) return;
    while (edge.length) { const [i, j] = edge.pop(); if (i < 0 || j < 0 || i >= M || j >= M) continue; const p = at(i, j); if (!like(p)) continue; d[p + 3] = 0; edge.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  }
  // Aus einem Foto: Ist der Hintergrund durchsichtig oder einfarbig, gilt der Umriss, sonst ein Oval in der Mitte
  async function cut(file) {
    const url = URL.createObjectURL(file); let img; try { img = await load(url); } finally { URL.revokeObjectURL(url); }
    const M = 288, a = sheet(M), x = a.getContext('2d', { willReadFrequently: true }), w = img.naturalWidth, h = img.naturalHeight, small = M / Math.max(w, h);
    x.drawImage(img, (M - w * small) / 2, (M - h * small) / 2, w * small, h * small);
    const d = x.getImageData(0, 0, M, M).data, full = (i, j) => i >= 0 && j >= 0 && i < M && j < M && d[(j * M + i) * 4 + 3] > 128;
    const ix = Math.round((M - w * small) / 2) + 3, iy = Math.round((M - h * small) / 2) + 3; plain(d, M, [ix, iy, M - 1 - ix, M - 1 - iy]);
    const clear = [[ix, iy], [M - ix, iy], [ix, M - iy], [M - ix, M - iy]].filter(([i, j]) => !full(i, j)).length > 2;
    let cx = w / 2, cy = h / 2, half = Math.min(w, h) / 2, r;
    if (clear) {
      let l = M, t = M, R = 0, b = 0; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (full(i, j)) { l = Math.min(l, i); R = Math.max(R, i); t = Math.min(t, j); b = Math.max(b, j); }
      if (R <= l) throw new Error('leer');
      const mx = (l + R) / 2, my = (t + b) / 2, rad = Math.max(R - l, b - t) / 2 + 2;
      r = Array.from({ length: N }, (_, k) => { const s = k / N * 2 * Math.PI; let o = 0; for (let q = 0; q <= rad * 1.42; q++) if (full(Math.round(mx + Math.cos(s) * q), Math.round(my + Math.sin(s) * q))) o = q; return Math.min(100, Math.round((o - 1) / rad * 100)); });
      cx = (mx - (M - w * small) / 2) / small; cy = (my - (M - h * small) / 2) / small; half = rad / small;
    } else r = Array.from({ length: N }, (_, k) => { const s = k / N * 2 * Math.PI; return Math.round(100 / Math.hypot(Math.cos(s) / .76, Math.sin(s) / .98)); });
    const o = sheet(SIZE), y = o.getContext('2d'); y.fillStyle = '#6b5140'; y.fillRect(0, 0, SIZE, SIZE);
    y.imageSmoothingQuality = 'high'; const f = SIZE / 2 / half; y.drawImage(img, SIZE / 2 - cx * f, SIZE / 2 - cy * f, w * f, h * f);
    let j = ''; for (let q = .85; q > .2; q -= .08) { j = o.toDataURL('image/jpeg', q).split(',')[1]; if (j.length < 6000) break; }
    const k = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), head = { k, j, r: r.map(v => Math.max(0, v)) };
    if (!ok(head)) throw new Error('kopf'); return head;
  }
  async function build(h) { // ausgeschnittener Kopf als Zeichenfläche
    const img = await load('data:image/jpeg;base64,' + h.j), c = sheet(SIZE), x = c.getContext('2d'), m = SIZE / 2, p = h.r.map((v, k) => { const s = k / N * 2 * Math.PI; return [m + Math.cos(s) * v / 100 * m, m + Math.sin(s) * v / 100 * m]; });
    x.beginPath(); p.forEach((a, k) => { const b = p[(k + 1) % N], q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!k) { const z = p[N - 1]; x.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } x.quadraticCurveTo(...a, ...q); });
    x.clip(); x.drawImage(img, 0, 0, SIZE, SIZE); return c;
  }

  async function pour(head, who) { // es regnet
    const face = await build(head); if (wet) return; wet = true;
    const box = document.createElement('div'), c = document.createElement('canvas'), b = document.createElement('button'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    box.id = 'rain'; b.type = 'button'; b.innerHTML = `<b>${CALL[0]}</b><span>${CALL[1]}</span>${who ? `<small>von ${esc(who)}</small>` : ''}`; b.setAttribute('aria-label', CALL.join('. ') + (who ? `, von ${who}` : '') + '. Beenden'); box.append(c, b); document.body.append(box);
    const D = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, x = c.getContext('2d'); c.width = W * D; c.height = H * D;
    const drops = Array.from({ length: Math.round(Math.min(60, 26 + W / 30)) }, (_, i) => { const s = 44 + Math.random() * 62; return { s, x: Math.random() * W, at: i < 3 ? i * .15 : Math.random() * (SECONDS - 3), v: H * (.3 + s / 300 + Math.random() * .15), a: Math.random() * 6.3, t: (Math.random() - .5) * 4, w: Math.random() * 6.3 }; }).sort((p, q) => p.s - q.s);
    await new Promise(end => {
      let t0 = 0, raf = 0; const stop = () => { cancelAnimationFrame(raf); clearTimeout(late); end(); }, late = setTimeout(stop, (calm ? 4 : SECONDS + 2) * 1000); b.onclick = stop;
      const put = (d, px, py, a) => { x.setTransform(D, 0, 0, D, px * D, py * D); x.rotate(a); x.drawImage(face, -d.s / 2, -d.s / 2, d.s, d.s); };
      if (calm) { for (const d of drops) put(d, d.x, d.w / 6.3 * H, 0); return; }
      const step = now => {
        t0 ||= now; const t = (now - t0) / 1000; let left = false; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
        for (const d of drops) { const g = t - d.at, y = g * d.v + g * g * 40 - d.s; if (y > H + d.s) continue; left = true; if (g > 0) put(d, d.x + Math.sin(g * 1.6 + d.w) * 14, y, d.a + g * d.t); }
        if (left) raf = requestAnimationFrame(step); else stop();
      };
      raf = requestAnimationFrame(step);
    });
    box.remove(); wet = false;
  }

  // Regnet es bei mir? Auch noch, wenn die App erst später aufgeht, höchstens eine halbe Stunde danach
  let pause = 0;
  async function check() {
    if (busy || wet || Date.now() < pause || document.hidden || !window.GROUP?.on) return;
    const r = window.GROUP.rains.find(r => !r.own && r.to.includes(window.GROUP.pid) && !done.has(r.id)); if (!r) return;
    busy = true;
    try {
      const h = (await window.GROUP.heads()).find(h => h.k === r.k); done.add(r.id); put(DONE, [...done].slice(-60));
      if (ok(h)) await pour(h, r.n);
    } catch { pause = Date.now() + 15000; } // kein Netz: später nochmals
    busy = false;
  }
  addEventListener('gruppe', check);

  // Ohne eigene Wahl gilt der Kopf, der für die Gruppe in Immich liegt (api/album.js), sonst einer, den schon jemand gewählt hat
  let asked = 0;
  async function borrow() {
    if (own || !window.GROUP?.on || Date.now() - asked < 60000) return; asked = Date.now();
    try {
      const r = await fetch('api/album', { method: 'POST', body: JSON.stringify({ r: await window.GROUP.room(), id: await window.GROUP.albumId(), kopf: 1 }), signal: AbortSignal.timeout?.(25000) });
      if (r.ok) { const h = await cut(await r.blob()); if (!own) { own = h; await show(); told(); } return; }
    } catch {}
    try { const h = (await window.GROUP.heads()).find(ok); if (h && !own) { own = h; await show(); told(); } } catch {}
  }
  const show = async () => { pic = own ? (await build(own)).toDataURL() : null; };
  const say = (t, s = 6) => { text = t; until = Date.now() + s * 1000; told(); setTimeout(told, s * 1000 + 50); };
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.hidden = true; document.body.append(input);
  input.addEventListener('change', async () => {
    const f = input.files[0]; input.value = ''; if (!f) return;
    try { own = { ...await cut(f), s: 1 }; put(KEY, own); await show(); say('Kopf gespeichert', 3); } catch { say('Dieses Bild geht nicht, versuche ein anderes'); }
  });
  let last = 0;
  async function send(list, name) {
    if (!own || !list.length) return;
    if (Date.now() - last < 20000) return say('Kurz warten, es regnet noch', 3);
    last = Date.now(); say(`Unterwegs zu ${name} …`, 15);
    try {
      if (!(await window.GROUP.heads()).some(h => h.k === own.k)) await window.GROUP.addHead(own);
      window.GROUP.rain(own.k, list.map(m => m.pid)); say(`Unterwegs zu ${name}. Es regnet, sobald dort die App offen ist.`, 12);
      const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', hourCycle: 'h23' }).format(); // nachts weckt es niemanden
      if (h >= 7 && h < 22) PUSH.tell(list.map(m => m.ps).filter(Boolean), { t: CALL[0], b: `${CALL[1]}. Öffne die App.`, g: 'regen', u: '#karte' }, 1800);
    } catch { last = 0; say('Das hat nicht geklappt. Versuche es nochmals.'); }
  }
  show().then(told, () => { own = null; });

  return {
    pick: () => input.click(), test: () => { if (own && !wet) pour(own, ''); },
    send(pid) { const all = window.GROUP.members(), l = pid === 'alle' ? all : all.filter(m => m.pid === pid); send(l, pid === 'alle' ? 'allen' : l[0]?.name); },
    // Abschnitt im Ü18-Panel
    html() {
      borrow(); const row = (k, t, x, i = '') => `<button class="sw${i && ' rh'}" data-ue="${k}">${i}<span><b>${esc(t)}</b>${x && `<small>${esc(x)}</small>`}</span></button>`, all = window.GROUP?.on ? window.GROUP.members() : [];
      return `<h2>Let it rain</h2><div class="bx">${row('kopf', pic ? 'Anderer Kopf' : 'Kopf wählen', pic ? 'Diesen Kopf lässt du regnen' : 'Am besten ein Bild mit durchsichtigem Hintergrund', pic ? `<img src="${pic}" alt="" width="48" height="48">` : '')}${pic ? row('nass', 'Bei mir ausprobieren', '') + (all.length ? (all.length > 1 ? row('regen:alle', 'Bei allen regnen lassen', '') : '') + all.map(m => row('regen:' + m.pid, `Bei ${m.name} regnen lassen`, '')).join('') : `<p class="tx">${window.GROUP?.on ? 'In deiner Gruppe ist noch niemand sonst.' : 'Für andere brauchst du eine Gruppe.'}</p>`) : ''}</div>${Date.now() < until ? `<p class="tx" role="status">${esc(text)}</p>` : ''}`;
    }
  };
})();
