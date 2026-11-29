<script setup lang="ts">
import type { RoleTag } from '@usta/core';

withDefaults(
  defineProps<{ name: string; role?: RoleTag; helper?: boolean; size?: number; ring?: boolean }>(),
  { role: 'shogird', helper: false, size: 40, ring: false },
);
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-full font-bold select-none"
    :class="[
      helper
        ? 'bg-accent-soft-2 text-accent-text'
        : role === 'usta'
          ? 'bg-ink text-on-ink'
          : 'bg-chip text-ink',
      ring ? 'ring-2 ring-surface' : '',
    ]"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px` }"
    aria-hidden="true"
  >
    {{ name.trim().charAt(0).toUpperCase() }}
  </span>
</template>
