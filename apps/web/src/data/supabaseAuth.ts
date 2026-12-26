import { paths } from '@/router/paths';
import type { User } from '@supabase/supabase-js';
import { isLocale, type Locale } from '@/i18n';
import { isNative } from '@/lib/native';
import { isOffline, withTimeout } from '@/lib/net';
import { AUTH_STORAGE_KEY, supabase } from '@/lib/supabase';
import { telegram } from '@/lib/telegram';
import { AuthCancelledError, BotLoginError } from './authErrors';
import type { AuthProvider, Session, SignInOptions } from './repo';

/** Joriy foydalanuvchining brigadasi (keshlanadi — har so‘rovda kerak) */
let teamIdCache: { userId: string; teamId: string; telegramId: number | null } | null = null;

const SESSION_CACHE_KEY = 'usta-daftar:session:v1';

/** Qurilmada saqlangan sessiya egasi (token muddati o‘tgan bo‘lsa ham) */
export function storedUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const s = raw ? (JSON.parse(raw) as { refresh_token?: string; user?: User }) : null;
    return s?.refresh_token && s.user?.id ? s.user : null;
  } catch {
    return null;
  }
}

/**
 * Joriy foydalanuvchi. Access token 1 soatda eskiradi va internetsiz yangilanmaydi — bunda
 * `getSession()` null qaytaradi, lekin foydalanuvchi chiqmagan: sessiya xotirada turibdi.
 * Sessiya haqiqatan bekor qilingan bo‘lsa, Supabase uni xotiradan o‘zi o‘chiradi.
 */
export async function currentUser(): Promise<User | null> {
  const stored = storedUser();
  if (stored && isOffline()) return stored;
  const session = supabase()
    .auth.getSession()
    .then((r) => r.data.session?.user ?? null);
  const user = stored ? await withTimeout(session, 5000, null) : await session;
  return user ?? storedUser();
}

export async function currentTeamId(): Promise<string> {
  const user = storedUser() ?? (await currentUser());
  if (!user) throw new Error('not signed in');
  if (teamIdCache?.userId === user.id) return teamIdCache.teamId;
  const s = await sessionFor(user);
  return s.teamId;
}

function rememberSession(s: Session): Session {
  try {
    localStorage.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify({ session: s, telegramId: teamIdCache?.telegramId ?? null }),
    );
  } catch {
    /* empty */
  }
  return s;
}

/** Oxirgi ma’lum sessiya (oflayn ochilish uchun) */
function rememberedSession(user: User): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_CACHE_KEY);
    const c = raw ? (JSON.parse(raw) as { session: Session; telegramId: number | null }) : null;
    if (c?.session.userId !== user.id) return null;
    teamIdCache = { userId: user.id, teamId: c.session.teamId, telegramId: c.telegramId };
    return c.session;
  } catch {
    return null;
  }
}

/** buildSession + oflayn zaxira: internet yo‘q bo‘lsa oxirgi ma’lum sessiya */
async function sessionFor(user: User): Promise<Session> {
  try {
    if (isOffline()) throw new TypeError('offline');
    const s = await withTimeout(buildSession(user), 6000, null);
    if (!s) throw new TypeError('timeout');
    return rememberSession(s);
  } catch (e) {
    const s = rememberedSession(user);
    if (s) return s;
    throw e;
  }
}

async function buildSession(user: User): Promise<Session> {
  const sb = supabase();
  const [prof, mem] = await Promise.all([
    sb
      .from('profiles')
      .select('full_name, telegram_id, telegram_username, phone, lang')
      .eq('id', user.id)
      .maybeSingle(),
    sb
      .from('team_members')
      .select('team_id')
      .eq('user_id', user.id)
      .order('created_at')
      .limit(1)
      .maybeSingle(),
  ]);
  if (prof.error) throw prof.error;
  if (mem.error) throw mem.error;
  if (!mem.data) throw new Error('team not found');
  const p = prof.data as {
    full_name: string | null;
    telegram_id: number | null;
    telegram_username: string | null;
    phone: string | null;
    lang: string | null;
  } | null;
  teamIdCache = {
    userId: user.id,
    teamId: mem.data.team_id as string,
    telegramId: p?.telegram_id ? Number(p.telegram_id) : null,
  };
  const identities = user.identities ?? [];
  const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
  return {
    userId: user.id,
    teamId: mem.data.team_id as string,
    name: p?.full_name || meta?.full_name || meta?.name || '',
    provider: p?.telegram_id ? 'telegram' : 'google',
    telegram: p?.telegram_id
      ? { username: p.telegram_username ?? undefined, phone: p.phone ?? undefined }
      : undefined,
    googleLinked: identities.some((i) => i.provider === 'google'),
    lang: isLocale(p?.lang) ? p.lang : undefined,
  };
}

