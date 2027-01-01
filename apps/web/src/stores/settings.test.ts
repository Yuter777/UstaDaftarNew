import { describe, expect, it } from 'vitest';
import { defaultFinishedView } from './settings';

describe('defaultFinishedView', () => {
  it('8 tagacha — blok, ko‘p bo‘lsa — ro‘yxat', () => {
    expect(defaultFinishedView(1)).toBe('block');
    expect(defaultFinishedView(8)).toBe('block');
    expect(defaultFinishedView(9)).toBe('list');
  });
});
