// auth-telegram — Telegram orqali kirish.
//   POST { mode: 'webapp', initData }  — Mini App ichida (Telegram imzosi tekshiriladi)
//   POST { mode: 'widget', data }      — eski Login Widget (eski kesh uchun qoldirilgan)
//     → { token_hash } — frontend `supabase.auth.verifyOtp({ token_hash, type: 'magiclink' })`
//   POST { mode: 'bot-start' }         — saytda: bot havolasi (t.me/<bot>?start=login_<token>)
//     → { token, url, expires_in }     (IP bo‘yicha 10 ta / 10 daqiqa)
//   POST { mode: 'bot-poll', token }   — sayt kutadi: botda «Ha, kiraman» bosildimi
//     → { status: 'pending' | 'rejected' | 'expired' } | { status: 'ok', token_hash } (bir marta)
import { admin } from '../_shared/admin.ts';
import {
  isExpired,
  LOGIN_PREFIX,
  LOGIN_TOKEN_RE,
  LOGIN_TTL_SEC,
  newLoginToken,
} from '../_shared/botLogin.ts';
import { botToken, sha256Hex } from '../_shared/config.ts';
import { json, preflight } from '../_shared/cors.ts';
import { clientIp, hashKey } from '../_shared/ip.ts';
import { verifyInitData, verifyWidget, type VerifyResult } from '../_shared/telegram.ts';
import { findOrCreateUser, magicTokenHash } from '../_shared/users.ts';

let botUsername: string | null = null;

/** Bot username (getMe, bir marta) */
async function usernameOf(token: string): Promise<string> {
  if (botUsername) return botUsername;
  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
    signal: AbortSignal.timeout(8000),
  });
  const j = (await res.json()) as { ok: boolean; result?: { username?: string } };
  if (!j.ok || !j.result?.username) throw new Error('getMe xato');
  botUsername = j.result.username;
  return botUsername;
}

async function botStart(req: Request, token: string): Promise<Response> {
  const db = admin();
  const { data: allowed, error: rlErr } = await db.rpc('hit_rate_limit', {
    p_key: `bl:${await hashKey(clientIp(req))}`,
    p_limit: 10,
    p_window_sec: 600,
  });
  if (rlErr) console.error('rate limit', rlErr);
  if (allowed === false) return json(req, { error: 'rate_limited' }, 429, { 'Retry-After': '600' });

  const loginToken = newLoginToken();
  const { error } = await db.from('login_requests').insert({
    token_hash: await sha256Hex(loginToken),
    expires_at: new Date(Date.now() + LOGIN_TTL_SEC * 1000).toISOString(),
    user_agent: (req.headers.get('user-agent') ?? '').slice(0, 300) || null,
  });
  if (error) throw error;
  const url = `https://t.me/${await usernameOf(token)}?start=${LOGIN_PREFIX}${loginToken}`;
  return json(req, { token: loginToken, url, expires_in: LOGIN_TTL_SEC });
}

async function botPoll(req: Request, loginToken: unknown): Promise<Response> {
  if (typeof loginToken !== 'string' || !LOGIN_TOKEN_RE.test(loginToken)) {
    return json(req, { status: 'expired' });
  }
  const db = admin();
  const { data: row, error } = await db
    .from('login_requests')
    .select('id, status, expires_at')
    .eq('token_hash', await sha256Hex(loginToken))
    .maybeSingle();
  if (error) throw error;
  if (!row || row.status === 'used') return json(req, { status: 'expired' });
  if (row.status === 'rejected') return json(req, { status: 'rejected' });
  if (row.status === 'pending') {
    return json(req, { status: isExpired(row.expires_at) ? 'expired' : 'pending' });
  }

  // confirmed → bir marta ishlatiladi (parallel so‘rovda faqat bittasi yutadi)
  const { data: used, error: ue } = await db
    .from('login_requests')
    .update({ status: 'used' })
    .eq('id', row.id)
    .eq('status', 'confirmed')
    .select('user_id')
    .maybeSingle();
  if (ue) throw ue;
  if (!used?.user_id) return json(req, { status: 'expired' });

  const { data: au, error: ae } = await db.auth.admin.getUserById(used.user_id);
  if (ae || !au.user?.email) throw ae ?? new Error('auth user topilmadi');
  return json(req, { status: 'ok', token_hash: await magicTokenHash(au.user.email) });
}

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;
  if (req.method !== 'POST') return json(req, { error: 'method' }, 405);

  let body: { mode?: string; initData?: string; data?: Record<string, unknown>; token?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: 'bad_json' }, 400);
  }

  try {
    const token = botToken();
    if (!token) return json(req, { error: 'not_configured' }, 503);

    if (body.mode === 'bot-start') return await botStart(req, token);
    if (body.mode === 'bot-poll') return await botPoll(req, body.token);

    let res: VerifyResult;
    if (body.mode === 'webapp' && typeof body.initData === 'string') {
      res = await verifyInitData(body.initData, token);
    } else if (body.mode === 'widget' && body.data && typeof body.data === 'object') {
      res = await verifyWidget(body.data, token);
    } else {
      return json(req, { error: 'bad_request' }, 400);
    }
    if (!res.ok) return json(req, { error: res.reason }, 401);

    const { email } = await findOrCreateUser(res.user);
    return json(req, { token_hash: await magicTokenHash(email) });
  } catch (e) {
    console.error('auth-telegram', e);
    return json(req, { error: 'server' }, 500);
  }
});
