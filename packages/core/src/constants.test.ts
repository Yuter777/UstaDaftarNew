import { describe, expect, it } from 'vitest';
import { ARCHIVE_AFTER_DAYS, WORK_DAYS_PER_MONTH } from './index.ts';

describe('constants', () => {
  it('oydagi ish kuni 26', () => {
    expect(WORK_DAYS_PER_MONTH).toBe(26);
  });
  it('arxivga 2 kundan keyin', () => {
    expect(ARCHIVE_AFTER_DAYS).toBe(2);
  });
});
