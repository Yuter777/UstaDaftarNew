/** Sana yordamchilari. Hammasi `YYYY-MM-DD` satrlari bilan (vaqt zonasisiz). */

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, n: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

/** b − a, kunlarda */
export function daysBetween(a: string, b: string): number {
  const ms = parseIsoDate(b).getTime() - parseIsoDate(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** 0 = Dushanba … 6 = Yakshanba */
export function weekdayIndex(iso: string): number {
  return (parseIsoDate(iso).getDay() + 6) % 7;
}

/** Haftaning dushanbasi */
export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function weekDates(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Obyekt haftasi: 7 kunlik oyna obyekt boshlangan kundan hisoblanadi
 * (startDate, +7, +14 …). Boshlanishdan oldingi kunlar ko‘rsatilmaydi.
 */
export function siteWeekDates(iso: string, startDate: string): string[] {
  const offset = Math.max(0, daysBetween(startDate, iso));
  const first = addDays(startDate, offset - (offset % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + '01';
}

export function addMonths(iso: string, n: number): string {
  const d = parseIsoDate(startOfMonth(iso));
  d.setMonth(d.getMonth() + n);
  return toIsoDate(d);
}

export function daysInMonth(iso: string): number {
  const d = parseIsoDate(startOfMonth(iso));
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** Oy kalendari: dushanbadan boshlanadigan to‘r, oy tashqarisidagi kataklar `null`. */
export function monthGrid(iso: string): (string | null)[] {
  const first = startOfMonth(iso);
  const lead = weekdayIndex(first);
  const n = daysInMonth(iso);
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 0; i < n; i++) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** `02.01` yoki `02.01.2026` */
export function formatDayMonth(iso: string, withYear = false): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return withYear ? `${d}.${m}.${y}` : `${d}.${m}`;
}
