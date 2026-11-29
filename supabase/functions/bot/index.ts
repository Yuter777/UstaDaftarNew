// bot — Telegram webhook (grammY). Faqat: /start, eslatma sozlamalari.
// Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan (config.ts → webhookSecret).
//
// POST /bot/setup (pg_cron, `x-cron-secret`) — botni o‘zi sozlaydi: webhook, buyruqlar,
// menyu tugmasi (Mini App), tavsif. Idempotent: webhook joyida bo‘lsa hech narsa o‘zgarmaydi.
// `?force=1` — baribir qayta o‘rnatish. Shu sababli BOT_TOKEN qo‘shilgach bot o‘zi ishga tushadi.
import { Bot, InlineKeyboard, webhookCallback, type Context } from 'grammy';
import { admin } from '../_shared/admin.ts';
import { botToken, webAppUrl, webhookSecret } from '../_shared/config.ts';
import { isCronRequest } from '../_shared/cron.ts';
import { toLang } from '../_shared/lang.ts';
import { features, SETUP, TEXTS, type BotTexts } from './texts.ts';

const WEB_APP_URL = webAppUrl();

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

function createBot(token: string): Bot {
  const bot = new Bot(token);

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
  return bot;
}

interface Ready {
  bot: Bot;
  secret: string;
  handle: (req: Request) => Promise<Response>;
}
let ready: Promise<Ready> | null = null;

/** Token bo‘lsa — bot (bir marta yaratiladi); bo‘lmasa null */
function getBot(): Promise<Ready> | null {
  const token = botToken();
  if (!token) return null;
  ready ??= webhookSecret(token).then((secret) => {
    const bot = createBot(token);
    return { bot, secret, handle: webhookCallback(bot, 'std/http', { secretToken: secret }) };
  });
  return ready;
}

function webhookUrl(): string {
  const base = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  return `${base}/functions/v1/bot`;
}

/** Webhook, buyruqlar, menyu tugmasi va tavsifni o‘rnatadi (kerak bo‘lsa) */
async function setup({ bot, secret }: Ready, force: boolean) {
  const me = await bot.api.getMe();
  const url = webhookUrl();
  const info = await bot.api.getWebhookInfo();
  // Token almashtirilsa secret ham o‘zgaradi → Telegram 401 oladi → qayta o‘rnatamiz.
  // Faqat yaqindagi xato (cron har 10 daqiqada): eski xato qolib ketsa har safar o‘rnatilmasin.
  const recent = (info.last_error_date ?? 0) > Date.now() / 1000 - 15 * 60;
  const stale = recent && /401|unauthorized/i.test(info.last_error_message ?? '');
  const changed = force || info.url !== url || stale;

  if (changed) {
    await bot.api.setWebhook(url, {
      secret_token: secret,
      allowed_updates: ['message', 'callback_query'],
    });
    for (const s of SETUP) {
      const lc = s.languageCode ? { language_code: s.languageCode } : {};
      await bot.api.setMyCommands(s.commands, lc);
      await bot.api.setMyShortDescription(s.shortDescription, lc);
      await bot.api.setMyDescription(s.description, lc);
    }
    await bot.api.setChatMenuButton({
      menu_button: { type: 'web_app', text: SETUP[0].menuButton, web_app: { url: WEB_APP_URL } },
    });
  }

  return {
    ok: true,
    bot: { id: me.id, username: me.username },
    web_app_url: WEB_APP_URL,
    webhook: {
      url,
      changed,
      pending_update_count: info.pending_update_count,
      last_error_message: changed ? null : (info.last_error_message ?? null),
    },
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const u = new URL(req.url);

  if (u.pathname.endsWith('/setup')) {
    if (!(await isCronRequest(req))) return new Response('unauthorized', { status: 401 });
    const r = getBot();
    if (!r) return Response.json({ ok: false, error: 'BOT_TOKEN sozlanmagan' }, { status: 503 });
    try {
      return Response.json(await setup(await r, u.searchParams.has('force')));
    } catch (e) {
      console.error('bot setup', e);
      return Response.json({ ok: false, error: String(e) }, { status: 502 });
    }
  }

  const r = getBot();
  if (!r) return new Response('BOT_TOKEN sozlanmagan', { status: 503 });
  try {
    return await (await r).handle(req);
  } catch (e) {
    // noto‘g‘ri secret token → 401; boshqa xatoda Telegram qayta yubormasin deb 200
    if (String(e).includes('secret')) return new Response('unauthorized', { status: 401 });
    console.error('bot webhook', e);
    return new Response('ok');
  }
});
