import { describe, expect, it } from 'vitest';
import {
  formatCompact,
  formatMoney,
  parseAmount,
  toUzs,
  usd,
  uzs,
  WORK_DAYS_PER_MONTH,
  ARCHIVE_AFTER_DAYS,
} from './index.ts';

describe('money', () => {
  it('formatMoney so‘m', () => {
    expect(formatMoney(2_150_000)).toBe('2 150 000');
    expect(formatMoney(0)).toBe('0');
    expect(formatMoney(999)).toBe('999');
    expect(formatMoney(-50_000)).toBe('−50 000');
    expect(formatMoney(1234.6)).toBe('1 235');
  });

  it('formatMoney dollar', () => {
    expect(formatMoney(1250.5, 'USD')).toBe('$1 250.50');
    expect(formatMoney(200, 'USD')).toBe('$200');
    expect(formatMoney(0.005 + 10, 'USD')).toBe('$10.01');
  });

  it('toUzs — yozuvning o‘z kursi bilan', () => {
    expect(toUzs(usd(200, 11_980))).toBe(2_396_000);
    expect(toUzs(uzs(604_000))).toBe(604_000);
    expect(toUzs({ amount: 5, currency: 'UZS', rateToUzs: 999, rateSource: 'manual' })).toBe(5);
  });

  it('formatCompact', () => {
    expect(formatCompact(24_000_000)).toBe('24 mln');
    expect(formatCompact(1_500_000)).toBe('1,5 mln');
    expect(formatCompact(500_000)).toBe('500 ming');
    expect(formatCompact(900)).toBe('900');
  });

  it('parseAmount', () => {
    expect(parseAmount('2 150 000')).toBe(2_150_000);
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('')).toBe(0);
  });

  it('konstantalar', () => {
    expect(WORK_DAYS_PER_MONTH).toBe(26);
    expect(ARCHIVE_AFTER_DAYS).toBe(2);
  });
});
