// bot — Telegram webhook (grammY): /start (qo‘llanma videosi bilan), /qollanma, /app (Android ilova), eslatma sozlamalari,
// /fikr va foydalanuvchi fikrlari (shaxsiy chatdagi matn / ovozli xabar adminga boradi, qarang: feedback.ts).
// Webhook `X-Telegram-Bot-Api-Secret-Token` bilan himoyalangan (config.ts → webhookSecret).
//
// POST /bot/setup (pg_cron, `x-cron-secret`) — botni o‘zi sozlaydi: webhook, buyruqlar,
// menyu tugmasi (Mini App), tavsif. Idempotent: webhook joyida bo‘lsa hech narsa o‘zgarmaydi.
// `?force=1` — baribir qayta o‘rnatish. Shu sababli BOT_TOKEN qo‘shilgach bot o‘zi ishga tushadi.
//
// Saytga kirish: /start login_<token> → «Ha, kiraman» / «Yo‘q» (qarang: _shared/botLogin.ts).
//
// POST /bot/broadcast (`x-cron-secret`) — ommaviy xabar:
//   {"audience":"admin"|"today"|"all","kind":"feedback"|"news"|"app"?,"dry":true?}.
//   today — bugun ilovaga kirganlar (Toshkent kuni). kind: feedback — fikr so‘rovi (standart),
//   news — yangiliklar videosi + izoh + «Daftarni ochish», app — Android ilova fayli + izoh. Takror yuborishdan himoya yo‘q — bir marta chaqiring.
import { Bot, InlineKeyboard, InputFile, webhookCallback, type Context } from 'grammy';
import { admin } from '../_shared/admin.ts';
import { describeDevice, isExpired, tokenFromStart } from '../_shared/botLogin.ts';
import {
  adminTelegramId,
  botToken,
  sha256Hex,
  webAppUrl,
  webhookSecret,
} from '../_shared/config.ts';
import { isCronRequest } from '../_shared/cron.ts';
import { toLang } from '../_shared/lang.ts';
import { findOrCreateUser } from '../_shared/users.ts';
import {
  CAPTION_LIMIT,
  CAPTIONABLE,
  feedbackHeader,
  feedbackKind,
  replyTarget,
  tashkentDay,
  TEXT_LIMIT,
  withHeader,
  type FeedbackKind,
} from './feedback.ts';
import { features, SETUP, TEXTS, type BotTexts } from './texts.ts';

const WEB_APP_URL = webAppUrl();
/** Fikrlar shu Telegram foydalanuvchisiga boradi (Usta Daftar egasi) */
const ADMIN_ID = adminTelegramId();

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

/**
 * Android ilova. Sayt bilan birga joylanadi: apps/web/public/app/UstaDaftar.apk.
 * Yangi versiyada faylni almashtiring va `version` ni oshiring.
 */
const APP_APK = {
  url: `${WEB_APP_URL}/app/UstaDaftar.apk`,
  version: '1.0',
};
/** Telegram bergan file_id — fayl bir marta yuklanadi */
let apkFileId: string | null = null;

