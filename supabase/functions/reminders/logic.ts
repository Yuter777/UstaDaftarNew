// Eslatmalar mantig‘i (sof funksiyalar — test qilinadi).
// Kirish: SQL funksiyalaridan kelgan qatorlar (reminder_targets_*), har biri = ega × obyekt.
import { formatMoney } from '../../../packages/core/src/index.ts';
import { type Lang, toLang } from '../_shared/lang.ts';

export type Kind = 'attendance' | 'promise';
/**
 * Davomat eslatmasi bosqichi:
 *   evening (18:00) — bugun ilovani umuman ochmaganlarga;
 *   late    (22:00) — ochgan, lekin davomatni hali belgilamaganlarga.
 * Kuniga ko‘pi bilan bitta eslatma (reminder_log) — 18:00 da olgan odamga 22:00 da qayta kelmaydi.
 */
export type Stage = 'evening' | 'late';

export interface TargetRow {
  user_id: string;
  telegram_id: number | string;
  team_id: string;
  site_id: string;
  site_name: string;
  debt?: number | string | null;
  /** profiles.lang */
  lang?: string | null;
  /** Bugun ilovani ochganmi (app_visits) — faqat davomat eslatmasida */
  opened_today?: boolean | null;
}

export function parseStage(v: unknown): Stage {
  return v === 'late' ? 'late' : 'evening';
}

/** Shu bosqichda kimga eslatiladi (ega bo‘yicha: ilovani ochgan/ochmagan) */
export function forStage(rows: TargetRow[], stage: Stage): TargetRow[] {
  return rows.filter((r) => Boolean(r.opened_today) === (stage === 'late'));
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
    /** 22:00: ilovani ochgan, lekin belgilamagan */
    attendanceLate: (sites: string) => string;
    promise: (parts: string) => string;
    debt: (site: string, money: string) => string;
    open: string;
  }
> = {
  uz: {
    attendance: (s) => `Bugun ${s} davomati belgilanmagan`,
    attendanceLate: (s) =>
      `Bugungi davomat hali belgilanmadi: ${s}. Kun tugashidan oldin belgilab qo‘ying`,
    promise: (p) => `Bugun mijoz pul berishga va’da qilgan: ${p}`,
    debt: (s, m) => `${s} — qarz ${m}`,
    open: 'Ochish',
  },
  'uz-Cyrl': {
    attendance: (s) => `Бугун ${s} давомати белгиланмаган`,
    attendanceLate: (s) =>
      `Бугунги давомат ҳали белгиланмади: ${s}. Кун тугашидан олдин белгилаб қўйинг`,
    promise: (p) => `Бугун мижоз пул беришга ваъда қилган: ${p}`,
    debt: (s, m) => `${s} — қарз ${m}`,
    open: 'Очиш',
  },
  ru: {
    attendance: (s) => `Сегодня не отмечен табель: ${s}`,
    attendanceLate: (s) => `Табель за сегодня ещё не отмечен: ${s}. Отметьте до конца дня`,
    promise: (p) => `Сегодня клиент обещал заплатить: ${p}`,
    debt: (s, m) => `${s} — долг ${m}`,
    open: 'Открыть',
  },
};

/** Har bir egaga bitta xabar (bir nechta obyekt bo‘lsa — bitta qatorda), egasining tilida */
export function buildMessages(kind: Kind, rows: TargetRow[], stage: Stage = 'evening'): Message[] {
  const byUser = new Map<string, TargetRow[]>();
  for (const r of rows) {
    byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  }
  return [...byUser.values()].map((list) => {
    const first = list[0]!;
    const T = TEXTS[toLang(first.lang)];
    let text: string;
    if (kind === 'attendance') {
      const sites = list.map((r) => r.site_name).join(', ');
      text = stage === 'late' ? T.attendanceLate(sites) : T.attendance(sites);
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
