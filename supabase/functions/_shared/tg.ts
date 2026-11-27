// Bot API’ga to‘g‘ridan-to‘g‘ri so‘rov (reminders uchun — grammY shart emas).

export interface InlineButton {
  text: string;
  web_app?: { url: string };
  url?: string;
  callback_data?: string;
}

export async function sendMessage(
  token: string,
  chatId: number,
  text: string,
  buttons?: InlineButton[][],
): Promise<{ ok: boolean; status: number }> {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
      ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!res) return { ok: false, status: 0 };
  await res.body?.cancel();
  return { ok: res.ok, status: res.status };
}

/** WEB_APP_URL + yo‘l (ortiqcha "/" siz) */
export function appUrl(base: string, path = '/'): string {
  return base.replace(/\/+$/, '') + path;
}
