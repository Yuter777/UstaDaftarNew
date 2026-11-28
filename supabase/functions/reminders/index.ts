// reminders — pg_cron chaqiradi (har kuni):
//   13:00 UTC (18:00 Toshkent) { kind: 'attendance' } — bugun davomati belgilanmagan obyektlar
//   04:00 UTC (09:00 Toshkent) { kind: 'promise' }    — mijoz bugun pul berishga va’da qilgan
// Himoya: `x-cron-secret` = CRON_SECRET. Har bir eslatma kuniga bir marta (reminder_log).
// O‘chirib qo‘yish: botda /eslatmalar (profiles.notify_*).
import { admin, requireEnv } from '../_shared/admin.ts';
import { appUrl, sendMessage } from '../_shared/tg.ts';
import { tashkentToday } from '../fx-rate/cbu.ts';
import { buildMessages, type Kind, type TargetRow } from './logic.ts';

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function targets(kind: Kind, date: string): Promise<TargetRow[]> {
  const fn = kind === 'attendance' ? 'reminder_targets_attendance' : 'reminder_targets_promise';
  const out: TargetRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin()
      .rpc(fn, { p_date: date })
      .range(from, from + 999);
    if (error) throw error;
    const rows = (data ?? []) as TargetRow[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

Deno.serve(async (req) => {
  const secret = req.headers.get('x-cron-secret') ?? '';
  if (!safeEqual(secret, requireEnv('CRON_SECRET'))) {
    return new Response('unauthorized', { status: 401 });
  }
  let kind: Kind;
  try {
    const b = (await req.json()) as { kind?: string };
    if (b.kind !== 'attendance' && b.kind !== 'promise') throw new Error('kind');
    kind = b.kind;
  } catch {
    return new Response('bad request', { status: 400 });
  }

  const token = requireEnv('BOT_TOKEN');
  const webApp = requireEnv('WEB_APP_URL');
  const today = tashkentToday();
  const db = admin();

  try {
    const msgs = buildMessages(kind, await targets(kind, today));
    let sent = 0;
    for (const m of msgs) {
      // kuniga bir marta: log allaqachon bo‘lsa (primary key) — o‘tkazib yuboramiz
      const { error: le } = await db
        .from('reminder_log')
        .insert({ user_id: m.userId, kind, date: today });
      if (le) continue;
      const r = await sendMessage(token, m.telegramId, m.text, [
        [{ text: m.button, web_app: { url: appUrl(webApp, m.path) } }],
      ]);
      // 403 — foydalanuvchi botni bloklagan yoki /start bosmagan: e’tiborsiz
      if (r.ok) sent++;
    }
    return Response.json({ kind, candidates: msgs.length, sent });
  } catch (e) {
    console.error('reminders', e);
    return new Response('error', { status: 500 });
  }
});
