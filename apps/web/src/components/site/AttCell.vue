<script setup lang="ts">
import { Check, X } from 'lucide-vue-next';
import type { DayStatus } from '@usta/core';

defineProps<{
  status: DayStatus | null;
  today?: boolean;
  disabled?: boolean;
  /** obyekt boshlanishidan oldingi kun: xira, lekin bosilsa sababi tushuntiriladi */
  locked?: boolean;
  /** yordamchi: bo‘sh o‘tgan kun "–" */
  dash?: boolean;
  label: string;
}>();
defineEmits<{ tap: [] }>();
</script>

<template>
  <button
    type="button"
    class="flex h-[44px] w-full sm:h-[52px] min-w-0 items-center justify-center rounded-[10px] transition-transform select-none active:scale-[0.92] disabled:active:scale-100"
    :class="[
      status === 'full' && 'bg-ok text-white',
      status === 'half' && 'border-2 border-half-border bg-half-bg text-half-text',
      status === 'absent' && 'bg-absent-bg text-absent-text',
      status === null && !dash && !today && 'border border-line-strong',
      status === null && today && 'border-2 border-dashed border-accent bg-surface',
      status === null && dash && !today && 'text-line-strong',
      today && status !== null && 'ring-2 ring-highlight ring-offset-0',
      disabled && 'opacity-45',
      locked && 'border-dashed opacity-30',
    ]"
    :disabled="disabled"
    :aria-disabled="locked || undefined"
    :aria-label="label"
    @click="$emit('tap')"
  >
    <Check v-if="status === 'full'" :size="24" :stroke-width="3" />
    <span v-else-if="status === 'half'" class="text-19 font-extrabold">½</span>
    <X v-else-if="status === 'absent'" :size="22" :stroke-width="2.25" />
    <span v-else-if="dash && !disabled && !locked" class="text-20 font-bold">–</span>
  </button>
</template>
