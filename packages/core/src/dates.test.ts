import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysBetween,
  siteWeekDates,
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

describe('siteWeekDates', () => {
  it('bugun boshlangan obyekt: oyna bugundan boshlanadi', () => {
    expect(siteWeekDates('2026-11-27', '2026-11-27')).toEqual([
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
  });
  it('8-kun — ikkinchi oyna', () => {
    expect(siteWeekDates('2026-12-04', '2026-11-27')[0]).toBe('2026-12-04');
    expect(siteWeekDates('2026-12-03', '2026-11-27')[0]).toBe('2026-11-27');
  });
  it('boshlanishdan oldingi sana — birinchi oyna', () => {
    expect(siteWeekDates('2026-11-20', '2026-11-27')[0]).toBe('2026-11-27');
  });
});
