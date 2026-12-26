/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'mock' | 'supabase';
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Telegram bot username (@ siz). Berilmasa — Usta_Daftar_Bot */
  readonly VITE_BOT_USERNAME?: string;
  /** Android ilova: ulashiladigan havolalar uchun sayt manzili */
  readonly VITE_PUBLIC_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
