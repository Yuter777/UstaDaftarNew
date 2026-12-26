import { paths } from '@/router/paths';
import { isNative, nativeShareLink, publicOrigin } from './native';
import { telegram } from './telegram';

export type ShareResult = 'telegram' | 'native' | 'copied' | 'failed';

/**
 * Ulashish: Telegram ichida t.me/share, tashqarida navigator.share,
 * bo‘lmasa buferga nusxa.
 */
export async function shareLink(url: string, text: string): Promise<ShareResult> {
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (telegram.openTelegramLink(tgUrl)) return 'telegram';

  if (isNative) {
    try {
      await nativeShareLink(url, text);
      return 'native';
    } catch {
      return 'failed';
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ url, text });
      return 'native';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'native';
    }
  }

  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function sharedUrl(token: string): string {
  return `${publicOrigin}${paths.share(token)}`;
}
