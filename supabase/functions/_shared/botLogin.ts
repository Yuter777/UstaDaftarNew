// Saytga bot orqali kirish (sof funksiyalar — test qilinadi).
//
// 1. Sayt: auth-telegram { mode: 'bot-start' } → { token, url: t.me/<bot>?start=login_<token> }
// 2. Foydalanuvchi botda «Ha, kiraman» bosadi → login_requests.status = 'confirmed'
// 3. Sayt: auth-telegram { mode: 'bot-poll', token } → { status: 'ok', token_hash } (bir marta)
// Bazada faqat sha256(token) saqlanadi; token brauzerda va bot havolasida.

/** So‘rov amal qilish muddati (migratsiyadagi default bilan bir xil) */
export const LOGIN_TTL_SEC = 5 * 60;
export const LOGIN_PREFIX = 'login_';
/** 32 bayt base64url = 43 belgi (Telegram start parametri: [A-Za-z0-9_-], ≤ 64) */
export const LOGIN_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function newLoginToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** /start parametridan token (noto‘g‘ri bo‘lsa null) */
export function tokenFromStart(payload: string | undefined): string | null {
  const p = (payload ?? '').trim();
  if (!p.startsWith(LOGIN_PREFIX)) return null;
  const t = p.slice(LOGIN_PREFIX.length);
  return LOGIN_TOKEN_RE.test(t) ? t : null;
}

export function isExpired(expiresAt: string, now = Date.now()): boolean {
  const t = Date.parse(expiresAt);
  return !Number.isFinite(t) || t <= now;
}

/** User-Agent → «Chrome · Windows» (bot so‘raydi: shu qurilmadan kirayapsizmi?) */
export function describeDevice(ua: string | null | undefined): string {
  const s = ua ?? '';
  const browser = /YaBrowser/.test(s)
    ? 'Yandex'
    : /Edg\//.test(s)
      ? 'Edge'
      : /OPR\/|Opera/.test(s)
        ? 'Opera'
        : /Firefox\//.test(s)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(s)
            ? 'Chrome'
            : /Safari\//.test(s)
              ? 'Safari'
              : '';
  const os = /Android/.test(s)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(s)
      ? 'iPhone'
      : /Windows/.test(s)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(s)
          ? 'Mac'
          : /Linux/.test(s)
            ? 'Linux'
            : '';
  return [browser, os].filter(Boolean).join(' · ');
}
