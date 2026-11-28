import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import { i18n, isLocale, type Locale } from '@/i18n';
import { telegram } from '@/lib/telegram';

const KEY = 'usta-daftar:locale';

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

  return { locale, adopt, choose };
});
