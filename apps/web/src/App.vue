<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import BottomNav from '@/components/ui/BottomNav.vue';
import SideNav from '@/components/ui/SideNav.vue';
import ToastHost from '@/components/ui/ToastHost.vue';
import SyncBar from '@/components/SyncBar.vue';
import Guide from '@/components/Guide.vue';
import { guideOpen } from '@/lib/guide';
import { isNative } from '@/lib/native';

const route = useRoute();
const syncBar = ref(false);

/** Login va ulashilgan link sahifalaridan tashqari hammasida desktop sidebar */
const shell = computed(() => route.matched.length > 0 && !route.meta.public);

watchEffect(() => {
  document.documentElement.classList.toggle('has-shell', shell.value);
});
</script>

<template>
  <SideNav v-if="shell" />
  <div class="pl-[var(--side-w)]">
    <SyncBar v-if="isNative && shell" v-model:visible="syncBar" />
    <!-- Chiziq status bar joyini egallaydi — sahifa uni ikkinchi marta qo‘shmasin -->
    <div :style="syncBar && shell ? { '--tg-top': '0px' } : undefined">
      <RouterView />
    </div>
  </div>
  <BottomNav v-if="route.meta.nav" />
  <Guide v-if="guideOpen && shell" />
  <ToastHost />
</template>
