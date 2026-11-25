import { createI18n } from 'vue-i18n';
import uz from './uz';
import ru from './ru';

export type Messages = typeof uz;
export type Locale = 'uz' | 'ru';

export const i18n = createI18n({
  legacy: false,
  locale: 'uz' as Locale,
  fallbackLocale: 'uz' as Locale,
  messages: { uz, ru },
  missingWarn: false,
  fallbackWarn: false,
});
