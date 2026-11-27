// fx-rate — Markaziy bank USD kursi (fx_rates jadvalida keshlanadi).
// GET ?date=YYYY-MM-DD  yoki  POST { date }  → { rate, date, source: 'cbu', stale? }
import { admin } from '../_shared/admin.ts';
import { json, preflight } from '../_shared/cors.ts';
import { parseCbu, tashkentToday } from './cbu.ts';

const CCY = 'USD';

async function fetchCbu(date: string): Promise<{ rate: number; date: string } | null> {
  const url = `https://cbu.uz/uz/arkhiv-kursov-valyut/json/${CCY}/${date}/`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    return parseCbu(await res.json());
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;

  let date: string | null = new URL(req.url).searchParams.get('date');
  if (!date && req.method === 'POST') {
    try {
      const b = (await req.json()) as { date?: string };
      date = b.date ?? null;
    } catch {
      /* body yo‘q */
    }
  }
  const today = tashkentToday();
  if (!date) date = today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return json(req, { error: 'bad_date' }, 400);
  }
  if (date > today) date = today;

  const db = admin();
  const cached = await db
    .from('fx_rates')
    .select('date, rate')
    .eq('ccy', CCY)
    .eq('date', date)
    .maybeSingle();
  if (cached.data) {
    return json(req, { rate: Number(cached.data.rate), date, source: 'cbu' }, 200, {
      'Cache-Control': 'public, max-age=3600',
    });
  }

  const fresh = await fetchCbu(date);
  if (fresh) {
    await db.from('fx_rates').upsert({ date, ccy: CCY, rate: fresh.rate });
    return json(req, { rate: fresh.rate, date, source: 'cbu' }, 200, {
      'Cache-Control': 'public, max-age=3600',
    });
  }

  // cbu.uz ishlamayapti — oxirgi saqlangan kurs
  const last = await db
    .from('fx_rates')
    .select('date, rate')
    .eq('ccy', CCY)
    .lte('date', date)
    .order('date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last.data) {
    return json(req, {
      rate: Number(last.data.rate),
      date: last.data.date,
      source: 'cbu',
      stale: true,
    });
  }
  return json(req, { error: 'unavailable' }, 503);
});