/** auth-telegram bergan bir martalik token → Supabase sessiya */
async function sessionFromTokenHash(tokenHash: string): Promise<Session> {
  const v = await supabase().auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
  if (v.error || !v.data.user) throw v.error ?? new Error('verifyOtp');
  return rememberSession(await buildSession(v.data.user));
}

async function exchange(body: Record<string, unknown>): Promise<Session> {
  const { data, error } = await supabase().functions.invoke<{ token_hash?: string }>(
    'auth-telegram',
    { body },
  );
  if (error || !data?.token_hash) throw error ?? new Error('auth-telegram');
  return sessionFromTokenHash(data.token_hash);
}

/** ms kutadi; sahifaga qaytilsa (Telegram’dan) darhol davom etadi; bekor qilinsa — xato */
function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AuthCancelledError());
    const done = (fn: () => void) => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      signal?.removeEventListener('abort', onAbort);
      fn();
    };
    const timer = setTimeout(() => done(resolve), ms);
    const onVisible = () => document.visibilityState === 'visible' && done(resolve);
    const onAbort = () => done(() => reject(new AuthCancelledError()));
    document.addEventListener('visibilitychange', onVisible);
    signal?.addEventListener('abort', onAbort);
  });
}

/**
 * Saytda Telegram bilan kirish — bot orqali (telefon raqam so‘ralmaydi):
 * havola → botda «Ha, kiraman» → sahifa har 2 soniyada so‘raydi → sessiya.
 */
async function signInViaBot(opts: SignInOptions = {}): Promise<Session> {
  const saved = pendingBotLogin();
  const login = saved ?? (await startBotLogin());
  opts.onBotLink?.(login.url, saved !== null);
  try {
    return await waitBotLogin(login, opts);
  } finally {
    localStorage.removeItem(BOT_LOGIN_KEY);
  }
}

interface BotLogin {
  token: string;
  url: string;
  deadline: number;
}

const BOT_LOGIN_KEY = 'usta-daftar:bot-login';

/**
 * Boshlangan, hali tugamagan kirish. Telegram’ga o‘tilganda Android ilovani xotiradan
 * o‘chirishi mumkin — qaytganda shu joydan davom etadi.
 */
export function pendingBotLogin(): BotLogin | null {
  try {
    const raw = localStorage.getItem(BOT_LOGIN_KEY);
    const p = raw ? (JSON.parse(raw) as BotLogin) : null;
    return p?.token && p.url && p.deadline > Date.now() ? p : null;
  } catch {
    return null;
  }
}

async function startBotLogin(): Promise<BotLogin> {
  const { data, error } = await supabase().functions.invoke<{
    token?: string;
    url?: string;
    expires_in?: number;
  }>('auth-telegram', { body: { mode: 'bot-start' } });
  if (error || !data?.token || !data.url) throw error ?? new Error('bot-start');
  const login: BotLogin = {
    token: data.token,
    url: data.url,
    deadline: Date.now() + (data.expires_in ?? 300) * 1000,
  };
  try {
    localStorage.setItem(BOT_LOGIN_KEY, JSON.stringify(login));
  } catch {
    /* empty */
  }
  return login;
}

async function waitBotLogin({ token, deadline }: BotLogin, opts: SignInOptions): Promise<Session> {
  const sb = supabase();
  while (Date.now() < deadline) {
    await pause(2000, opts.signal);
    const r = await sb.functions.invoke<{ status?: string; token_hash?: string }>('auth-telegram', {
      body: { mode: 'bot-poll', token },
    });
    const status = r.data?.status;
    if (status === 'ok' && r.data?.token_hash) return sessionFromTokenHash(r.data.token_hash);
    if (status === 'rejected') throw new BotLoginError('rejected');
    if (status === 'expired') throw new BotLoginError('expired');
    // pending yoki internet uzildi — kutishda davom
  }
  throw new BotLoginError('expired');
}

