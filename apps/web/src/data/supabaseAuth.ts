import { paths } from '@/router/paths';
import type { User } from '@supabase/supabase-js';
import { i18n, isLocale, type Locale } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { telegram } from '@/lib/telegram';
import { telegramWidgetAuth } from '@/lib/telegramLogin';
import type { AuthProvider, Session } from './repo';

/** Joriy foydalanuvchining brigadasi (keshlanadi — har so‘rovda kerak) */
let teamIdCache: { userId: string; teamId: string; telegramId: number | null } | null = null;

const SESSION_CACHE_KEY = 'usta-daftar:session:v1';

export async function currentTeamId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const user = data.session?.user;
  if (!user) throw new Error('not signed in');
  if (teamIdCache?.userId === user.id) return teamIdCache.teamId;
  const s = await sessionFor(user);
  return s.teamId;
}

/** buildSession + oflayn zaxira: internet yo‘q bo‘lsa oxirgi ma’lum sessiya */
async function sessionFor(user: User): Promise<Session> {
  try {
    const s = await buildSession(user);
    try {
      localStorage.setItem(
        SESSION_CACHE_KEY,
        JSON.stringify({ session: s, telegramId: teamIdCache?.telegramId ?? null }),
      );
    } catch {
      /* empty */
    }
    return s;
  } catch (e) {
    try {
      const raw = localStorage.getItem(SESSION_CACHE_KEY);
      const c = raw ? (JSON.parse(raw) as { session: Session; telegramId: number | null }) : null;
      if (c && c.session.userId === user.id) {
        teamIdCache = { userId: user.id, teamId: c.session.teamId, telegramId: c.telegramId };
        return c.session;
      }
    } catch {
      /* empty */
    }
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

async function exchange(body: Record<string, unknown>): Promise<Session> {
  const sb = supabase();
  const { data, error } = await sb.functions.invoke<{ token_hash?: string }>('auth-telegram', {
    body,
  });
  if (error || !data?.token_hash) throw error ?? new Error('auth-telegram');
  const v = await sb.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
  if (v.error || !v.data.user) throw v.error ?? new Error('verifyOtp');
  return buildSession(v.data.user);
}

function signInWebApp(): Promise<Session> {
  return exchange({ mode: 'webapp', initData: telegram.initData });
}

export async function getSession(): Promise<Session | null> {
  const sb = supabase();
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;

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

export async function signIn(provider: AuthProvider): Promise<Session> {
  if (provider === 'telegram') {
    if (telegram.isInside) return signInWebApp();
    // Telegram oynasida krill alohida til emas — o‘zbekcha ochiladi
    const widget = await telegramWidgetAuth(i18n.global.locale.value === 'ru' ? 'ru' : 'uz');
    return exchange({ mode: 'widget', data: widget });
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
