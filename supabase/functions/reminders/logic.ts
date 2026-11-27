// Eslatmalar mantig‘i (sof funksiyalar — test qilinadi).
// Kirish: SQL funksiyalaridan kelgan qatorlar (reminder_targets_*), har biri = ega × obyekt.
import { formatMoney } from '../../../packages/core/src/index.ts';

export type Kind = 'attendance' | 'promise';

export interface TargetRow {
  user_id: string;
  telegram_id: number | string;
  team_id: string;
  site_id: string;
  site_name: string;
  debt?: number | string | null;
}

export interface Message {
  userId: string;
  telegramId: number;
  text: string;
  /** Mini App ichidagi yo‘l */
  path: string;
}

/** Har bir egaga bitta xabar (bir nechta obyekt bo‘lsa — bitta qatorda) */
export function buildMessages(kind: Kind, rows: TargetRow[]): Message[] {
  const byUser = new Map<string, TargetRow[]>();
  for (const r of rows) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  return [...byUser.values()].map((list) => {
    const first = list[0]!;
    let text: string;
    if (kind === 'attendance') {
      text = `Bugun ${list.map((r) => r.site_name).join(', ')} davomati belgilanmagan`;
    } else {
      const parts = list.map((r) => {
        const debt = r.debt === null || r.debt === undefined ? null : Number(r.debt);
        return debt !== null && debt > 0
          ? `${r.site_name} — qarz ${formatMoney(debt)}`
          : r.site_name;
      });
      text = `Bugun mijoz pul berishga va’da qilgan: ${parts.join('; ')}`;
    }
    return {
      userId: first.user_id,
      telegramId: Number(first.telegram_id),
      text,
      path: list.length === 1 ? `/obyekt/${first.site_id}` : '/',
    };
  });
}
