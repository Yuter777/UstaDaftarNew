<script setup lang="ts">
import { WORK_DAYS_PER_MONTH } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/stores/app';

const { t } = useI18n();
const app = useAppStore();
</script>

<template>
  <main class="mx-auto min-h-dvh max-w-[480px] px-5 pt-10">
    <h1 class="text-4xl font-extrabold tracking-tight">{{ t('nav.objects') }}</h1>
    <p class="mt-2 text-[#57534E]">
      {{ t('app.name') }} · core: {{ WORK_DAYS_PER_MONTH }} · {{ app.dataSource }}
    </p>
  </main>
</template>
