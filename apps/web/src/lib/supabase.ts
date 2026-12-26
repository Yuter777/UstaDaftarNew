import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { fetchWithTimeout } from './net';

export const AUTH_STORAGE_KEY = 'usta-daftar:auth';

let client: SupabaseClient | null = null;

/** Supabase klient (faqat VITE_DATA_SOURCE=supabase bo‘lganda chaqiriladi) */
export function supabase(): SupabaseClient {
  if (client) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY sozlanmagan');
  client = createClient(url, key, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: AUTH_STORAGE_KEY,
    },
    global: { fetch: fetchWithTimeout },
  });
  return client;
}
