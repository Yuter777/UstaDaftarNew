<script setup lang="ts">
import type { Currency } from '@usta/core';
import { useI18n } from 'vue-i18n';

const model = defineModel<Currency>({ required: true });
const { t } = useI18n();
const opts: { v: Currency; key: string }[] = [
  { v: 'UZS', key: 'common.som' },
  { v: 'USD', key: 'common.usdSign' },
];
</script>

<template>
  <div class="flex shrink-0 gap-1 rounded-[12px] bg-bg p-1" role="radiogroup">
    <button
      v-for="o in opts"
      :key="o.v"
      type="button"
      role="radio"
      :aria-checked="model === o.v"
      class="h-[40px] min-w-[52px] rounded-[9px] px-3 text-[17px] font-bold"
      :class="model === o.v ? 'bg-accent text-white' : 'text-muted'"
      @click="model = o.v"
    >
      {{ t(o.key) }}
    </button>
  </div>
</template>
