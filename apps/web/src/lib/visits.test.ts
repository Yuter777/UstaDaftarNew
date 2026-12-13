import { describe, expect, it } from 'vitest';
import { deviceOf } from './visits';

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
