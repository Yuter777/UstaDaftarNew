<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import BottomNav from '@/components/ui/BottomNav.vue';
import SideNav from '@/components/ui/SideNav.vue';
import ToastHost from '@/components/ui/ToastHost.vue';

const route = useRoute();

/** Login va ulashilgan link sahifalaridan tashqari hammasida desktop sidebar */
const shell = computed(() => route.matched.length > 0 && !route.meta.public);

watchEffect(() => {
  document.documentElement.classList.toggle('has-shell', shell.value);
});
</script>

<template>
  <SideNav v-if="shell" />
  <div class="pl-[var(--side-w)]">
    <RouterView />
  </div>
  <BottomNav v-if="route.meta.nav" />
  <ToastHost />
</template>
