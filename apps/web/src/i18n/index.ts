import { createI18n } from 'vue-i18n';
import uz from './uz';
import ru from './ru';

export type Messages = typeof uz;
export type Locale = 'uz' | 'ru';

export const i18n = createI18n<[Messages], Locale>({
  legacy: false,
  locale: 'uz',
  fallbackLocale: 'uz',
  messages: { uz, ru },
});
