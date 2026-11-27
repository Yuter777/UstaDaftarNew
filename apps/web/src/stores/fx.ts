import { defineStore } from 'pinia';
import { ref } from 'vue';
import { toIsoDate } from '@usta/core';
import { getUsdRate, MOCK_USD_RATE } from '@/lib/fx';

const KEY = 'usta-daftar:fx';

interface Cached {
  date: string;
  rate: number;
  stale?: boolean;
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
  /** Kurs eski (cbu.uz ishlamadi yoki internet yo‘q) — qo‘lda tekshirish tavsiya etiladi */
  const stale = ref<boolean>(cached?.stale ?? false);

  async function ensure(): Promise<number> {
    if (date.value === today && !stale.value) return rate.value;
    loading.value = true;
    try {
      const r = await getUsdRate(today);
      rate.value = r.rate;
      // eski kurs bo‘lsa sanani bugun deb belgilamaymiz — keyingi safar yana so‘raladi
      date.value = r.stale ? r.date : today;
      stale.value = Boolean(r.stale);
      localStorage.setItem(
        KEY,
        JSON.stringify({ date: date.value, rate: r.rate, stale: stale.value }),
      );
    } catch {
      // oxirgi ma'lum kurs qoladi
      stale.value = date.value !== today;
    } finally {
      loading.value = false;
    }
    return rate.value;
  }

  return { rate, date, loading, stale, ensure };
});
