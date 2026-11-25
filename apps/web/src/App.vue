<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router';
import BottomNav from '@/components/ui/BottomNav.vue';
import ToastHost from '@/components/ui/ToastHost.vue';

const route = useRoute();
</script>

<template>
  <RouterView />
  <BottomNav v-if="route.meta.nav" />
  <ToastHost />
</template>
