// Telegram ma’lumotlarini tekshirish (sof funksiyalar — `deno test` bilan sinaladi).
// Mini App: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
// Login Widget: https://core.telegram.org/widgets/login#checking-authorization

export interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

export type VerifyResult =
  | { ok: true; user: TelegramUser; authDate: number }
  | { ok: false; reason: 'no_hash' | 'bad_hash' | 'expired' | 'no_user' };

/** initData / widget ma’lumoti 24 soatdan eski bo‘lmasin */
export const MAX_AGE_SEC = 24 * 60 * 60;

const enc = new TextEncoder();

async function hmac(key: Uint8Array<ArrayBuffer>, data: string): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Vaqt bo‘yicha sizib chiqmaydigan solishtirish */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function checkString(entries: [string, string][]): string {
  return entries
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
}

function freshness(authDate: number, nowSec: number): boolean {
  return Number.isFinite(authDate) && authDate > 0 && nowSec - authDate <= MAX_AGE_SEC;
}

/** Mini App `initData` (query-string). Kalit = HMAC_SHA256("WebAppData", BOT_TOKEN). */
export async function verifyInitData(
  initData: string,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return { ok: false, reason: 'no_hash' };

  const all = [...params.entries()].filter(([k]) => k !== 'hash');
  const secret = await hmac(enc.encode('WebAppData'), botToken);
  // Bot API 8.0+ `signature` maydonini qo‘shdi. Rasmiy qoida bo‘yicha u ham tekshiruv qatoriga
  // kiradi; ayrim klientlar uchun `signature`siz variant ham qabul qilinadi (ikkalasi ham HMAC).
  const variants = [all, all.filter(([k]) => k !== 'signature')];
  let valid = false;
  for (const v of variants) {
    if (safeEqual(hex(await hmac(secret, checkString([...v]))), hash)) {
      valid = true;
      break;
    }
  }
  if (!valid) return { ok: false, reason: 'bad_hash' };

  const authDate = Number(params.get('auth_date'));
  if (!freshness(authDate, nowSec)) return { ok: false, reason: 'expired' };

  const rawUser = params.get('user');
  if (!rawUser) return { ok: false, reason: 'no_user' };
  let user: TelegramUser;
  try {
    user = JSON.parse(rawUser) as TelegramUser;
  } catch {
    return { ok: false, reason: 'no_user' };
  }
  if (!user || typeof user.id !== 'number') return { ok: false, reason: 'no_user' };
  return { ok: true, user, authDate };
}

/** Login Widget ma’lumoti. Kalit = SHA256(BOT_TOKEN). */
export async function verifyWidget(
  data: Record<string, unknown>,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  const hash = typeof data.hash === 'string' ? data.hash : '';
  if (!hash) return { ok: false, reason: 'no_hash' };

  const entries: [string, string][] = Object.entries(data)
    .filter(([k, v]) => k !== 'hash' && v !== undefined && v !== null)
    .map(([k, v]) => [k, String(v)]);
  const secret = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(botToken)));
  if (!safeEqual(hex(await hmac(secret, checkString(entries))), hash)) {
    return { ok: false, reason: 'bad_hash' };
  }

  const authDate = Number(data.auth_date);
  if (!freshness(authDate, nowSec)) return { ok: false, reason: 'expired' };

  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, reason: 'no_user' };
  return {
    ok: true,
    authDate,
    user: {
      id,
      first_name: data.first_name as string | undefined,
      last_name: data.last_name as string | undefined,
      username: data.username as string | undefined,
      photo_url: data.photo_url as string | undefined,
    },
  };
}

/** Test va skriptlar uchun: initData yasash (bot tokeni bilan imzolangan) */
export async function signInitData(
  fields: Record<string, string>,
  botToken: string,
): Promise<string> {
  const secret = await hmac(enc.encode('WebAppData'), botToken);
  const hash = hex(await hmac(secret, checkString(Object.entries(fields))));
  return new URLSearchParams({ ...fields, hash }).toString();
}

/** Test uchun: widget ma’lumotini imzolash */
export async function signWidget(
  fields: Record<string, string | number>,
  botToken: string,
): Promise<Record<string, string | number>> {
  const secret = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(botToken)));
  const entries: [string, string][] = Object.entries(fields).map(([k, v]) => [k, String(v)]);
  return { ...fields, hash: hex(await hmac(secret, checkString(entries))) };
}

export function fullName(u: TelegramUser): string {
  return [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
}
