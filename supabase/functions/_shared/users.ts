// Telegram foydalanuvchisi → Supabase auth user (+ profil va brigada triggerda yaratiladi).
// auth-telegram (Mini App) va bot (saytga bot orqali kirish) ikkalasi ishlatadi.
import { admin } from './admin.ts';
import { toLang } from './lang.ts';
import { fullName, type TelegramUser } from './telegram.ts';

const EMAIL_DOMAIN = 'users.ustadaftar.uz';

export function emailFor(telegramId: number): string {
  return `tg${telegramId}@${EMAIL_DOMAIN}`;
}

/** profiles.telegram_id bo‘yicha foydalanuvchini topadi yoki yaratadi */
export async function findOrCreateUser(
  u: TelegramUser,
): Promise<{ userId: string; email: string }> {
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

/** Bir martalik kirish: frontend `verifyOtp({ token_hash, type: 'magiclink' })` qiladi */
export async function magicTokenHash(email: string): Promise<string> {
  const { data, error } = await admin().auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data.properties?.hashed_token) throw error ?? new Error('generateLink xato');
  return data.properties.hashed_token;
}
