// bot — Telegram webhook (grammY). Faqat: /start, eslatma sozlamalari.
// Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan (BOT_WEBHOOK_SECRET).
import { Bot, InlineKeyboard, webhookCallback, type Context } from 'grammy';
import { admin, requireEnv } from '../_shared/admin.ts';
import { toLang } from '../_shared/lang.ts';
import { features, TEXTS, type BotTexts } from './texts.ts';

const bot = new Bot(requireEnv('BOT_TOKEN'));
const WEB_APP_URL = requireEnv('WEB_APP_URL');

interface Prof {
  id: string;
  lang: string | null;
  notify_attendance: boolean;
  notify_promise: boolean;
}

async function profileOf(telegramId: number): Promise<Prof | null> {
  const { data } = await admin()
    .from('profiles')
    .select('id, lang, notify_attendance, notify_promise')
    .eq('telegram_id', telegramId)
    .maybeSingle();
  return (data as Prof | null) ?? null;
}

/** Profildagi til (ilovada tanlangan); profil yo‘q bo‘lsa — Telegram tili */
function textsFor(prof: Prof | null, from?: { language_code?: string }): BotTexts {
  return TEXTS[toLang(prof?.lang ?? from?.language_code)];
}

const openKeyboard = (T: BotTexts) => new InlineKeyboard().webApp(T.open, WEB_APP_URL);

const notifyKeyboard = (T: BotTexts, p: Prof) =>
  new InlineKeyboard()
    .text(T.notifyAttendance(p.notify_attendance), 'n:att')
    .row()
    .text(T.notifyPromise(p.notify_promise), 'n:pr');

bot.command('start', async (ctx) => {
  const T = textsFor(ctx.from ? await profileOf(ctx.from.id) : null, ctx.from);
  return ctx.reply(T.start, { reply_markup: openKeyboard(T) });
});

bot.command('eslatmalar', async (ctx) => {
  if (!ctx.from) return;
  const prof = await profileOf(ctx.from.id);
  const T = textsFor(prof, ctx.from);
  if (!prof) return ctx.reply(T.noProfile, { reply_markup: openKeyboard(T) });
  return ctx.reply(T.notifyTitle, { reply_markup: notifyKeyboard(T, prof) });
});

bot.callbackQuery(/^n:(att|pr)$/, async (ctx: Context) => {
  const from = ctx.from;
  if (!from) return;
  const col = ctx.match?.[1] === 'att' ? 'notify_attendance' : 'notify_promise';
  const prof = await profileOf(from.id);
  const T = textsFor(prof, from);
  if (!prof) return ctx.answerCallbackQuery({ text: T.noProfile });
  await admin()
    .from('profiles')
    .update({ [col]: !prof[col] })
    .eq('id', prof.id);
  const fresh = await profileOf(from.id);
  await ctx.answerCallbackQuery({ text: T.saved });
  if (fresh) {
    await ctx.editMessageReplyMarkup({ reply_markup: notifyKeyboard(T, fresh) }).catch(() => {});
  }
});

if (features.groupAttendance) {
  // TODO(keyinroq): guruhdagi "keldim / kelmadim / ketaman" xabarlaridan davomat belgilash
}

// Shaxsiy chatdagi boshqa xabarlarga — qisqa ishora
bot.on('message', async (ctx) => {
  if (ctx.chat.type !== 'private') return;
  const T = textsFor(ctx.from ? await profileOf(ctx.from.id) : null, ctx.from);
  return ctx.reply(T.hint, { reply_markup: openKeyboard(T) });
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
