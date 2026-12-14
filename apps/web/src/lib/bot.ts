/** Telegram bot (t.me/<username>). Boshqa bot bilan ishlatilsa — `VITE_BOT_USERNAME`. */
export const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME || 'Usta_Daftar_Bot';

/**
 * Botni ochish linki. `start` — odam qayerdan kelgani: bot uni `bot_users.start_param` ga yozadi
 * (analitika). Telegram faqat `A-Z a-z 0-9 _ -` va 64 belgigacha qabul qiladi; `login_` band.
 */
export function botLink(start: string): string {
  return `https://t.me/${BOT_USERNAME}?start=${start}`;
}
