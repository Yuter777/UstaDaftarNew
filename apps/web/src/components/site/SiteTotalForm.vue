<script setup lang="ts">
import { computed } from 'vue';
import type { Currency, RateSource } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import NumberInput from '@/components/NumberInput.vue';
import CurrencySwitch from '@/components/CurrencySwitch.vue';
import FxRow from '@/components/FxRow.vue';

/** Obyekt summasi: umumiy summa, so‘m yoki $ */
const sum = defineModel<number | null>('sum', { required: true });
const currency = defineModel<Currency>('currency', { required: true });
const rate = defineModel<number>('rate', { required: true });
const source = defineModel<RateSource>('source', { required: true });

const { t } = useI18n();
const f = useFmt();

/** Kiritilgan valyutadagi jami */
const total = computed(() => sum.value ?? 0);
const totalUzs = computed(() =>
  currency.value === 'USD' ? Math.round(total.value * rate.value) : total.value,
);
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex justify-end">
      <CurrencySwitch v-model="currency" />
    </div>

    <NumberInput
      v-model="sum"
      :decimals="currency === 'USD'"
      :label="t('finish.total')"
      input-class="field !bg-bg text-22 !font-bold"
    />

    <FxRow
      v-if="currency === 'USD'"
      v-model:rate="rate"
      v-model:source="source"
      :usd-amount="total"
    />

    <div class="flex items-center justify-between border-t border-line pt-3">
      <span class="text-18 font-bold">{{ t('finish.sum') }}</span>
      <span class="text-30 font-extrabold tabular-nums">
        <template v-if="currency === 'USD'">{{ f.money(total, 'USD') }}</template>
        <template v-else>{{ f.money(totalUzs) }}</template>
      </span>
    </div>
  </div>
</template>
