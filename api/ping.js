// Fällige Erinnerung aus der Warteschlange. Von aussen nicht erreichbar, nur Vercel Queues ruft das auf (vercel.json).
import { getCache } from '@vercel/functions';
import { handleCallback } from '@vercel/queue';
import { push } from './_push.js';

const LATE = 10 * 60000; // danach hat es schon angefangen
export const POST = handleCallback(async m => {
  if (Date.now() > m.t + LATE) return;
  const cache = getCache(), id = 'push:' + m.i, now = await cache.get(id);
  // Abgewählt, verschoben oder das Gerät hat eine neue Adresse. Fehlt die Liste ganz, wird lieber gemeldet
  if (now && (now.q[m.k] !== m.t || now.e !== m.e)) return;
  const s = await push(m.e, m.c, (m.t + LATE - Date.now()) / 1000);
  if (s === 429 || s >= 500) throw new Error('Push ' + s);
  console.log('Erinnerung', s);
  if (now) { delete now.q[m.k]; await cache.set(id, now, { ttl: 7 * 86400, name: 'push' }); } // nie zweimal
}, { retry: (e, { deliveryCount }) => deliveryCount > 6 ? { acknowledge: true } : { afterSeconds: 20 * deliveryCount } });
