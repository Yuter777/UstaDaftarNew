import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysBetween,
  formatDayMonth,
  monthGrid,
  startOfWeek,
  weekDates,
} from './index.ts';

describe('dates', () => {
  it('addDays / daysBetween', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(daysBetween('2026-01-02', '2026-01-18')).toBe(16);
  });

  it('hafta dushanbadan', () => {
    expect(startOfWeek('2026-01-14')).toBe('2026-01-12');
    expect(startOfWeek('2026-01-18')).toBe('2026-01-12');
    expect(weekDates('2026-01-14')).toHaveLength(7);
    expect(weekDates('2026-01-14')[6]).toBe('2026-01-18');
  });

  it('oy kalendari: yanvar 2026 payshanbadan boshlanadi', () => {
    const g = monthGrid('2026-01-14');
    expect(g.slice(0, 4)).toEqual([null, null, null, '2026-01-01']);
    expect(g.length % 7).toBe(0);
    expect(g.filter(Boolean)).toHaveLength(31);
  });

  it('addMonths va format', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01');
    expect(formatDayMonth('2026-01-02')).toBe('02.01');
    expect(formatDayMonth('2026-01-02', true)).toBe('02.01.2026');
  });
});