function signInWebApp(): Promise<Session> {
  return exchange({ mode: 'webapp', initData: telegram.initData });
}

export async function getSession(): Promise<Session | null> {
  const sb = supabase();
  const stored = isNative ? storedUser() : null;
  const remembered = stored && rememberedSession(stored);
  if (stored && remembered) {
    // Ilova tarmoqni kutmasdan ochilsin; profil (til, ism) nusxasi fonda yangilanadi
    void sessionFor(stored).catch(() => undefined);
    return remembered;
  }
  const user = await currentUser();

  if (telegram.isInside) {
    // Telegram ichida: sessiya boshqa Telegram akkauntiga tegishli bo‘lsa — qayta kirish
    if (user) {
      const s = await sessionFor(user).catch(() => null);
      const tgId = telegram.user?.id;
      const own = teamIdCache?.telegramId;
      // Google bilan kirgan yoki o‘sha Telegram akkaunti — sessiya qoladi
      if (s && (!tgId || own == null || own === tgId)) return s;
      await sb.auth.signOut({ scope: 'local' });
      teamIdCache = null;
    }
    return signInWebApp();
  }

  if (!user) return null;
  return sessionFor(user);
}

export async function signIn(provider: AuthProvider, opts?: SignInOptions): Promise<Session> {
  if (provider === 'telegram') {
    return telegram.isInside ? signInWebApp() : signInViaBot(opts);
  }
  // Google: sahifa Google’ga yo‘naltiriladi, qaytgach getSession() sessiyani oladi
  const next = new URLSearchParams(window.location.search).get('next') ?? '/';
  const redirectTo = `${window.location.origin}${paths.login}?next=${encodeURIComponent(next)}`;
  const { error } = await supabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
  return new Promise<Session>(() => {
    /* yo‘naltirish kutilmoqda */
  });
}

/** profiles.lang — bot va eslatmalar shu tilda yozadi */
export async function saveLang(lang: Locale): Promise<void> {
  const sb = supabase();
  const { data } = await sb.auth.getSession();
  const id = data.session?.user.id;
  if (!id) return;
  const { error } = await sb.from('profiles').update({ lang }).eq('id', id);
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  teamIdCache = null;
  localStorage.removeItem(SESSION_CACHE_KEY);
  await supabase().auth.signOut({ scope: 'local' });
}

/**
 * Profildagi "Google ulash". Supabase’da "Manual linking" yoqilgan bo‘lishi kerak.
 * Telegram ichida Google OAuth webview’da ishlamaydi — tashqi brauzerda ochiladi,
 * ilovaga qaytilganda (visibilitychange) holat yangilanadi.
 */
export async function linkGoogle(): Promise<Session> {
  const sb = supabase();
  const redirectTo = `${window.location.origin}${paths.profile}`;
  if (telegram.isInside) {
    const { data, error } = await sb.auth.linkIdentity({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data.url) throw error ?? new Error('linkIdentity');
    telegram.openExternal(data.url);
    await waitVisible();
    const { data: u } = await sb.auth.refreshSession();
    const user = u.user ?? (await sb.auth.getUser()).data.user;
    if (!user) throw new Error('not signed in');
    return buildSession(user);
  }
  const { error } = await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo } });
  if (error) throw error;
  return new Promise<Session>(() => {
    /* yo‘naltirish kutilmoqda */
  });
}

function waitVisible(): Promise<void> {
  return new Promise((resolve) => {
    let hidden = false;
    const on = () => {
      if (document.visibilityState === 'hidden') hidden = true;
      else if (hidden) {
        document.removeEventListener('visibilitychange', on);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', on);
    // Ba’zi klientlar visibilitychange yubormaydi — 2 daqiqadan keyin baribir tekshiramiz
    setTimeout(() => {
      document.removeEventListener('visibilitychange', on);
      resolve();
    }, 120_000);
  });
}
