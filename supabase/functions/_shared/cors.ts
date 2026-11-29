// CORS: faqat o‘z domenimiz (WEB_APP_URL + ALLOWED_ORIGINS, vergul bilan) + localhost / 127.0.0.1.
import { webAppUrl } from './config.ts';

/** ALLOWED_ORIGINS (vergul bilan) + sayt (WEB_APP_URL) origin’i */
export function buildAllowedOrigins(raw: string | undefined, webApp: string): string[] {
  const list = (raw ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  try {
    list.push(new URL(webApp).origin);
  } catch {
    // noto‘g‘ri WEB_APP_URL — faqat ALLOWED_ORIGINS
  }
  return list;
}

function allowedOrigins(): string[] {
  return buildAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS'), webAppUrl());
}

export function isAllowedOrigin(origin: string | null, list = allowedOrigins()): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
  } catch {
    return false;
  }
  return list.includes(origin);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  const h: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && isAllowedOrigin(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

/** OPTIONS so‘roviga javob (yoki null — davom etish) */
export function preflight(req: Request): Response | null {
  if (req.method !== 'OPTIONS') return null;
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export function json(req: Request, body: unknown, status = 200, extra: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}
