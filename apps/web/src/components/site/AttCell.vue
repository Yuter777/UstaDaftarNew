<script setup lang="ts">
import { Check, X } from 'lucide-vue-next';
import type { DayStatus } from '@usta/core';

defineProps<{
  status: DayStatus | null;
  overtime?: number;
  today?: boolean;
  disabled?: boolean;
  /** yordamchi: bo‘sh o‘tgan kun "–" */
  dash?: boolean;
  label: string;
}>();
defineEmits<{ tap: [] }>();
</script>

<template>
  <button
    type="button"
    class="relative flex h-[44px] w-full sm:h-[52px] min-w-0 items-center justify-center rounded-[10px] transition-transform select-none active:scale-[0.92] disabled:active:scale-100"
    :class="[
      status === 'full' && 'bg-ok text-white',
      status === 'half' && 'border-2 border-half-border bg-half-bg text-half-text',
      status === 'absent' && 'bg-absent-bg text-absent-text',
      status === null && !dash && !today && 'border border-line-strong',
      status === null && today && 'border-2 border-dashed border-accent bg-surface',
      status === null && dash && !today && 'text-line-strong',
      today && status !== null && 'ring-2 ring-highlight ring-offset-0',
      disabled && 'opacity-45',
    ]"
    :disabled="disabled"
    :aria-label="label"
    @click="$emit('tap')"
  >
    <Check v-if="status === 'full'" :size="24" :stroke-width="3" />
    <span v-else-if="status === 'half'" class="text-[19px] font-extrabold">½</span>
    <X v-else-if="status === 'absent'" :size="22" :stroke-width="2.25" />
    <span v-else-if="dash && !disabled" class="text-[20px] font-bold">–</span>
    <span
      v-if="overtime && overtime > 0"
      class="absolute -top-2 -right-1.5 rounded-full bg-ink px-1.5 py-0.5 text-[11px] leading-none font-bold text-white"
    >
      +{{ overtime }}
    </span>
  </button>
</template>
