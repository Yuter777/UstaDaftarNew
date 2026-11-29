/**
 * window.Telegram.WebApp ustidan kichik wrapper.
 * Telegramdan tashqarida hamma metodlar jim ishlaydi (xato bermaydi).
 */

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

interface TgWebApp {
  initData: string;
  initDataUnsafe?: { user?: TgUser; start_param?: string };
  ready(): void;
  expand(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  /** Telegram mavzusi (Bot API 6.0+) */
  colorScheme?: 'light' | 'dark';
  onEvent?(event: 'themeChanged', cb: () => void): void;
  openTelegramLink?(url: string): void;
  openLink?(url: string): void;
  BackButton?: {
    show(): void;
    hide(): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
  };
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
  };
}

interface TgLogin {
  auth(
    options: { bot_id: string; request_access?: 'write'; lang?: string },
    callback: (data: Record<string, unknown> | false) => void,
  ): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp; Login?: TgLogin };
  }
}

function wa(): TgWebApp | undefined {
  try {
    return typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
  } catch {
    return undefined;
  }
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // Telegramdan tashqarida yoki eski klientda — jim
  }
}

let backHandler: (() => void) | null = null;

export const telegram = {
  /** Haqiqatan Telegram ichida ochilganmi (initData bo‘sh emas) */
  get isInside(): boolean {
    return Boolean(wa()?.initData);
  },

  get initData(): string {
    return wa()?.initData ?? '';
  },

  get user(): TgUser | undefined {
    return wa()?.initDataUnsafe?.user;
  },

  get startParam(): string | undefined {
    return wa()?.initDataUnsafe?.start_param;
  },

  init(): void {
    const w = wa();
    if (!w) return;
    safe(() => w.ready());
    safe(() => w.expand());
    // Sarlavha/fon rangini mavzu qo‘yadi (stores/settings.ts → setColors)
  },

  /** Telegram ilovasining mavzusi (faqat Telegram ichida) */
  get colorScheme(): 'light' | 'dark' | undefined {
    return this.isInside ? wa()?.colorScheme : undefined;
  },

  /** Telegram oynasining sarlavha, fon va pastki panel rangi — ilova foniga mos */
  setColors(bg: string): void {
    const w = wa();
    if (!w || !this.isInside) return;
    safe(() => w.setHeaderColor?.(bg));
    safe(() => w.setBackgroundColor?.(bg));
    safe(() => w.setBottomBarColor?.(bg));
  },

  /** Foydalanuvchi Telegram mavzusini almashtirsa */
  onThemeChanged(cb: () => void): void {
    safe(() => wa()?.onEvent?.('themeChanged', cb));
  },

  haptic(style: 'light' | 'medium' | 'heavy' = 'light'): void {
    safe(() => wa()?.HapticFeedback?.impactOccurred(style));
  },

  notify(type: 'error' | 'success' | 'warning'): void {
    safe(() => wa()?.HapticFeedback?.notificationOccurred(type));
  },

  showBack(cb: () => void): void {
    const bb = wa()?.BackButton;
    if (!bb || !this.isInside) return;
    safe(() => {
      if (backHandler) bb.offClick(backHandler);
      backHandler = cb;
      bb.onClick(cb);
      bb.show();
    });
  },

  hideBack(): void {
    const bb = wa()?.BackButton;
    if (!bb) return;
    safe(() => {
      if (backHandler) bb.offClick(backHandler);
      backHandler = null;
      bb.hide();
    });
  },

  /** Tashqi brauzerda ochish (Telegram ichida) — Google OAuth webview’da ishlamaydi */
  openExternal(url: string): boolean {
    const w = wa();
    if (!w?.openLink || !this.isInside) return false;
    try {
      w.openLink(url);
      return true;
    } catch {
      return false;
    }
  },

  openTelegramLink(url: string): boolean {
    const w = wa();
    if (!w?.openTelegramLink || !this.isInside) return false;
    try {
      w.openTelegramLink(url);
      return true;
    } catch {
      return false;
    }
  },
};