/** Telegram .apk ni URL’dan o‘zi olmaydi (faqat PDF/ZIP/GIF) — faylni biz yuklab beramiz */
async function apkFile(): Promise<InputFile> {
  const res = await fetch(APP_APK.url);
  const bytes = new Uint8Array(await res.arrayBuffer());
  // Fayl joylanmagan bo‘lsa sayt index.html qaytaradi — uni ilova deb yubormaymiz (APK = ZIP, «PK»)
  if (!res.ok || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('APK topilmadi');
  return new InputFile(bytes, `UstaDaftar-${APP_APK.version}.apk`);
}

async function sendApp(bot: Bot, chatId: number, T: BotTexts): Promise<void> {
  const msg = await bot.api.sendDocument(chatId, apkFileId ?? (await apkFile()), {
    caption: T.app,
  });
  apkFileId = msg.document?.file_id ?? apkFileId;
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

// ---------- fikrlar ----------

/** Admin ko‘radigan sarlavha uchun: daftarida nechta obyekt va odam bor */
async function teamStats(profileId: string): Promise<{ sites: number; workers: number }> {
  const db = admin();
  const { data: team } = await db
    .from('teams')
    .select('id')
    .eq('owner_id', profileId)
    .limit(1)
    .maybeSingle();
  if (!team) return { sites: 0, workers: 0 };
  const [s, w] = await Promise.all([
    db.from('sites').select('id', { count: 'exact', head: true }).eq('team_id', team.id),
    db.from('workers').select('id', { count: 'exact', head: true }).eq('team_id', team.id),
  ]);
  return { sites: s.count ?? 0, workers: w.count ?? 0 };
}

/** Foydalanuvchi xabarini adminga: matn / caption’li media — bitta xabar, qolgani — sarlavha + nusxa */
async function forwardFeedback(ctx: Context, kind: FeedbackKind, prof: Prof | null): Promise<void> {
  const msg = ctx.message;
  const from = ctx.from;
  if (!msg || !from || !ctx.chat) return;
  const stats = prof ? await teamStats(prof.id).catch(() => ({ sites: 0, workers: 0 })) : null;
  const header = feedbackHeader({
    id: from.id,
    firstName: from.first_name,
    lastName: from.last_name,
    username: from.username,
    lang: prof?.lang ?? from.language_code ?? '?',
    hasProfile: !!prof,
    sites: stats?.sites ?? 0,
    workers: stats?.workers ?? 0,
  });
  if (kind === 'text') {
    await ctx.api.sendMessage(ADMIN_ID, withHeader(header, msg.text, TEXT_LIMIT));
  } else if (CAPTIONABLE.has(kind)) {
    await ctx.api.copyMessage(ADMIN_ID, ctx.chat.id, msg.message_id, {
      caption: withHeader(header, msg.caption, CAPTION_LIMIT),
    });
  } else {
    // video_note — caption bo‘lmaydi: avval sarlavha, keyin unga javob sifatida nusxa
    const h = await ctx.api.sendMessage(ADMIN_ID, header);
    await ctx.api.copyMessage(ADMIN_ID, ctx.chat.id, msg.message_id, {
      reply_parameters: { message_id: h.message_id },
    });
  }
}

/** Ketma-ket bir nechta xabar yuborsa — «rahmat» har biriga emas (10 daqiqada bir marta) */
const thankedAt = new Map<number, number>();
const THANKS_EVERY_MS = 10 * 60 * 1000;

function shouldThank(userId: number, now = Date.now()): boolean {
  const last = thankedAt.get(userId) ?? 0;
  if (now - last < THANKS_EVERY_MS) return false;
  thankedAt.set(userId, now);
  return true;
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

  bot.command('app', async (ctx) => {
    const T = textsFor(ctx.from ? await profileOf(ctx.from.id) : null, ctx.from);
    try {
      await sendApp(bot, ctx.chat.id, T);
    } catch (e) {
      console.error('app apk', String(e));
      apkFileId = null;
      await ctx.reply(T.app, {
        reply_markup: new InlineKeyboard().url(T.appDownload, APP_APK.url),
      });
    }
  });

  bot.command('fikr', async (ctx) => {
    const T = textsFor(ctx.from ? await profileOf(ctx.from.id) : null, ctx.from);
    return ctx.reply(T.feedbackAsk);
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

  // Shaxsiy chatdagi boshqa xabarlar: foydalanuvchiniki — fikr sifatida adminga,
  // adminning fikrga «reply»si — o‘sha foydalanuvchiga. Qolganiga — qisqa ishora.
  bot.on('message', async (ctx) => {
    if (ctx.chat.type !== 'private' || !ctx.from) return;
    const prof = await profileOf(ctx.from.id);
    const T = textsFor(prof, ctx.from);
    const kind = feedbackKind(ctx.message);

    if (ctx.from.id === ADMIN_ID) {
      const reply = ctx.message.reply_to_message;
      const target = replyTarget(reply?.text ?? reply?.caption);
      if (!target || !kind) return ctx.reply(T.hint, { reply_markup: openKeyboard(T) });
      try {
        await ctx.api.copyMessage(target, ctx.chat.id, ctx.message.message_id);
        return ctx.reply('✅ Javob yuborildi', {
          reply_parameters: { message_id: ctx.message.message_id },
        });
      } catch (e) {
        return ctx.reply(`❌ Yuborilmadi (botni bloklagan bo‘lishi mumkin): ${String(e)}`);
      }
    }

    if (!kind) return ctx.reply(T.hint, { reply_markup: openKeyboard(T) });
    try {
      await forwardFeedback(ctx, kind, prof);
    } catch (e) {
      console.error('feedback forward', String(e));
    }
    if (shouldThank(ctx.from.id)) return ctx.reply(T.feedbackThanks);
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

// ---------- ommaviy xabar (fikr so‘rovi, yangiliklar) ----------

type Audience = 'admin' | 'today' | 'all';
type BroadcastKind = 'feedback' | 'news' | 'app';

/**
 * Yangiliklar videosi (dekabr 2026). Sayt bilan birga joylanadi: apps/web/public/video/yangiliklar.mp4.
 * Manba: marketing/yangiliklar/.
 */
const NEWS_VIDEO = {
  url: `${WEB_APP_URL}/video/yangiliklar.mp4`,
  width: 720,
  height: 1280,
  duration: 36,
};
interface Recipient {
  id: number;
  lang: string | null;
}

/** Kimga yuboriladi: botni bloklaganlar chiqarib tashlanadi */
async function recipients(audience: Audience): Promise<Recipient[]> {
  if (audience === 'admin') return [{ id: ADMIN_ID, lang: null }];
  const db = admin();
  const byId = new Map<number, string | null>();
  const addProfiles = (rows: { telegram_id: number | null; lang: string | null }[] | null) => {
    for (const p of rows ?? []) if (p.telegram_id) byId.set(Number(p.telegram_id), p.lang);
  };

  if (audience === 'today') {
    const { data: visits, error } = await db
      .from('app_visits')
      .select('user_id')
      .eq('day', tashkentDay())
      .not('user_id', 'is', null);
    if (error) throw new Error(error.message);
    const ids = [...new Set((visits ?? []).map((v) => String(v.user_id)))];
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error: e } = await db
        .from('profiles')
        .select('telegram_id, lang')
        .in('id', ids.slice(i, i + 200));
      if (e) throw new Error(e.message);
      addProfiles(data);
    }
  } else {
    const { data: profs, error } = await db
      .from('profiles')
      .select('telegram_id, lang')
      .not('telegram_id', 'is', null);
    if (error) throw new Error(error.message);
    addProfiles(profs);
    const { data: bots, error: e } = await db
      .from('bot_users')
      .select('telegram_id, language_code')
      .eq('blocked', false);
    if (e) throw new Error(e.message);
    for (const b of bots ?? []) {
      const id = Number(b.telegram_id);
      if (!byId.has(id)) byId.set(id, b.language_code);
    }
  }

  const { data: blocked } = await db.from('bot_users').select('telegram_id').eq('blocked', true);
  for (const b of blocked ?? []) byId.delete(Number(b.telegram_id));
  return [...byId].map(([id, lang]) => ({ id, lang }));
}

/**
 * Yangiliklar: video + izoh. Birinchi yuborishda Telegram videoni URL’dan yuklaydi,
 * keyin file_id ishlatiladi. Video ketmasa — izohning o‘zi (403 — bloklagan — yuqoriga uzatiladi).
 */
function newsSender(bot: Bot) {
  let fileId: string | null = null;
  return async (r: Recipient) => {
    const T = TEXTS[toLang(r.lang)];
    const reply_markup = openKeyboard(T);
    try {
      const msg = await bot.api.sendVideo(r.id, fileId ?? NEWS_VIDEO.url, {
        caption: T.news,
        reply_markup,
        width: NEWS_VIDEO.width,
        height: NEWS_VIDEO.height,
        duration: NEWS_VIDEO.duration,
        supports_streaming: true,
      });
      fileId = msg.video?.file_id ?? fileId;
    } catch (e) {
      if ((e as { error_code?: number }).error_code === 403) throw e;
      console.warn('news video', String(e));
      await bot.api.sendMessage(r.id, T.news, { reply_markup });
    }
  };
}

/** 20 tadan, soniyasiga bir guruh (Telegram cheklovi ~30 xabar/s) */
async function broadcast(bot: Bot, audience: Audience, kind: BroadcastKind, dry: boolean) {
  let list = await recipients(audience);
  const total = list.length;
  if (dry) return { ok: true, dry: true, audience, kind, recipients: total };
  const send =
    kind === 'news'
      ? newsSender(bot)
      : kind === 'app'
        ? (r: Recipient) => sendApp(bot, r.id, TEXTS[toLang(r.lang)])
        : async (r: Recipient) => {
            await bot.api.sendMessage(r.id, TEXTS[toLang(r.lang)].feedbackAsk);
          };
  let sent = 0;
  if (kind === 'app') {
    // Avval adminga: file_id olinadi. Fayl ketmasa — xato, hech kimga yuborilmaydi.
    const me = list.find((r) => r.id === ADMIN_ID);
    await send(me ?? { id: ADMIN_ID, lang: null });
    if (me) sent++;
    list = list.filter((r) => r.id !== ADMIN_ID);
  }
  let failed = 0;
  const blockedIds: number[] = [];
  // Video: birinchisi alohida — Telegram file_id bersin, qolganlar qayta yuklamasin
  const first = kind === 'news' ? 1 : 20;
  for (let i = 0; i < list.length;) {
    const size = i === 0 ? first : 20;
    const batch = list.slice(i, i + size);
    const results = await Promise.all(
      batch.map(async (r) => {
        try {
          await send(r);
          return 'sent' as const;
        } catch (e) {
          return (e as { error_code?: number }).error_code === 403
            ? ('blocked' as const)
            : ('failed' as const);
        }
      }),
    );
    results.forEach((res, j) => {
      if (res === 'sent') sent++;
      else if (res === 'blocked') blockedIds.push(batch[j]!.id);
      else failed++;
    });
    i += size;
    if (i < list.length) await new Promise((r) => setTimeout(r, 1100));
  }
  if (blockedIds.length) {
    await admin().from('bot_users').update({ blocked: true }).in('telegram_id', blockedIds);
  }
  return {
    ok: true,
    audience,
    kind,
    recipients: total,
    sent,
    blocked: blockedIds.length,
    failed,
  };
}

const AUDIENCES: readonly Audience[] = ['admin', 'today', 'all'];
const KINDS: readonly BroadcastKind[] = ['feedback', 'news', 'app'];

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

  if (u.pathname.endsWith('/broadcast')) {
    if (!(await isCronRequest(req))) return new Response('unauthorized', { status: 401 });
    const r = getBot();
    if (!r) return Response.json({ ok: false, error: 'BOT_TOKEN sozlanmagan' }, { status: 503 });
    const body = (await req.json().catch(() => ({}))) as {
      audience?: string;
      kind?: string;
      dry?: boolean;
    };
    const audience = AUDIENCES.find((a) => a === body.audience);
    if (!audience) return Response.json({ ok: false, error: 'audience?' }, { status: 400 });
    const kind = body.kind === undefined ? 'feedback' : KINDS.find((k) => k === body.kind);
    if (!kind) return Response.json({ ok: false, error: 'kind?' }, { status: 400 });
    try {
      return Response.json(await broadcast((await r).bot, audience, kind, body.dry === true));
    } catch (e) {
      console.error('broadcast', e);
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
