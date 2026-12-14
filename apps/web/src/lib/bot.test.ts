import { describe, expect, it } from 'vitest';
import { BOT_USERNAME, botLink } from './bot';

describe('botLink', () => {
  it('t.me linkini start manbasi bilan yasaydi', () => {
    expect(botLink('share')).toBe(`https://t.me/${BOT_USERNAME}?start=share`);
  });
});
