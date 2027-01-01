import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { i18n, isLocale, type Locale } from '@/i18n';
import { setSystemBars } from '@/lib/native';
import { telegram } from '@/lib/telegram';

const KEY = 'usta-daftar:locale';
/** index.html dagi boshlang‘ich skript ham shu kalitni o‘qiydi */
const THEME_KEY = 'usta-daftar:theme';

/** Ko‘rinish: tungi (standart), kunduzgi yoki telefon/Telegram bo‘yicha */
export type Theme = 'dark' | 'light' | 'system';
export const THEMES: readonly Theme[] = ['dark', 'light', 'system'];

function storedTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'system' ? v : 'dark';
  } catch {
    return 'dark';
  }
}

/** Telegram ichida — Telegram mavzusi, aks holda telefon/brauzer sozlamasi */
function prefersDark(): boolean {
  const tg = telegram.colorScheme;
  if (tg) return tg === 'dark';
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

/** «Tugagan» obyektlar ko‘rinishi: katta karta, ro‘yxat yoki kichik kataklar */
export type FinishedView = 'block' | 'list' | 'small';
const FINISHED_VIEW_KEY = 'usta-daftar:finished-view';
/** Shundan ko‘p tugagan obyekt bo‘lsa, katta kartalar uzun scroll bo‘ladi — standart ro‘yxat */
const MANY_FINISHED = 8;

export function defaultFinishedView(count: number): FinishedView {
  return count > MANY_FINISHED ? 'list' : 'block';
}

function storedFinishedView(): FinishedView | null {
  try {
    const v = localStorage.getItem(FINISHED_VIEW_KEY);
    return v === 'block' || v === 'list' || v === 'small' ? v : null;
  } catch {
    return null;
  }
}

const FALLBACK_BG = { dark: '#141311', light: '#f4f2ee' } as const;

function applyTheme(t: 'dark' | 'light') {
  const root = document.documentElement;
  root.dataset.theme = t;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || FALLBACK_BG[t];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  telegram.setColors(bg);
  void setSystemBars(t);
}

function stored(): Locale | null {
  try {
    const v = localStorage.getItem(KEY);
    return isLocale(v) ? v : null;
  } catch {
    return null;
  }
}

/** Bu qurilmada til tanlanmagan bo‘lsa: Telegram tili rus bo‘lsa — rus, aks holda o‘zbek (lotin) */
function guess(): Locale {
  return telegram.user?.language_code === 'ru' ? 'ru' : 'uz';
}

export const useSettingsStore = defineStore('settings', () => {
  const saved = stored();
  /** Foydalanuvchi shu qurilmada tilni o‘zi tanlaganmi */
  let chosen = saved !== null;
  const locale = ref<Locale>(saved ?? guess());

  function apply(l: Locale) {
    i18n.global.locale.value = l;
    document.documentElement.lang = l;
  }

  apply(locale.value);
  watch(locale, (l) => {
    apply(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* empty */
    }
  });

  /** Profil sozlamasidan kelgan til — faqat shu qurilmada til hali tanlanmagan bo‘lsa */
  function adopt(l: Locale | undefined) {
    if (chosen || !l) return;
    chosen = true;
    locale.value = l;
  }

  /** Foydalanuvchi tilni o‘zi tanladi */
  function choose(l: Locale) {
    chosen = true;
    locale.value = l;
  }

  // --- ko‘rinish (mavzu) ---
  const theme = ref<Theme>(storedTheme());
  const systemDark = ref(prefersDark());
  const effectiveTheme = computed<'dark' | 'light'>(() =>
    theme.value === 'system' ? (systemDark.value ? 'dark' : 'light') : theme.value,
  );

  watch(effectiveTheme, applyTheme, { immediate: true });
  watch(theme, (t) => {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* empty */
    }
  });

  const refreshSystem = () => (systemDark.value = prefersDark());
  telegram.onThemeChanged(refreshSystem);
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refreshSystem);
  } catch {
    /* eski brauzer */
  }

  function setTheme(t: Theme) {
    theme.value = t;
  }

  // --- tugagan obyektlar ko‘rinishi ---
  /** null — foydalanuvchi hali tanlamagan (`defaultFinishedView`) */
  const finishedView = ref<FinishedView | null>(storedFinishedView());
  function setFinishedView(v: FinishedView) {
    finishedView.value = v;
    try {
      localStorage.setItem(FINISHED_VIEW_KEY, v);
    } catch {
      /* empty */
    }
  }

  return {
    locale,
    adopt,
    choose,
    theme,
    effectiveTheme,
    setTheme,
    finishedView,
    setFinishedView,
  };
});
