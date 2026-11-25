<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{ icon?: Component; title: string; text?: string }>();
</script>

<template>
  <div class="flex flex-col items-center px-6 py-12 text-center">
    <div
      v-if="icon"
      class="mb-4 flex size-16 items-center justify-center rounded-full bg-chip text-muted"
    >
      <component :is="icon" :size="30" :stroke-width="2" />
    </div>
    <p class="text-[19px] font-bold">{{ title }}</p>
    <p v-if="text" class="mt-1 text-[16px] text-muted">{{ text }}</p>
    <div v-if="$slots.default" class="mt-5 w-full max-w-[280px]">
      <slot />
    </div>
  </div>
</template>
