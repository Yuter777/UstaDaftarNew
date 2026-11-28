<script setup lang="ts">
// Kichik til tugmasi (O‘z · Ўз · Ру) — yangi foydalanuvchi birinchi ko‘radigan ekranlarda.
// Har bir yozuv o‘z alifbosida: lotinchi ham, krillchi ham o‘zinikini darrov taniydi.
import { useI18n } from 'vue-i18n';
import { LOCALES } from '@/i18n';
import { useSettingsStore } from '@/stores/settings';

const { t } = useI18n();
const settings = useSettingsStore();
</script>

<template>
  <div
    role="group"
    :aria-label="t('profile.lang')"
    class="inline-flex gap-1 rounded-full bg-chip p-1"
  >
    <button
      v-for="l in LOCALES"
      :key="l.code"
      type="button"
      :lang="l.code"
      :title="l.label"
      :aria-label="l.label"
      :aria-pressed="settings.locale === l.code"
      class="h-11 min-w-[52px] rounded-full px-3 text-16 font-bold transition-colors"
      :class="
        settings.locale === l.code
          ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
          : 'text-muted active:bg-surface/60'
      "
      @click="settings.choose(l.code)"
    >
      {{ l.short }}
    </button>
  </div>
</template>
