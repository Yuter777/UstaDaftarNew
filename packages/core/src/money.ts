import type { Currency, Money, RateSource } from './types.ts';

/** So‘m butun songa, dollar 2 xonagacha. */
export function roundMoney(n: number, currency: Currency = 'UZS'): number {
  if (currency === 'USD') return Math.round(n * 100) / 100;
  return Math.round(n);
}

export function toUzs(money: Money): number {
  const rate = money.currency === 'UZS' ? 1 : money.rateToUzs;
  return Math.round(money.amount * rate);
}

export function uzs(amount: number): Money {
  return { amount, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' };
}

export function usd(amount: number, rateToUzs: number, rateSource: RateSource = 'cbu'): Money {
  return { amount: roundMoney(amount, 'USD'), currency: 'USD', rateToUzs, rateSource };
}

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * `2 150 000`, `$1 250.50`, `$200`.
 * Minglik ajratuvchi — oddiy bo‘sh joy.
 */
export function formatMoney(n: number, currency: Currency = 'UZS'): string {
  const neg = n < 0;
  const abs = Math.abs(roundMoney(n, currency));
  let body: string;
  if (currency === 'USD') {
    const hasCents = Math.round(abs * 100) % 100 !== 0;
    const [i = '0', f] = abs.toFixed(hasCents ? 2 : 0).split('.');
    body = '$' + groupThousands(i) + (f ? '.' + f : '');
  } else {
    body = groupThousands(String(abs));
  }
  return (neg ? '−' : '') + body;
}

/** Qisqa ko‘rinish: `24 mln`, `1,5 mln`, `500 ming`. */
export function formatCompact(n: number, units = { mln: 'mln', ming: 'ming' }): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    const v = Math.round((abs / 1_000_000) * 10) / 10;
    return `${sign}${String(v).replace('.', ',')} ${units.mln}`;
  }
  if (abs >= 1_000) {
    const v = Math.round((abs / 1_000) * 10) / 10;
    return `${sign}${String(v).replace('.', ',')} ${units.ming}`;
  }
  return sign + String(Math.round(abs));
}

/** Kiritilgan matndan raqam: "2 150 000" → 2150000, "12,5" → 12.5 */
export function parseAmount(input: string): number {
  const cleaned = input
    .replace(/[\s ]/g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}
