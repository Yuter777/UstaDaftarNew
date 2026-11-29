// pg_cron → edge function so‘rovlarini tekshirish.
// `x-cron-secret` = CRON_SECRET (agar secret qo‘yilgan bo‘lsa) yoki Vault’dagi `cron_secret`.
import { admin } from './admin.ts';
import { safeEqual } from './config.ts';

export async function isCronRequest(req: Request): Promise<boolean> {
  const got = req.headers.get('x-cron-secret') ?? '';
  if (got.length < 32) return false;
  const env = Deno.env.get('CRON_SECRET')?.trim();
  if (env) return safeEqual(got, env);
  const { data, error } = await admin().rpc('check_cron_secret', { p_secret: got });
  if (error) console.error('check_cron_secret', error.message);
  return !error && data === true;
}
