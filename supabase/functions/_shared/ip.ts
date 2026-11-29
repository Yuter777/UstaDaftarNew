// So‘rov yuborgan IP (rate limit uchun) — xom holda saqlanmaydi, faqat qisqa xesh.

export function clientIp(req: Request): string {
  const xf = req.headers.get('x-forwarded-for');
  return (xf?.split(',')[0] ?? req.headers.get('x-real-ip') ?? 'unknown').trim();
}

/** IP xom holda saqlanmasin */
export async function hashKey(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
}
