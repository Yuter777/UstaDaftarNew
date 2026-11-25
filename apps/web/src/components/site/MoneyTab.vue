<script setup lang="ts">
import type { Site } from '@usta/core';

defineProps<{ site: Site }>();

function openPay() {}
defineExpose({ openPay });
</script>

<template>
  <div />
</template>
