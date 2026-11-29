// auth-telegram — Telegram (Mini App initData yoki Login Widget) orqali kirish.
// POST { mode: 'webapp', initData } | { mode: 'widget', data: {...} }
// → { token_hash } — frontend `supabase.auth.verifyOtp({ token_hash, type: 'magiclink' })` qiladi.
// GET → { bot_id } — brauzerdagi Login Widget uchun (maxfiy emas; VITE_BOT_ID berilmagan bo‘lsa).
import { admin } from '../_shared/admin.ts';
import { botIdOf, botToken } from '../_shared/config.ts';
import { json, preflight } from '../_shared/cors.ts';
import { toLang } from '../_shared/lang.ts';
import {
  fullName,
  verifyInitData,
  verifyWidget,
  type TelegramUser,
  type VerifyResult,
} from '../_shared/telegram.ts';

const EMAIL_DOMAIN = 'users.ustadaftar.uz';

export function emailFor(telegramId: number): string {
  return `tg${telegramId}@${EMAIL_DOMAIN}`;
}

/** profiles.telegram_id bo‘yicha foydalanuvchini topadi yoki yaratadi; auth user id qaytaradi */
async function findOrCreateUser(u: TelegramUser): Promise<{ userId: string; email: string }> {
  const db = admin();
  const name = fullName(u);
  const lang = toLang(u.language_code);

  const { data: prof, error: pe } = await db
    .from('profiles')
    .select('id')
    .eq('telegram_id', u.id)
    .maybeSingle();
  if (pe) throw pe;

  if (prof) {
    // ism/username Telegram’da o‘zgargan bo‘lishi mumkin
    await db
      .from('profiles')
      .update({ telegram_username: u.username ?? null, ...(name ? { full_name: name } : {}) })
      .eq('id', prof.id);
    const { data: au, error: ae } = await db.auth.admin.getUserById(prof.id);
    if (ae || !au.user?.email) throw ae ?? new Error('auth user topilmadi');
    return { userId: prof.id, email: au.user.email };
  }

  const email = emailFor(u.id);
  const { data: created, error: ce } = await db.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: {
      telegram_id: u.id,
      telegram_username: u.username ?? null,
      full_name: name || null,
      lang,
    },
  });
  if (ce || !created.user) throw ce ?? new Error('createUser xato');
  // Trigger profil + brigadani yaratdi
  return { userId: created.user.id, email };
}

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;
  if (req.method === 'GET') {
    const t = botToken();
    if (!t) return json(req, { error: 'not_configured' }, 503);
    return json(req, { bot_id: botIdOf(t) }, 200, { 'Cache-Control': 'public, max-age=3600' });
  }
  if (req.method !== 'POST') return json(req, { error: 'method' }, 405);

  let body: { mode?: string; initData?: string; data?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: 'bad_json' }, 400);
  }

  try {
    const token = botToken();
    if (!token) return json(req, { error: 'not_configured' }, 503);
    let res: VerifyResult;
    if (body.mode === 'webapp' && typeof body.initData === 'string') {
      res = await verifyInitData(body.initData, token);
    } else if (body.mode === 'widget' && body.data && typeof body.data === 'object') {
      res = await verifyWidget(body.data, token);
    } else {
      return json(req, { error: 'bad_request' }, 400);
    }
    if (!res.ok) return json(req, { error: res.reason }, 401);

    const { email } = await findOrCreateUser(res.user);
    const { data: link, error: le } = await admin().auth.admin.generateLink({
      type: 'magiclink',
      email,
    });
    if (le || !link.properties?.hashed_token) throw le ?? new Error('generateLink xato');

    return json(req, { token_hash: link.properties.hashed_token });
  } catch (e) {
    console.error('auth-telegram', e);
    return json(req, { error: 'server' }, 500);
  }
});
