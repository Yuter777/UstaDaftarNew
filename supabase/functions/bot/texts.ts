// Bot matnlari — qisqa; o‘zbek (lotin), ўзбек (кирилл), rus.
import type { LanguageCode } from 'grammy/types';
import type { Lang } from '../_shared/lang.ts';

export interface BotTexts {
  start: string;
  open: string;
  hint: string;
  notifyTitle: string;
  notifyAttendance: (on: boolean) => string;
  notifyPromise: (on: boolean) => string;
  noProfile: string;
  saved: string;
}

const mark = (on: boolean) => (on ? '✅' : '⬜️');

export const TEXTS: Record<Lang, BotTexts> = {
  uz: {
    start: 'Salom! Bu — Usta Daftar: davomat va hisob daftari.\nPastdagi tugmani bosing.',
    open: 'Daftarni ochish',
    hint: 'Daftar shu yerda ochiladi 👇',
    notifyTitle: 'Eslatmalar:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — davomat`,
    notifyPromise: (on) => `${mark(on)} 09:00 — mijoz va’dasi`,
    noProfile: 'Avval daftarni bir marta oching.',
    saved: 'Saqlandi',
  },
  'uz-Cyrl': {
    start: 'Салом! Бу — Usta Daftar: давомат ва ҳисоб дафтари.\nПастдаги тугмани босинг.',
    open: 'Дафтарни очиш',
    hint: 'Дафтар шу ерда очилади 👇',
    notifyTitle: 'Эслатмалар:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — давомат`,
    notifyPromise: (on) => `${mark(on)} 09:00 — мижоз ваъдаси`,
    noProfile: 'Аввал дафтарни бир марта очинг.',
    saved: 'Сақланди',
  },
  ru: {
    start: 'Здравствуйте! Это Usta Daftar — табель и расчёты для мастеров.\nНажмите кнопку ниже.',
    open: 'Открыть дафтар',
    hint: 'Дафтар открывается здесь 👇',
    notifyTitle: 'Напоминания:',
    notifyAttendance: (on) => `${mark(on)} 18:00 — табель`,
    notifyPromise: (on) => `${mark(on)} 09:00 — обещание клиента`,
    noProfile: 'Сначала откройте дафтар один раз.',
    saved: 'Сохранено',
  },
};

/**
 * Bot profili (`/bot/setup` o‘rnatadi): buyruqlar, tavsif, menyu tugmasi.
 * Birinchisi — standart (til kodisiz); Telegram `language_code` krillni ajratmaydi, shuning uchun
 * o‘zbekcha faqat lotinda.
 */
export const SETUP: {
  languageCode?: LanguageCode;
  commands: { command: string; description: string }[];
  shortDescription: string;
  description: string;
  menuButton: string;
}[] = [
  {
    commands: [
      { command: 'start', description: 'Daftarni ochish' },
      { command: 'eslatmalar', description: 'Eslatmalarni yoqish / o‘chirish' },
    ],
    shortDescription: 'Ustalar uchun davomat va hisob daftari',
    description:
      'Usta Daftar — qurilish va pardoz brigadasi uchun davomat va hisob-kitob.\n' +
      'Obyektlar, odamlar, kunlik davomat, avans va to‘lovlar — hammasi bitta daftarda.\n\n' +
      '«Boshlash» tugmasini bosing.',
    menuButton: 'Daftar',
  },
  {
    languageCode: 'ru',
    commands: [
      { command: 'start', description: 'Открыть дафтар' },
      { command: 'eslatmalar', description: 'Напоминания' },
    ],
    shortDescription: 'Табель и расчёты для мастеров',
    description:
      'Usta Daftar — табель и расчёты для строительной и отделочной бригады.\n' +
      'Объекты, люди, ежедневный табель, авансы и оплаты — всё в одном дафтаре.\n\n' +
      'Нажмите «Запустить».',
    menuButton: 'Daftar',
  },
];

/** Keyinroq: guruhda "keldim / kelmadim / ketaman" orqali avtomatik davomat */
export const features = {
  groupAttendance: false,
};
