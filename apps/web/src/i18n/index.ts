import { createI18n } from 'vue-i18n';
import uz from './uz';
import uzCyrl from './uzCyrl';
import ru from './ru';

export type Messages = typeof uz;
/** `uz` — o‘zbek (lotin), `uz-Cyrl` — ўзбек (кирилл), `ru` — rus */
export type Locale = 'uz' | 'uz-Cyrl' | 'ru';

/** Til tanlash ro‘yxati: nomi har doim o‘z tilida/yozuvida ko‘rinadi */
export const LOCALES: readonly { code: Locale; label: string; short: string }[] = [
  { code: 'uz', label: 'O‘zbekcha (lotin)', short: 'O‘z' },
  { code: 'uz-Cyrl', label: 'Ўзбекча (кирилл)', short: 'Ўз' },
  { code: 'ru', label: 'Русский', short: 'Ру' },
];

export function isLocale(v: unknown): v is Locale {
  return v === 'uz' || v === 'uz-Cyrl' || v === 'ru';
}

export const i18n = createI18n({
  legacy: false,
  locale: 'uz' as Locale,
  fallbackLocale: 'uz' as Locale,
  messages: { uz, 'uz-Cyrl': uzCyrl, ru },
  missingWarn: false,
  fallbackWarn: false,
});
