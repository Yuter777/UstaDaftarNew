import { computed, ref } from 'vue';
import type { Currency, Money, RateSource, Site } from '@usta/core';
import { useFxStore } from '@/stores/fx';

/** Obyekt summasi formasi holati (Pul → Kiritish va Ish tugadi ekranlari uchun) */
export function useSiteTotal() {
  const fx = useFxStore();
  const mode = ref<'m2' | 'sum'>('m2');
  const area = ref<number | null>(null);
  const price = ref<number | null>(null);
  const sum = ref<number | null>(null);
  const currency = ref<Currency>('UZS');
  const rate = ref<number>(fx.rate);
  const source = ref<RateSource>('cbu');

  async function init(site: Site) {
    const r = await fx.ensure();
    mode.value = site.totalMode;
    currency.value = site.total?.currency ?? 'UZS';
    rate.value = site.total?.currency === 'USD' ? site.total.rateToUzs : r;
    source.value = site.total?.currency === 'USD' ? site.total.rateSource : 'cbu';
    area.value = site.areaM2 ?? null;
    price.value = site.pricePerM2 ?? null;
    sum.value = site.totalMode === 'sum' && site.total ? site.total.amount : null;
  }

  const total = computed(() =>
    mode.value === 'm2'
      ? Math.round((area.value ?? 0) * (price.value ?? 0) * 100) / 100
      : (sum.value ?? 0),
  );
  const totalUzs = computed(() =>
    currency.value === 'USD' ? Math.round(total.value * rate.value) : Math.round(total.value),
  );

  function money(): Money | undefined {
    if (total.value <= 0) return undefined;
    return currency.value === 'USD'
      ? { amount: total.value, currency: 'USD', rateToUzs: rate.value, rateSource: source.value }
      : { amount: Math.round(total.value), currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' };
  }

  function patch(): Partial<Site> {
    return {
      totalMode: mode.value,
      areaM2: mode.value === 'm2' ? (area.value ?? undefined) : undefined,
      pricePerM2: mode.value === 'm2' ? (price.value ?? undefined) : undefined,
      total: money(),
    };
  }

  return { mode, area, price, sum, currency, rate, source, total, totalUzs, init, money, patch };
}
