/**
 * Oddiy brauzerda Telegram bilan kirish — rasmiy Login Widget (popup).
 * https://core.telegram.org/widgets/login
 */

const SCRIPT_URL = 'https://telegram.org/js/telegram-widget.js?22';

export class AuthCancelledError extends Error {
  constructor() {
    super('auth cancelled');
    this.name = 'AuthCancelledError';
  }
}

let loading: Promise<void> | null = null;

/** Skriptni oldindan yuklab qo‘yish (bosilganda popup darhol ochilsin) */
export function preloadTelegramWidget(): Promise<void> {
  if (window.Telegram?.Login) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error('telegram-widget.js yuklanmadi'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Popup ochadi; foydalanuvchi ruxsat bersa imzolangan ma’lumot qaytadi */
export async function telegramWidgetAuth(lang: string): Promise<Record<string, unknown>> {
  const botId = import.meta.env.VITE_BOT_ID;
  if (!botId) throw new Error('VITE_BOT_ID sozlanmagan');
  await preloadTelegramWidget();
  const login = window.Telegram?.Login;
  if (!login) throw new Error('Telegram.Login yo‘q');
  return new Promise((resolve, reject) => {
    login.auth({ bot_id: botId, request_access: 'write', lang }, (data) => {
      if (data && typeof data === 'object') resolve(data);
      else reject(new AuthCancelledError());
    });
  });
}
