<script setup lang="ts" generic="T extends string">
import type { Component } from 'vue';

defineProps<{
  options: { value: T; label: string; icon?: Component }[];
  size?: 'lg' | 'sm';
  /** qora tanlangan (Pul yozish sheet) */
  dark?: boolean;
  /** Teng ustunlar, eng uzun yozuvga qarab kengayadi (tilga qarab kesilmasin) */
  fit?: boolean;
}>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div
    role="tablist"
    class="gap-1 rounded-[16px] bg-chip p-1.5"
    :class="[
      size === 'sm' ? 'rounded-[12px] p-1' : '',
      fit ? 'grid auto-cols-fr grid-flow-col' : 'flex',
    ]"
  >
    <button
      v-for="o in options"
      :key="o.value"
      role="tab"
      type="button"
      :aria-selected="model === o.value"
      class="min-w-0 truncate rounded-[12px] px-2 font-semibold transition-colors"
      :class="[
        fit ? '' : 'flex-1',
        size === 'sm' ? 'h-[38px] rounded-[9px] text-15' : 'h-[48px] text-17',
        model === o.value
          ? dark
            ? 'bg-ink text-on-ink'
            : 'bg-raised text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
          : 'text-muted',
      ]"
      @click="model = o.value"
    >
      <span v-if="o.icon" class="flex items-center justify-center gap-1.5">
        <component :is="o.icon" :size="17" :stroke-width="2.25" class="shrink-0" />
        <span class="truncate">{{ o.label }}</span>
      </span>
      <template v-else>{{ o.label }}</template>
    </button>
  </div>
</template>
