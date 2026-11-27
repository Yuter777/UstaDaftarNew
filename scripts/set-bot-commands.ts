/**
 * Botni sozlash: buyruqlar, menyu tugmasi (Mini App) va webhook.
 * Ishga tushirish (Node 22.6+ TS’ni o‘zi o‘qiydi):
 *
 *   BOT_TOKEN=... WEB_APP_URL=https://ustadaftar.uz \
 *   WEBHOOK_URL=https://<ref>.supabase.co/functions/v1/bot BOT_WEBHOOK_SECRET=... \
 *   pnpm bot:setup
 *
 * WEBHOOK_URL berilmasa webhook o‘zgartirilmaydi. Kalitlar faqat muhit o‘zgaruvchisida — kodda emas.
 */

const token = process.env.BOT_TOKEN;
const webAppUrl = process.env.WEB_APP_URL;
const webhookUrl = process.env.WEBHOOK_URL;
const secret = process.env.BOT_WEBHOOK_SECRET;

if (!token || !webAppUrl) {
  console.error('BOT_TOKEN va WEB_APP_URL kerak');
  process.exit(1);
}

async function call(method: string, body: unknown): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = (await res.json()) as { ok: boolean; description?: string };
  console.log(`${j.ok ? '✓' : '✗'} ${method}${j.description ? ` — ${j.description}` : ''}`);
  if (!j.ok) process.exitCode = 1;
}

await call('setMyCommands', {
  commands: [
    { command: 'start', description: 'Daftarni ochish' },
    { command: 'eslatmalar', description: 'Eslatmalarni yoqish / o‘chirish' },
  ],
});
await call('setMyCommands', {
  language_code: 'ru',
  commands: [
    { command: 'start', description: 'Открыть дафтар' },
    { command: 'eslatmalar', description: 'Напоминания' },
  ],
});
await call('setChatMenuButton', {
  menu_button: { type: 'web_app', text: 'Daftar', web_app: { url: webAppUrl } },
});
await call('setMyShortDescription', {
  short_description: 'Ustalar uchun davomat va hisob daftari',
});

if (webhookUrl) {
  if (!secret || secret.length < 32) {
    console.error('BOT_WEBHOOK_SECRET kamida 32 belgi bo‘lsin');
    process.exit(1);
  }
  await call('setWebhook', {
    url: webhookUrl,
    secret_token: secret,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  });
}
