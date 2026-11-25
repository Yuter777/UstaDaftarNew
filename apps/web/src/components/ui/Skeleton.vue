<script setup lang="ts">
withDefaults(defineProps<{ h?: number; rows?: number }>(), { h: 120, rows: 3 });
</script>

<template>
  <div class="flex flex-col gap-3" aria-busy="true">
    <div v-for="i in rows" :key="i" class="skeleton" :style="{ height: `${h}px` }" />
  </div>
</template>
