<script setup lang="ts">
import { computed } from 'vue';
import { Check, History, X } from 'lucide-vue-next';
import type { DayStatus, Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import Tag from '@/components/ui/Tag.vue';

/**
 * O‘tgan kunni o‘zgartirish: bitta bosish bilan tasodifan o‘zgarib ketmasin —
 * aniq tanlanadi (✓ / ½ / ✕) va tarixga yoziladi. Bugungi kun jadvalda bosib belgilanadi.
 */
const props = defineProps<{ site: Site; workerId: string | null; date: string }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();

const worker = computed(() => (props.workerId ? data.workerById.get(props.workerId) : undefined));
const current = computed<DayStatus | null>(() =>
  props.workerId
    ? (data.getAttendance(props.site.id, props.workerId, props.date)?.status ?? null)
    : null,
);

const options: { st: DayStatus; cls: string }[] = [
  { st: 'full', cls: 'border-ok bg-ok text-white' },
  { st: 'half', cls: 'border-half-border bg-half-bg text-half-text' },
  { st: 'absent', cls: 'border-absent-bg bg-absent-bg text-absent-text' },
];

async function pick(st: DayStatus | null) {
  if (!props.workerId) return;
  if (st === current.value) {
    open.value = false;
    return;
  }
  telegram.haptic('light');
  if (await data.setAttendance(props.site.id, props.workerId, props.date, st)) {
    ui.toast(t('dayPick.changed'), 'ok');
    open.value = false;
  }
}
</script>

<template>
  <BottomSheet v-model:open="open">
    <template #header>
      <div v-if="worker" class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <h2 class="truncate text-22 leading-tight font-extrabold">{{ worker.name }}</h2>
          <Tag :role="worker.roleTag" />
        </div>
        <p class="text-16 font-semibold text-muted">{{ f.longDate(date) }}</p>
      </div>
    </template>

    <div class="flex flex-col gap-3 pb-2">
      <p
        v-if="date < data.today"
        class="flex items-start gap-2 rounded-[12px] bg-half-bg px-3 py-2.5 text-15 font-medium text-half-text"
      >
        <History :size="18" :stroke-width="2.25" class="mt-0.5 shrink-0" />
        <span>{{ t('dayPick.pastHint') }}</span>
      </p>

      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="o in options"
          :key="o.st"
          type="button"
          class="flex h-[88px] flex-col items-center justify-center gap-1.5 rounded-[16px] border-2 active:scale-[0.97]"
          :class="current === o.st ? o.cls : 'border-line-strong bg-bg text-ink'"
          :aria-pressed="current === o.st"
          @click="pick(o.st)"
        >
          <Check v-if="o.st === 'full'" :size="28" :stroke-width="3" />
          <span v-else-if="o.st === 'half'" class="text-26 leading-none font-extrabold">½</span>
          <X v-else :size="26" :stroke-width="2.5" />
          <span class="text-15 font-bold">{{ t(`site.status.${o.st}`) }}</span>
        </button>
      </div>

      <p class="text-center text-14 text-muted">
        {{ t('dayPick.now') }}:
        <b class="text-ink">{{ t(`site.status.${current ?? 'empty'}`) }}</b>
      </p>

      <button
        v-if="current"
        type="button"
        class="h-[48px] rounded-[12px] border border-line-strong text-16 font-semibold text-muted"
        @click="pick(null)"
      >
        {{ t('dayPick.clear') }}
      </button>
    </div>
  </BottomSheet>
</template>
