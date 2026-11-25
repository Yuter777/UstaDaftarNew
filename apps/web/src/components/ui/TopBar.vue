<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useTelegramBack } from '@/composables/useTelegramBack';

const props = defineProps<{ title: string; subtitle?: string; back?: string }>();
const { t } = useI18n();
const goBack = useTelegramBack(props.back);
</script>

<template>
  <header class="flex items-center gap-2 pt-4 pb-3">
    <button
      type="button"
      class="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full active:bg-chip"
      :aria-label="t('common.back')"
      @click="goBack"
    >
      <ChevronLeft :size="28" :stroke-width="2.5" />
    </button>
    <div class="min-w-0 flex-1">
      <h1 class="truncate text-[24px] leading-tight font-extrabold">{{ title }}</h1>
      <p v-if="subtitle" class="truncate text-[15px] text-muted">{{ subtitle }}</p>
    </div>
    <slot name="right" />
  </header>
</template>
