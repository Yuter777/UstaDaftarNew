// Foydalanuvchi fikrlari (sof funksiyalar — `deno test` bilan sinaladi).
//
// Botga shaxsiy chatda yozilgan matn yoki ovozli xabar adminga (Usta Daftar egasi) boradi:
// tepasida kimdan ekanligi va `#u<telegram_id>` belgisi. Admin shu xabarga «reply» qilsa,
// javobi o‘sha foydalanuvchiga qaytadi (belgidan topiladi).

export type FeedbackKind =
  'text' | 'voice' | 'video_note' | 'audio' | 'video' | 'photo' | 'document';

/** Sarlavhani (caption) o‘ziga sig‘dira oladigan turlar — admin bitta xabar oladi */
export const CAPTIONABLE: ReadonlySet<FeedbackKind> = new Set([
  'voice',
  'audio',
  'video',
  'photo',
  'document',
]);

/** Telegram cheklovlari */
export const TEXT_LIMIT = 4096;
export const CAPTION_LIMIT = 1024;

interface MessageLike {
  text?: string;
  voice?: unknown;
  video_note?: unknown;
  audio?: unknown;
  video?: unknown;
  photo?: unknown;
  document?: unknown;
}

const MEDIA = ['voice', 'video_note', 'audio', 'video', 'photo', 'document'] as const;

/** Fikr sifatida qabul qilinadigan xabar turi; buyruq, stiker va h.k. — null */
export function feedbackKind(m: MessageLike): FeedbackKind | null {
  if (typeof m.text === 'string') {
    const t = m.text.trim();
    return t && !t.startsWith('/') ? 'text' : null;
  }
  return MEDIA.find((k) => Boolean(m[k])) ?? null;
}

export interface Sender {
  id: number;
  firstName?: string;
  lastName?: string;
  username?: string;
  lang: string;
  /** Daftari bormi (ilovaga kirganmi) */
  hasProfile: boolean;
  sites: number;
  workers: number;
}

const TAG = '#u';

/** Admin ko‘radigan sarlavha: kim, daftari qanday, javob uchun belgi */
export function feedbackHeader(s: Sender): string {
  const name = [s.firstName, s.lastName].filter(Boolean).join(' ').trim() || 'Ismsiz';
  const who = s.username ? `${name} (@${s.username})` : name;
  const daftar = s.hasProfile
    ? `Daftar: ${s.sites} obyekt · ${s.workers} odam`
    : 'Daftar hali ochilmagan';
  return [`💬 Fikr — ${who}`, `${daftar} · til: ${s.lang}`, `${TAG}${s.id}`].join('\n');
}

/**
 * Sarlavha + foydalanuvchi matni; Telegram chegarasidan (UTF-16 belgilarda) oshsa matn
 * qisqartiriladi. Emoji o‘rtasidan kesilmaydi.
 */
export function withHeader(header: string, body: string | undefined, limit: number): string {
  const b = body?.trim();
  if (!b) return header.slice(0, limit);
  if (header.length + 2 + b.length <= limit) return `${header}\n\n${b}`;
  const room = limit - header.length - 3; // "\n\n" + "…"
  if (room <= 0) return header.slice(0, limit);
  let cut = '';
  for (const ch of b) {
    if (cut.length + ch.length > room) break;
    cut += ch;
  }
  return `${header}\n\n${cut}…`;
}

/**
 * Admin «reply» qilgan xabardan foydalanuvchi ID’si: alohida qatordagi birinchi belgi.
 * U sarlavhada, foydalanuvchi matnidan oldin turadi; ismga yozilgan belgi qator boshida
 * bo‘lmaydi — soxta belgi ishlamaydi.
 */
export function replyTarget(text: string | undefined | null): number | null {
  const m = text?.match(/^#u(\d{4,15})$/m);
  return m ? Number(m[1]) : null;
}

/** Toshkent bo‘yicha bugungi sana (YYYY-MM-DD); UTC+5, yozgi vaqt yo‘q */
export function tashkentDay(now = Date.now()): string {
  return new Date(now + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
