import { GET as g, POST as p } from './group.js';
export async function GET(req) {
  const u = new URL(req.url), i = u.searchParams.get('i'), r = 'ab'.repeat(32);
  const x = i ? await p(new Request(u, { method: 'POST', body: JSON.stringify({ r, i, c: u.searchParams.get('c') || '' }) })) : await g(new Request(`${u.origin}/api/group?r=${r}`));
  return Response.json({ region: process.env.VERCEL_REGION, status: x.status, body: await x.json() });
}
