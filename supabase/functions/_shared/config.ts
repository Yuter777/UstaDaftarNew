// Sozlamalar. Supabase’ga faqat bitta secret qo‘shish kifoya: BOT_TOKEN.
// Qolganlari ixtiyoriy — berilmasa xavfsiz standart qiymat ishlatiladi:
//   WEB_APP_URL        → DEFAULT_WEB_APP_URL
//   ALLOWED_ORIGINS    → WEB_APP_URL’ning origin’i doim ruxsat etiladi
//   BOT_WEBHOOK_SECRET → BOT_TOKEN’dan sha256 bilan hosil qilinadi (token o‘zgarsa, u ham o‘zgaradi)
//   CRON_SECRET        → Vault’dagi `cron_secret` (migratsiya o‘zi yaratadi), qarang: cron.ts
//   ADMIN_TELEGRAM_ID  → DEFAULT_ADMIN_TELEGRAM_ID (botga yozilgan fikrlar shu odamga boradi)

export const DEFAULT_WEB_APP_URL = 'https://usta-daftar-new.vercel.app';

/** Sayt manzili, oxirida "/" siz */
export function webAppUrl(raw: string | undefined = Deno.env.get('WEB_APP_URL')): string {
  return (raw?.trim() || DEFAULT_WEB_APP_URL).replace(/\/+$/, '');
}

/** Usta Daftar egasi (@muhammadyuter) — foydalanuvchi fikrlari botda shu yerga keladi */
export const DEFAULT_ADMIN_TELEGRAM_ID = 5071328760;

/** Fikrlar boradigan Telegram ID (ADMIN_TELEGRAM_ID bilan almashtiriladi) */
export function adminTelegramId(
  raw: string | undefined = Deno.env.get('ADMIN_TELEGRAM_ID'),
): number {
  const n = Number(raw?.trim());
  return Number.isSafeInteger(n) && n > 0 ? n : DEFAULT_ADMIN_TELEGRAM_ID;
}

/** Bot tokeni yoki null (hali qo‘shilmagan) */
export function botToken(): string | null {
  return Deno.env.get('BOT_TOKEN')?.trim() || null;
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Telegram webhook’ining `secret_token` qiymati (faqat [A-Za-z0-9_-]; hosil qilingani 64 belgi) */
export function webhookSecret(
  token: string,
  override: string | undefined = Deno.env.get('BOT_WEBHOOK_SECRET'),
): Promise<string> {
  if (override?.trim()) return Promise.resolve(override.trim());
  return sha256Hex(`usta-daftar:webhook:${token}`);
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
