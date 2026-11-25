import { defineStore } from 'pinia';
import { ref } from 'vue';
import { toIsoDate } from '@usta/core';
import { getUsdRate, MOCK_USD_RATE } from '@/lib/fx';

const KEY = 'usta-daftar:fx';

interface Cached {
  date: string;
  rate: number;
}

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

/** USD kursi — kuniga bir marta olinadi va keshlanadi (Pinia + localStorage). */
export const useFxStore = defineStore('fx', () => {
  const cached = readCache();
  const today = toIsoDate(new Date());
  const rate = ref<number>(cached?.rate ?? MOCK_USD_RATE);
  const date = ref<string>(cached?.date ?? '');
  const loading = ref(false);

  async function ensure(): Promise<number> {
    if (date.value === today) return rate.value;
    loading.value = true;
    try {
      const r = await getUsdRate(today);
      rate.value = r.rate;
      date.value = r.date;
      localStorage.setItem(KEY, JSON.stringify({ date: r.date, rate: r.rate }));
    } catch {
      // oxirgi ma'lum kurs qoladi
    } finally {
      loading.value = false;
    }
    return rate.value;
  }

  return { rate, date, loading, ensure };
});
