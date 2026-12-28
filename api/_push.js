// Web Push für api/push.js und api/ping.js. Den Inhalt verschlüsselt schon das Handy, das die Meldung auslöst (push.js),
// für genau ein Empfängergerät (RFC 8291). Der Server unterschreibt nur mit VAPID_KEY und reicht weiter, lesen kann er nichts.
import { createPrivateKey, sign } from 'node:crypto';

const PUB = 'BFy0sC5OcKE6w2hn1EdVNle8otB1Tu-4EFOVTy0C0GJzoMgnmxyi2Np4Lv3leddjNEjFTZsSk67PlpoxvLvKBx4'; // gleich wie in push.js
// Nur echte Push-Dienste, sonst liesse sich der Server für Anfragen an beliebige Adressen missbrauchen
const HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
export const goodUrl = e => { try { const u = new URL(e); return typeof e === 'string' && e.length < 700 && u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname); } catch { return false; } };
export const goodText = c => typeof c === 'string' && /^[\w-]{120,2000}$/.test(c);

let key = null;
function vapid(origin) {
  const p = Buffer.from(PUB, 'base64url'), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  key ||= createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url'), d: process.env.VAPID_KEY } });
  const t = `${b({ typ: 'JWT', alg: 'ES256' })}.${b({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://praisecamp.wnw.li' })}`;
  return `vapid t=${t}.${sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${PUB}`;
}
// Antwort des Push-Dienstes: 201 angenommen, 404 und 410 heisst, dieses Gerät gibt es nicht mehr
export async function push(e, c, ttl) {
  const r = await fetch(e, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), body: Buffer.from(c, 'base64url'), headers: { Authorization: vapid(new URL(e).origin), TTL: String(Math.max(0, Math.round(ttl))), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' } });
  if (!r.ok) console.warn('Push:', new URL(e).hostname, r.status, (await r.text()).slice(0, 120));
  return r.status;
}
