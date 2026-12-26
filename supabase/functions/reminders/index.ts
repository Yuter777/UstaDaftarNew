// reminders — pg_cron chaqiradi (har kuni):
//   13:00 UTC (18:00 Toshkent) { kind: 'attendance', stage: 'evening' } — bugun belgilanmagan,
//                              ilovani bugun umuman ochmagan egalar
//   17:00 UTC (22:00 Toshkent) { kind: 'attendance', stage: 'late' } — ilovani ochgan, lekin
//                              hali belgilamagan egalar
//   04:00 UTC (09:00 Toshkent) { kind: 'promise' }    — mijoz bugun pul berishga va’da qilgan
// Faqat ishlayotgan obyektlar (SQL: faol, odami bor, oxirgi 14 kunda belgilangan yoki yangi).
// Himoya: `x-cron-secret` = CRON_SECRET yoki Vault’dagi cron_secret (cron.ts).
// Har bir eslatma kuniga bir marta (reminder_log).
// O‘chirib qo‘yish: botda /eslatmalar (profiles.notify_*).
import { admin } from '../_shared/admin.ts';
import { botToken, webAppUrl } from '../_shared/config.ts';
import { isCronRequest } from '../_shared/cron.ts';
import { appUrl, sendMessage } from '../_shared/tg.ts';
import { tashkentToday } from '../fx-rate/cbu.ts';
import {
  buildMessages,
  forStage,
  type Kind,
  parseStage,
  type Stage,
  type TargetRow,
} from './logic.ts';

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
  if (!(await isCronRequest(req))) {
    return new Response('unauthorized', { status: 401 });
  }
  let kind: Kind;
  let stage: Stage;
  try {
    const b = (await req.json()) as { kind?: string; stage?: string };
    if (b.kind !== 'attendance' && b.kind !== 'promise') {
      throw new Error('kind');
    }
    kind = b.kind;
    stage = parseStage(b.stage);
  } catch {
    return new Response('bad request', { status: 400 });
  }

  const token = botToken();
  if (!token) return new Response('BOT_TOKEN sozlanmagan', { status: 503 });
  const webApp = webAppUrl();
  const today = tashkentToday();
  const db = admin();

  try {
    const rows = await targets(kind, today);
    const msgs =
      kind === 'attendance'
        ? buildMessages(kind, forStage(rows, stage), stage)
        : buildMessages(kind, rows);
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
    return Response.json({
      kind,
      stage: kind === 'attendance' ? stage : undefined,
      candidates: msgs.length,
      sent,
    });
  } catch (e) {
    console.error('reminders', e);
    return new Response('error', { status: 500 });
  }
});
