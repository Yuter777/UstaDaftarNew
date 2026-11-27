/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'mock' | 'supabase';
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Bot username (@siz), masalan UstaDaftarBot */
  readonly VITE_BOT_USERNAME?: string;
  /** Bot ID — tokenning ":" gacha bo‘lgan raqam qismi (maxfiy emas). Login Widget uchun. */
  readonly VITE_BOT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
