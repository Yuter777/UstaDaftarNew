// bot — Telegram webhook (grammY). Faqat: /start, eslatma sozlamalari.
// Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan (BOT_WEBHOOK_SECRET).
import { Bot, InlineKeyboard, webhookCallback, type Context } from 'grammy';
import { admin, requireEnv } from '../_shared/admin.ts';
import { features, T } from './texts.ts';

const bot = new Bot(requireEnv('BOT_TOKEN'));
const WEB_APP_URL = requireEnv('WEB_APP_URL');

const openKeyboard = () => new InlineKeyboard().webApp(T.open, WEB_APP_URL);

async function notifyKeyboard(telegramId: number): Promise<InlineKeyboard | null> {
  const { data } = await admin()
    .from('profiles')
    .select('notify_attendance, notify_promise')
    .eq('telegram_id', telegramId)
    .maybeSingle();
  if (!data) return null;
  return new InlineKeyboard()
    .text(T.notifyAttendance(data.notify_attendance), 'n:att')
    .row()
    .text(T.notifyPromise(data.notify_promise), 'n:pr');
}

bot.command('start', (ctx) => ctx.reply(T.start, { reply_markup: openKeyboard() }));

bot.command('eslatmalar', async (ctx) => {
  if (!ctx.from) return;
  const kb = await notifyKeyboard(ctx.from.id);
  if (!kb) return ctx.reply(T.noProfile, { reply_markup: openKeyboard() });
  return ctx.reply(T.notifyTitle, { reply_markup: kb });
});

bot.callbackQuery(/^n:(att|pr)$/, async (ctx: Context) => {
  const from = ctx.from;
  if (!from) return;
  const col = ctx.match?.[1] === 'att' ? 'notify_attendance' : 'notify_promise';
  const db = admin();
  const { data } = await db
    .from('profiles')
    .select('id, notify_attendance, notify_promise')
    .eq('telegram_id', from.id)
    .maybeSingle();
  if (!data) return ctx.answerCallbackQuery({ text: T.noProfile });
  await db
    .from('profiles')
    .update({ [col]: !data[col] })
    .eq('id', data.id);
  const kb = await notifyKeyboard(from.id);
  await ctx.answerCallbackQuery({ text: T.saved });
  if (kb) await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {});
});

if (features.groupAttendance) {
  // TODO(keyinroq): guruhdagi "keldim / kelmadim / ketaman" xabarlaridan davomat belgilash
}

// Shaxsiy chatdagi boshqa xabarlarga — qisqa ishora
bot.on('message', (ctx) => {
  if (ctx.chat.type !== 'private') return;
  return ctx.reply(T.hint, { reply_markup: openKeyboard() });
});

bot.catch((e) => console.error('bot', e.error));

const handle = webhookCallback(bot, 'std/http', {
  secretToken: requireEnv('BOT_WEBHOOK_SECRET'),
});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  try {
    return await handle(req);
  } catch (e) {
    // noto‘g‘ri secret token → 401; boshqa xatoda Telegram qayta yubormasin deb 200
    if (String(e).includes('secret')) return new Response('unauthorized', { status: 401 });
    console.error('bot webhook', e);
    return new Response('ok');
  }
});
