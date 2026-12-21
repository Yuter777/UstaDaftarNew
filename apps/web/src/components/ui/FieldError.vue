<script setup lang="ts">
import { CircleAlert } from 'lucide-vue-next';

defineProps<{ text: string }>();
</script>

<template>
  <p role="alert" class="mt-1.5 flex items-start gap-1.5 text-15 font-semibold text-accent-text">
    <CircleAlert :size="18" :stroke-width="2.5" class="mt-px shrink-0" />
    <span>{{ text }}</span>
  </p>
</template>
