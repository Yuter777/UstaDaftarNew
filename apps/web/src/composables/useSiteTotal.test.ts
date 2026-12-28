import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Site } from '@usta/core';

vi.mock('@/lib/fx', () => ({
  MOCK_USD_RATE: 12_500,
  getUsdRate: vi.fn(async () => ({ rate: 12_600, date: '2026-12-28' })),
}));

import { useSiteTotal } from './useSiteTotal';

const site = (p: Partial<Site> = {}): Site => ({
  id: 's',
  teamId: 't',
  name: 'Chilonzor',
  startDate: '2026-12-01',
  status: 'active',
  totalMode: 'sum',
  ...p,
});

describe('useSiteTotal — faqat umumiy summa', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('eski «m² × narx» obyektida saqlangan jami ochiladi va umumiy summaga o‘tadi', async () => {
    const st = useSiteTotal();
    await st.init(
      site({
        totalMode: 'm2',
        areaM2: 200,
        pricePerM2: 120_000,
        total: { amount: 24_000_000, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' },
      }),
    );
    expect(st.sum.value).toBe(24_000_000);
    expect(st.patch()).toEqual({
      totalMode: 'sum',
      areaM2: undefined,
      pricePerM2: undefined,
      total: { amount: 24_000_000, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' },
    });
  });

  it('summa kiritilmasa — obyekt summasi yo‘q', async () => {
    const st = useSiteTotal();
    await st.init(site());
    expect(st.sum.value).toBeNull();
    expect(st.money()).toBeUndefined();
    st.sum.value = 4_500_000;
    expect(st.totalUzs.value).toBe(4_500_000);
    expect(st.money()?.amount).toBe(4_500_000);
  });
});
