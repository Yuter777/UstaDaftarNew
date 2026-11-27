// public-report — ulashilgan link (/share/:token) uchun ommaviy hisobot. Faqat o‘qish.
// GET ?token=...  yoki  POST { token }  → SharedView | 404
// Faqat shu odamga tegishli maydonlar qaytariladi (boshqa odamlarning ismi va puli chiqmaydi).
import { admin } from '../_shared/admin.ts';
import { json, preflight } from '../_shared/cors.ts';
import { buildSharedView, clientIp, hashKey, TOKEN_RE } from './report.ts';

const LIMIT_PER_MIN = 30;

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;

  let token = new URL(req.url).searchParams.get('token');
  if (!token && req.method === 'POST') {
    try {
      token = ((await req.json()) as { token?: string }).token ?? null;
    } catch {
      /* body yo‘q */
    }
  }

  const db = admin();
  const ip = clientIp(req);
  const { data: allowed, error: rlErr } = await db.rpc('hit_rate_limit', {
    p_key: `pr:${await hashKey(ip)}`,
    p_limit: LIMIT_PER_MIN,
    p_window_sec: 60,
  });
  if (rlErr) console.error('rate limit', rlErr);
  if (allowed === false) return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '60' });

  if (!token || !TOKEN_RE.test(token)) return json(req, { error: 'not_found' }, 404);

  try {
    const view = await buildSharedView(db, token);
    if (!view) return json(req, { error: 'not_found' }, 404);
    return json(req, view, 200, { 'Cache-Control': 'no-store' });
  } catch (e) {
    console.error('public-report', e);
    return json(req, { error: 'server' }, 500);
  }
});
