// cbu.uz javobini o‘qish (sof funksiyalar — test qilinadi).
// Javob namunasi: [{ "Ccy": "USD", "Rate": "11974.02", "Date": "27.11.2026", ... }]

export function parseCbu(body: unknown): { rate: number; date: string } | null {
  const item = Array.isArray(body) ? body[0] : body;
  if (!item || typeof item !== 'object') return null;
  const { Rate, Date: d } = item as { Rate?: unknown; Date?: unknown };
  const rate = Number(String(Rate ?? '').replace(',', '.'));
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(d ?? ''));
  return { rate, date: m ? `${m[3]}-${m[2]}-${m[1]}` : '' };
}

/** Toshkent vaqti bo‘yicha bugungi sana (UTC+5, yozgi vaqt yo‘q) */
export function tashkentToday(now = new Date()): string {
  return new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10);
}
