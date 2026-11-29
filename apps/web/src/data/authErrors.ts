/** Foydalanuvchi kirishni o‘zi bekor qildi (xato ko‘rsatilmaydi) */
export class AuthCancelledError extends Error {
  constructor() {
    super('auth cancelled');
    this.name = 'AuthCancelledError';
  }
}

/** Bot orqali kirish: havola eskirdi yoki botda «Yo‘q» bosildi */
export class BotLoginError extends Error {
  constructor(readonly reason: 'expired' | 'rejected') {
    super(`bot login ${reason}`);
    this.name = 'BotLoginError';
  }
}
