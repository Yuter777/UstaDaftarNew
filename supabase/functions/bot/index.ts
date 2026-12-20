// bot — Telegram webhook (grammY). Faqat: /start (qo‘llanma videosi bilan), /qollanma, eslatma sozlamalari.
// Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan (config.ts → webhookSecret).
//
// POST /bot/setup (pg_cron, `x-cron-secret`) — botni o‘zi sozlaydi: webhook, buyruqlar,
// menyu tugmasi (Mini App), tavsif. Idempotent: webhook joyida bo‘lsa hech narsa o‘zgarmaydi.
// `?force=1` — baribir qayta o‘rnatish. Shu sababli BOT_TOKEN qo‘shilgach bot o‘zi ishga tushadi.
//
// Saytga kirish: /start login_<token> → «Ha, kiraman» / «Yo‘q» (qarang: _shared/botLogin.ts).
import { Bot, InlineKeyboard, webhookCallback, type Context } from 'grammy';
import { admin } from '../_shared/admin.ts';
import { describeDevice, isExpired, tokenFromStart } from '../_shared/botLogin.ts';
import { botToken, sha256Hex, webAppUrl, webhookSecret } from '../_shared/config.ts';
import { isCronRequest } from '../_shared/cron.ts';
import { toLang } from '../_shared/lang.ts';
import { findOrCreateUser } from '../_shared/users.ts';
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

/**
 * «Qanday ishlatiladi» videosi (obyekt → davomat → pul hisobi). Sayt bilan birga joylanadi:
 * apps/web/public/video/qollanma.mp4. Manba va qayta yasash: marketing/bot-qollanma/.
 */
const GUIDE_VIDEO = {
  url: `${WEB_APP_URL}/video/qollanma.mp4`,
  width: 720,
  height: 1280,
  duration: 38,
};
/** Telegram videoni bir marta yuklab olgach bergan file_id — keyingi safar qayta yuklanmaydi */
let guideVideoId: string | null = null;

/** Qo‘llanma videosi + izoh + «Daftarni ochish». Video ketmasa — shu matnning o‘zi (bot to‘xtab qolmasin). */
async function sendGuide(ctx: Context, T: BotTexts, caption: string) {
  const reply_markup = openKeyboard(T);
  try {
    const msg = await ctx.replyWithVideo(guideVideoId ?? GUIDE_VIDEO.url, {
      caption,
      reply_markup,
      width: GUIDE_VIDEO.width,
      height: GUIDE_VIDEO.height,
      duration: GUIDE_VIDEO.duration,
      supports_streaming: true,
    });
    guideVideoId = msg.video?.file_id ?? guideVideoId;
    return msg;
  } catch (e) {
    console.warn('guide video', String(e));
    guideVideoId = null; // eskirgan file_id bo‘lsa, keyingi safar URL’dan
    return ctx.reply(caption, { reply_markup });
  }
}

const notifyKeyboard = (T: BotTexts, p: Prof) =>
  new InlineKeyboard()
    .text(T.notifyAttendance(p.notify_attendance), 'n:att')
    .row()
    .text(T.notifyPromise(p.notify_promise), 'n:pr');

interface LoginRow {
  id: string;
  status: string;
  expires_at: string;
  telegram_id: number | null;
  user_agent: string | null;
}

const loginKeyboard = (T: BotTexts, id: string) =>
  new InlineKeyboard().text(T.loginYes, `lg:ok:${id}`).row().text(T.loginNo, `lg:no:${id}`);

/** Kutilayotgan, muddati o‘tmagan va shu Telegram foydalanuvchisiga tegishli (yoki hali hech kimga) */
function usable(r: LoginRow | null, telegramId: number): r is LoginRow {
  return (
    !!r &&
    r.status === 'pending' &&
    !isExpired(r.expires_at) &&
    (r.telegram_id === null || Number(r.telegram_id) === telegramId)
  );
}

/** Webhook qabul qiladigan yangilanishlar (my_chat_member — botni bloklash / qaytarish) */
const ALLOWED_UPDATES = ['message', 'callback_query', 'my_chat_member'] as const;

