<script setup lang="ts">
import { computed } from 'vue';
import type { Currency } from '@usta/core';
import { useFmt } from '@/composables/useFmt';

const props = withDefaults(
  defineProps<{ value: number; currency?: Currency; compact?: boolean; unit?: boolean }>(),
  { currency: 'UZS', compact: false, unit: false },
);
const f = useFmt();
const text = computed(() => {
  if (props.compact && props.currency === 'UZS') return f.compact(props.value);
  if (props.unit && props.currency === 'UZS') return f.moneyWithUnit(props.value);
  return f.money(props.value, props.currency);
});
</script>

<template>
  <span class="tabular-nums whitespace-nowrap">{{ text }}</span>
</template>
