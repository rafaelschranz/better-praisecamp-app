// Meldungen aufs Handy, auch bei geschlossener App: neuer Treffpunkt für dich und 10 Minuten vor allem, was du ausgewählt hast.
// Web-Apps können keine Meldung selbst vorplanen, darum wartet sie auf dem Server (api/push.js). Der Text wird hier für das
// Empfängergerät verschlüsselt (RFC 8291, aes128gcm), der Server kennt nur Zeit und Adresse beim Push-Dienst.
const PUSH = (() => {
  const KEY = 'better-praisecamp-push', PUB = 'BFy0sC5OcKE6w2hn1EdVNle8otB1Tu-4EFOVTy0C0GJzoMgnmxyi2Np4Lv3leddjNEjFTZsSk67PlpoxvLvKBx4', EARLY = 6e5;
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const utf = s => new TextEncoder().encode(s), join = (...a) => new Uint8Array(a.flatMap(u => [...new Uint8Array(u)]));
  let D = null, state = '', busy = false, timer = 0; try { D = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const save = () => { try { D ? localStorage.setItem(KEY, JSON.stringify(D)) : localStorage.removeItem(KEY); } catch {} };
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, ios = /iPhone|iPad/.test(navigator.userAgent);
  const on = () => !!D?.sub && can && Notification.permission === 'granted';

  async function seal(sub, data) {
    const [, p, a] = sub, hk = async (ikm, salt, info, n) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8);
    const to = raw(p), own = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = await crypto.subtle.exportKey('raw', own.publicKey), salt = crypto.getRandomValues(new Uint8Array(16));
    const both = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', to, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, own.privateKey, 256);
    const ikm = await hk(both, raw(a), join(utf('WebPush: info\0'), to, pub), 32), cek = await hk(ikm, salt, utf('Content-Encoding: aes128gcm\0'), 16), iv = await hk(ikm, salt, utf('Content-Encoding: nonce\0'), 12);
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(utf(JSON.stringify(data)), [2]));
    return b64(join(salt, [0, 0, 16, 0, 65], pub, c));
  }
  async function call(body) {
    const r = await fetch('api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(15000) });
    if (!r.ok) throw new Error(r.status); return r.json();
  }
  // subs: Geräte, die es betrifft. data: t Titel, b Text, g Kennung (gleiche ersetzen sich), u Adresse in der App, x abgesagt
  async function tell(subs, data, ttl) {
    if (!subs.length) return;
    const to = await Promise.all(subs.map(async s => ({ e: s[0], c: await seal(s, data) })));
    for (let i = 0; i < 4; i++) { try { return (await call({ to, ttl })).s; } catch (e) { if (/^4/.test(e.message)) return; await new Promise(ok => setTimeout(ok, 3000 * (i + 1))); } }
  }

  // Alles Gewählte, das noch kommt. Treffpunkte kennt die App erst, wenn die Gruppe geladen ist, vorher nichts ändern
  // x.r: ein paar Sekunden, die sich mit dem Ort ändern. Ein verschobener Treffpunkt gilt so als neue Erinnerung
  const start = x => Date.parse(`${x.d === 32 ? '2027-01-01' : '2026-12-' + x.d}T${x.a}:00+01:00`);
  async function sync() {
    if (busy) return later();
    if (!on() || (window.GROUP?.on && !window.GROUP.ready)) return;
    const list = [...PLAN.picked(), ...PLAN.must(), ...TREFF.must(), ...(typeof NIGHT === 'undefined' ? [] : NIGHT.beds())].map(x => ({ x, t: start(x) - EARLY + (x.r || 0) })).filter(x => x.t > Date.now()).sort((a, b) => a.t - b.t).slice(0, 80);
    const sig = JSON.stringify([D.sub[0], list.map(({ x, t }) => [x.k, t])]); if (sig === D.sig) return;
    busy = true; const me = D;
    try {
      const items = await Promise.all(list.map(async ({ x, t }) => { const p = P.find(p => p.slug === x.slug); return { k: x.k, t, c: await seal(D.sub, { t: `In 10 Minuten: ${x.t}`, b: [x.a, p && !x.t.includes(p.name) ? p.name : '', p ? spotName(Z[p.z].b, Z[p.z].f) : ''].filter(Boolean).join(' · '), g: x.k, u: p ? '#' + p.slug : x.meet ? '#gruppe' : '#programm' }) }; }));
      await call({ i: D.i, e: D.sub[0], items }); if (D === me) { D.sig = sig; save(); }
    } catch { later(30000); }
    busy = false;
  }
  function later(ms = 1500) { clearTimeout(timer); timer = setTimeout(sync, ms); }

  async function subscribe() {
    const r = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 10000, new Error('sw')))]);
    const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(PUB) }), j = s.toJSON();
    return [j.endpoint, j.keys.p256dh.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), j.keys.auth.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')];
  }
  const told = () => dispatchEvent(new Event('push'));
  async function toggle() {
    if (busy) return;
    if (on()) {
      const old = D; D = null; save(); state = ''; told();
      try { await call({ i: old.i, e: old.sub[0], items: [] }); } catch {}
      try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe(); } catch {}
      return;
    }
    state = 'Wird eingeschaltet …'; told();
    try {
      // Die Frage muss direkt auf das Antippen folgen, sonst zeigt das iPhone sie nicht
      if (await Notification.requestPermission() !== 'granted') { state = ''; return told(); }
      const sub = await subscribe(); D = { i: D?.i || b64(crypto.getRandomValues(new Uint8Array(16))), sub, sig: '' }; save(); state = ''; told(); later(0);
      const s = await tell([sub], { t: 'Meldungen sind eingeschaltet', b: 'So sieht es aus, wenn bald etwas beginnt.', g: 'ein', u: '#einstellungen' }, 300);
      if (s?.[0] !== 201) { state = 'Eingeschaltet, aber die Probemeldung kam nicht durch'; told(); }
    } catch { state = 'Das hat nicht geklappt, versuche es nochmals'; told(); }
  }
  // Die Adresse eines Geräts kann wechseln
  if (on()) subscribe().then(s => { if (D && s[0] !== D.sub[0]) { D.sub = s; D.sig = ''; save(); told(); } later(); }).catch(() => {});
  for (const e of ['plan', 'meets', 'night']) addEventListener(e, () => later());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
  navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data?.go === 'string' && /^#[\w-]+$/.test(e.data.go)) location.hash = e.data.go; });

  return {
    get on() { return on(); }, get sub() { return on() ? D.sub : null; }, toggle, tell, sync,
    // Zeile in den Einstellungen
    get text() {
      if (state) return state;
      if (!can) return ios ? navigator.standalone ? 'Braucht iOS 16.4 oder neuer' : 'Lege die App zuerst auf den Home-Bildschirm' : 'Dieser Browser kann das nicht';
      if (Notification.permission === 'denied') return 'Auf dem Handy gesperrt, erlaube Mitteilungen für diese App';
      return on() ? '10 Minuten vorher und bei neuen Treffpunkten' : 'Vor dem Start und bei neuen Treffpunkten';
    },
    get offer() { return can && !on() && !state && Notification.permission !== 'denied'; }
  };
})();
