// Eslatmalar mantig‘i (sof funksiyalar — test qilinadi).
// Kirish: SQL funksiyalaridan kelgan qatorlar (reminder_targets_*), har biri = ega × obyekt.
import { formatMoney } from '../../../packages/core/src/index.ts';
import { toLang, type Lang } from '../_shared/lang.ts';

export type Kind = 'attendance' | 'promise';

export interface TargetRow {
  user_id: string;
  telegram_id: number | string;
  team_id: string;
  site_id: string;
  site_name: string;
  debt?: number | string | null;
  /** profiles.lang */
  lang?: string | null;
}

export interface Message {
  userId: string;
  telegramId: number;
  text: string;
  /** "Ochish" tugmasi matni (egasining tilida) */
  button: string;
  /** Mini App ichidagi yo‘l */
  path: string;
}

const TEXTS: Record<
  Lang,
  {
    attendance: (sites: string) => string;
    promise: (parts: string) => string;
    debt: (site: string, money: string) => string;
    open: string;
  }
> = {
  uz: {
    attendance: (s) => `Bugun ${s} davomati belgilanmagan`,
    promise: (p) => `Bugun mijoz pul berishga va’da qilgan: ${p}`,
    debt: (s, m) => `${s} — qarz ${m}`,
    open: 'Ochish',
  },
  'uz-Cyrl': {
    attendance: (s) => `Бугун ${s} давомати белгиланмаган`,
    promise: (p) => `Бугун мижоз пул беришга ваъда қилган: ${p}`,
    debt: (s, m) => `${s} — қарз ${m}`,
    open: 'Очиш',
  },
  ru: {
    attendance: (s) => `Сегодня не отмечен табель: ${s}`,
    promise: (p) => `Сегодня клиент обещал заплатить: ${p}`,
    debt: (s, m) => `${s} — долг ${m}`,
    open: 'Открыть',
  },
};

/** Har bir egaga bitta xabar (bir nechta obyekt bo‘lsa — bitta qatorda), egasining tilida */
export function buildMessages(kind: Kind, rows: TargetRow[]): Message[] {
  const byUser = new Map<string, TargetRow[]>();
  for (const r of rows) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  return [...byUser.values()].map((list) => {
    const first = list[0]!;
    const T = TEXTS[toLang(first.lang)];
    let text: string;
    if (kind === 'attendance') {
      text = T.attendance(list.map((r) => r.site_name).join(', '));
    } else {
      const parts = list.map((r) => {
        const debt = r.debt === null || r.debt === undefined ? null : Number(r.debt);
        return debt !== null && debt > 0 ? T.debt(r.site_name, formatMoney(debt)) : r.site_name;
      });
      text = T.promise(parts.join('; '));
    }
    return {
      userId: first.user_id,
      telegramId: Number(first.telegram_id),
      text,
      button: T.open,
      path: list.length === 1 ? `/sites/${first.site_id}` : '/',
    };
  });
}
