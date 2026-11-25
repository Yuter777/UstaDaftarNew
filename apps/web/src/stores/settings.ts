import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import { i18n, type Locale } from '@/i18n';

const KEY = 'usta-daftar:locale';

function initial(): Locale {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'uz' || v === 'ru') return v;
  } catch {
    /* empty */
  }
  return 'uz';
}

export const useSettingsStore = defineStore('settings', () => {
  const locale = ref<Locale>(initial());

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

  return { locale };
});
