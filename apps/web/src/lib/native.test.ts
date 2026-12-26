import { describe, expect, it } from 'vitest';
import { telegramDeepLink } from './native';

describe('telegramDeepLink', () => {
  it('bot havolasi start parametri bilan', () => {
    expect(telegramDeepLink('https://t.me/Usta_Daftar_Bot?start=login_ab-C')).toBe(
      'tg://resolve?domain=Usta_Daftar_Bot&start=login_ab-C',
    );
  });
  it('boshqa havolalar o‘zgartirilmaydi', () => {
    expect(telegramDeepLink('https://example.com/x')).toBeNull();
    expect(telegramDeepLink('https://t.me/share/url?url=x')).toBeNull();
  });
});
