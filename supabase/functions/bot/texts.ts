// Bot matnlari — qisqa; o‘zbek (lotin), ўзбек (кирилл), rus.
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

/** Keyinroq: guruhda "keldim / kelmadim / ketaman" orqali avtomatik davomat */
export const features = {
  groupAttendance: false,
};
