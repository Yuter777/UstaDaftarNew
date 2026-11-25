import { toIsoDate } from '@usta/core';
import { dataSource } from '@/data';

export interface UsdRate {
  rate: number;
  date: string;
  source: 'cbu';
}

export const MOCK_USD_RATE = 11_980;

/**
 * USD → UZS kursi. Mock rejimda qat'iy 11 980.
 * Supabase rejimida `fx-rate` edge function’dan (keyingi prompt).
 * Brauzerdan cbu.uz’ga to‘g‘ridan-to‘g‘ri so‘rov yuborilmaydi (CORS).
 */
export async function getUsdRate(date?: string): Promise<UsdRate> {
  const day = date ?? toIsoDate(new Date());
  if (dataSource === 'mock') return { rate: MOCK_USD_RATE, date: day, source: 'cbu' };
  // TODO(02-prompt): supabase.functions.invoke('fx-rate', { body: { date: day } })
  throw new Error('fx-rate edge function hali ulanmagan');
}
