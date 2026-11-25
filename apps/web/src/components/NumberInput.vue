<script setup lang="ts">
import { computed } from 'vue';
import { formatMoney, parseAmount } from '@usta/core';

/** Raqam maydoni: bo‘sh joy bilan formatlaydi (`2 150 000`), raqamli klaviatura. */
const props = withDefaults(
  defineProps<{ decimals?: boolean; placeholder?: string; inputClass?: string; label?: string }>(),
  { decimals: false, placeholder: '0', inputClass: 'field' },
);
const model = defineModel<number | null>({ required: true });

const display = computed(() => {
  if (model.value === null || model.value === 0) return '';
  if (props.decimals) {
    const [i = '0', f] = String(model.value).split('.');
    return formatMoney(Number(i)) + (f !== undefined ? '.' + f : '');
  }
  return formatMoney(model.value);
});

function onInput(e: Event) {
  const el = e.target as HTMLInputElement;
  let raw = el.value;
  if (!props.decimals) raw = raw.replace(/[.,]/g, '');
  const trailingDot = props.decimals && /[.,]$/.test(raw);
  const n = parseAmount(raw);
  model.value =
    raw.trim() === '' ? null : props.decimals ? Math.round(n * 100) / 100 : Math.round(n);
  // formatlangan matnni qayta yozamiz
  const shown = display.value + (trailingDot ? '.' : '');
  if (el.value !== shown) el.value = shown;
}
</script>

<template>
  <input
    :value="display"
    type="text"
    :inputmode="decimals ? 'decimal' : 'numeric'"
    autocomplete="off"
    :placeholder="placeholder"
    :aria-label="label"
    :class="inputClass"
    class="tabular-nums"
    @input="onInput"
  />
</template>
