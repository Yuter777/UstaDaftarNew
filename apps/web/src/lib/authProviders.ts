/**
 * Supabase’da qaysi tashqi kirish usullari yoqilganini bilish (`GET /auth/v1/settings` — ommaviy).
 * Google yoqilmagan bo‘lsa uning tugmalari ko‘rsatilmaydi — bosilganda xato bermasin.
 * Supabase → Authentication → Providers → Google yoqilsa, tugmalar o‘zi paydo bo‘ladi.
 */
import { ref } from 'vue';
import { isNative } from './native';

const CACHE_KEY = 'usta-daftar:google-enabled';
const isSupabase = import.meta.env.VITE_DATA_SOURCE === 'supabase';

function cached(): boolean {
  if (isNative) return false; // Google WebView ichida kirishga ruxsat bermaydi — faqat Telegram
  if (!isSupabase) return true; // mock rejimida hamma tugma
  try {
    return localStorage.getItem(CACHE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Google orqali kirish / ulash mumkinmi */
export const googleEnabled = ref(cached());

let loading: Promise<void> | null = null;

export function loadAuthProviders(): Promise<void> {
  if (!isSupabase || isNative) return Promise.resolve();
  loading ??= fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '' },
  })
    .then((r) => (r.ok ? (r.json() as Promise<{ external?: Record<string, boolean> }>) : null))
    .then((j) => {
      if (!j) return;
      googleEnabled.value = j.external?.google === true;
      try {
        localStorage.setItem(CACHE_KEY, googleEnabled.value ? '1' : '0');
      } catch {
        // localStorage yopiq — keshsiz ishlaymiz
      }
    })
    .catch(() => {
      loading = null; // internet yo‘q — keyingi safar qayta so‘raymiz
    });
  return loading;
}
