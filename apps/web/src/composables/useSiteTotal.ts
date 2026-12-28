import { computed, ref } from 'vue';
import type { Currency, Money, RateSource, Site } from '@usta/core';
import { useFxStore } from '@/stores/fx';

/**
 * Obyekt summasi formasi holati (Pul → Kiritish va Ish tugadi ekranlari uchun).
 * Faqat umumiy summa kiritiladi; eski «m² × narx» obyektlarida ham saqlangan jami ochiladi
 * va keyingi saqlashda obyekt umumiy summaga o‘tadi.
 */
export function useSiteTotal() {
  const fx = useFxStore();
  const sum = ref<number | null>(null);
  const currency = ref<Currency>('UZS');
  const rate = ref<number>(fx.rate);
  const source = ref<RateSource>('cbu');

  async function init(site: Site) {
    const r = await fx.ensure();
    currency.value = site.total?.currency ?? 'UZS';
    rate.value = site.total?.currency === 'USD' ? site.total.rateToUzs : r;
    source.value = site.total?.currency === 'USD' ? site.total.rateSource : 'cbu';
    sum.value = site.total ? site.total.amount : null;
  }

  const total = computed(() => sum.value ?? 0);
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
    return { totalMode: 'sum', areaM2: undefined, pricePerM2: undefined, total: money() };
  }

  return { sum, currency, rate, source, total, totalUzs, init, money, patch };
}