/** Analitika: botga yozganlar (`bot_users`). Xato bo‘lsa jim — bot ishiga ta’sir qilmaydi. */
async function trackBotUser(ctx: Context): Promise<void> {
  const from = ctx.from;
  if (!from || from.is_bot || ctx.chat?.type !== 'private') return;
  const status = ctx.myChatMember?.new_chat_member.status;
  const text = ctx.message?.text ?? '';
  const isStart = /^\/start(@\w+)?(\s|$)/.test(text);
  const event =
    status === 'kicked'
      ? 'blocked'
      : status === 'member'
        ? 'unblocked'
        : isStart
          ? 'start'
          : ctx.message || ctx.callbackQuery
            ? 'message'
            : null;
  if (!event) return;
  const { error } = await admin().rpc('track_bot_user', {
    p_telegram_id: from.id,
    p_username: from.username ?? null,
    p_first_name: from.first_name ?? null,
    p_language_code: from.language_code ?? null,
    p_event: event,
    p_start_param: isStart ? (text.split(/\s+/)[1] ?? null) : null,
  });
  if (error) console.warn('bot_users', error.message);
}

function createBot(token: string): Bot {
  const bot = new Bot(token);

  bot.use(async (ctx, next) => {
    await trackBotUser(ctx).catch(() => {});
    await next();
  });

  bot.command('start', async (ctx) => {
    const prof = ctx.from ? await profileOf(ctx.from.id) : null;
    const T = textsFor(prof, ctx.from);
    const loginToken = tokenFromStart(typeof ctx.match === 'string' ? ctx.match : '');
    if (!loginToken || !ctx.from || ctx.chat.type !== 'private') {
      // Qo‘llanma videosi; izohi: birinchi marta kirgan odamga — 3 qadam, qolganlarga — qisqa
      return sendGuide(ctx, T, prof ? T.start : T.startNew);
    }

    // Saytga kirish so‘rovi: avval shu Telegram foydalanuvchisiga bog‘laymiz, keyin so‘raymiz
    const db = admin();
    const { data } = await db
      .from('login_requests')
      .select('id, status, expires_at, telegram_id, user_agent')
      .eq('token_hash', await sha256Hex(loginToken))
      .maybeSingle();
    const row = data as LoginRow | null;
    if (!usable(row, ctx.from.id)) return ctx.reply(T.loginExpired);
    if (row.telegram_id === null) {
      const { data: bound } = await db
        .from('login_requests')
        .update({ telegram_id: ctx.from.id })
        .eq('id', row.id)
        .is('telegram_id', null)
        .select('id')
        .maybeSingle();
      if (!bound) return ctx.reply(T.loginExpired);
    }
    return ctx.reply(T.loginAsk(describeDevice(row.user_agent)), {
      reply_markup: loginKeyboard(T, row.id),
    });
  });

  bot.callbackQuery(/^lg:(ok|no):([0-9a-f-]{36})$/, async (ctx) => {
    const from = ctx.from;
    const T = textsFor(await profileOf(from.id), from);
    const ok = ctx.match[1] === 'ok';
    const id = ctx.match[2]!;
    const db = admin();
    const { data } = await db
      .from('login_requests')
      .select('id, status, expires_at, telegram_id, user_agent')
      .eq('id', id)
      .maybeSingle();
    const row = data as LoginRow | null;
    if (!usable(row, from.id) || row.telegram_id === null) {
      await ctx.answerCallbackQuery({ text: T.loginExpired });
      return ctx.editMessageText(T.loginExpired).catch(() => {});
    }

    let userId: string | null = null;
    if (ok) {
      // Yangi foydalanuvchi bo‘lsa — shu yerda ro‘yxatdan o‘tadi (profil + brigada)
      userId = (await findOrCreateUser(from)).userId;
    }
    const { data: done } = await db
      .from('login_requests')
      .update(ok ? { status: 'confirmed', user_id: userId } : { status: 'rejected' })
      .eq('id', id)
      .eq('status', 'pending')
      .select('id')
      .maybeSingle();
    const text = !done ? T.loginExpired : ok ? T.loginDone : T.loginCancelled;
    await ctx.answerCallbackQuery({ text: ok && done ? T.saved : undefined });
    return ctx.editMessageText(text).catch(() => {});
  });

  bot.command('qollanma', async (ctx) => {
    const T = textsFor(ctx.from ? await profileOf(ctx.from.id) : null, ctx.from);
    return sendGuide(ctx, T, T.guideCaption);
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
  const updatesOk = ALLOWED_UPDATES.every((u) => info.allowed_updates?.includes(u));
  const changed = force || info.url !== url || stale || !updatesOk;

  if (changed) {
    await bot.api.setWebhook(url, {
      secret_token: secret,
      allowed_updates: [...ALLOWED_UPDATES],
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
