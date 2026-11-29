// Sozlamalar. Supabase’ga faqat bitta secret qo‘shish kifoya: BOT_TOKEN.
// Qolganlari ixtiyoriy — berilmasa xavfsiz standart qiymat ishlatiladi:
//   WEB_APP_URL        → DEFAULT_WEB_APP_URL
//   ALLOWED_ORIGINS    → WEB_APP_URL’ning origin’i doim ruxsat etiladi
//   BOT_WEBHOOK_SECRET → BOT_TOKEN’dan sha256 bilan hosil qilinadi (token o‘zgarsa, u ham o‘zgaradi)
//   CRON_SECRET        → Vault’dagi `cron_secret` (migratsiya o‘zi yaratadi), qarang: cron.ts

export const DEFAULT_WEB_APP_URL = 'https://usta-daftar-new.vercel.app';

/** Sayt manzili, oxirida "/" siz */
export function webAppUrl(raw: string | undefined = Deno.env.get('WEB_APP_URL')): string {
  return (raw?.trim() || DEFAULT_WEB_APP_URL).replace(/\/+$/, '');
}

/** Bot tokeni yoki null (hali qo‘shilmagan) */
export function botToken(): string | null {
  return Deno.env.get('BOT_TOKEN')?.trim() || null;
}

/** Bot ID — tokenning ":" gacha qismi (maxfiy emas, Login Widget uchun) */
export function botIdOf(token: string): string {
  return token.split(':')[0];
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
