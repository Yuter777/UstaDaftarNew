<script setup lang="ts">
import { computed } from 'vue';
import { X as XIcon } from 'lucide-vue-next';
import type { Currency, RateSource } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import Segmented from '@/components/ui/Segmented.vue';
import NumberInput from '@/components/NumberInput.vue';
import CurrencySwitch from '@/components/CurrencySwitch.vue';
import FxRow from '@/components/FxRow.vue';

/** Obyekt summasi: m² × narx yoki umumiy summa, so‘m yoki $ */
const mode = defineModel<'m2' | 'sum'>('mode', { required: true });
const area = defineModel<number | null>('area', { required: true });
const price = defineModel<number | null>('price', { required: true });
const sum = defineModel<number | null>('sum', { required: true });
const currency = defineModel<Currency>('currency', { required: true });
const rate = defineModel<number>('rate', { required: true });
const source = defineModel<RateSource>('source', { required: true });

const { t } = useI18n();
const f = useFmt();

/** Kiritilgan valyutadagi jami */
const total = computed(() =>
  mode.value === 'm2'
    ? Math.round((area.value ?? 0) * (price.value ?? 0) * 100) / 100
    : (sum.value ?? 0),
);
const totalUzs = computed(() =>
  currency.value === 'USD' ? Math.round(total.value * rate.value) : total.value,
);
</script>

<template>
  <div class="flex flex-col gap-3">
    <Segmented
      v-model="mode"
      :options="[
        { value: 'm2', label: t('finish.m2mode') },
        { value: 'sum', label: t('finish.sumMode') },
      ]"
    />
    <div class="flex justify-end">
      <CurrencySwitch v-model="currency" />
    </div>

    <div v-if="mode === 'm2'" class="grid grid-cols-[1fr_auto_1.4fr] items-end gap-2">
      <div>
        <span class="label">{{ t('finish.area') }}</span>
        <NumberInput
          v-model="area"
          decimals
          :label="t('finish.area')"
          input-class="field !bg-bg text-[22px] !font-bold"
        />
      </div>
      <XIcon :size="22" :stroke-width="3" class="mb-4" />
      <div>
        <span class="label">{{ t('finish.price') }}</span>
        <NumberInput
          v-model="price"
          :decimals="currency === 'USD'"
          :label="t('finish.price')"
          input-class="field !bg-bg text-[22px] !font-bold"
        />
      </div>
    </div>
    <div v-else>
      <NumberInput
        v-model="sum"
        :decimals="currency === 'USD'"
        :label="t('finish.total')"
        input-class="field !bg-bg text-[22px] !font-bold"
      />
    </div>

    <FxRow
      v-if="currency === 'USD'"
      v-model:rate="rate"
      v-model:source="source"
      :usd-amount="total"
    />

    <div class="flex items-center justify-between border-t border-line pt-3">
      <span class="text-[18px] font-bold">{{ t('finish.sum') }}</span>
      <span class="text-[30px] font-extrabold tabular-nums">
        <template v-if="currency === 'USD'">{{ f.money(total, 'USD') }}</template>
        <template v-else>{{ f.money(totalUzs) }}</template>
      </span>
    </div>
  </div>
</template>
