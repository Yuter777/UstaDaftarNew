import { describe, expect, it } from 'vitest';
import { deviceOf, isBot } from './visits';

describe('isBot', () => {
  it('headless brauzer, qidiruv botlari va avtomatlashtirishni ajratadi', () => {
    expect(
      isBot(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0 Safari/537.36',
      ),
    ).toBe(true);
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(
      true,
    );
    expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', true)).toBe(true);
  });

  it('oddiy telefon va kompyuterni bot demaydi (Cubot ham)', () => {
    expect(
      isBot('Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 Chrome/131 Mobile'),
    ).toBe(false);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148')).toBe(
      false,
    );
    expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131')).toBe(
      false,
    );
  });
});

describe('deviceOf', () => {
  it('telefon, planshet va kompyuterni ajratadi', () => {
    expect(
      deviceOf(
        'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36',
      ),
    ).toBe('mobile');
    expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148')).toBe(
      'mobile',
    );
    expect(
      deviceOf('Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Safari/537.36'),
    ).toBe('tablet');
    expect(deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('tablet');
    expect(
      deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131'),
    ).toBe('desktop');
  });
});
