import { toIsoDate } from '@usta/core';
import { dataSource } from '@/data';
import { isOffline } from './net';
import { supabase } from './supabase';

export interface UsdRate {
  rate: number;
  date: string;
  source: 'cbu';
  /** cbu.uz ishlamadi — oxirgi saqlangan kurs */
  stale?: boolean;
}

export const MOCK_USD_RATE = 11_980;

/**
 * USD → UZS kursi. Mock rejimda qat'iy 11 980.
 * Supabase rejimida `fx-rate` edge function’dan (u cbu.uz’dan olib keshlaydi).
 * Brauzerdan cbu.uz’ga to‘g‘ridan-to‘g‘ri so‘rov yuborilmaydi (CORS).
 */
export async function getUsdRate(date?: string): Promise<UsdRate> {
  const day = date ?? toIsoDate(new Date());
  if (dataSource === 'mock') return { rate: MOCK_USD_RATE, date: day, source: 'cbu' };
  if (isOffline()) throw new TypeError('offline');
  const { data, error } = await supabase().functions.invoke<UsdRate>('fx-rate', {
    body: { date: day },
  });
  if (error || !data || !(data.rate > 0)) throw error ?? new Error('fx-rate');
  return data;
}
