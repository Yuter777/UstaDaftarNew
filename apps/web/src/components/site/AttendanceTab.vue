<script setup lang="ts">
import { computed, ref } from 'vue';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-vue-next';
import { addDays, addMonths, siteWeekDates, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import Segmented from '@/components/ui/Segmented.vue';
import BigButton from '@/components/ui/BigButton.vue';
import WeekGrid from './WeekGrid.vue';
import MonthGrid from './MonthGrid.vue';
import HelperSheet from './HelperSheet.vue';

const props = defineProps<{ site: Site }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const mode = ref<'week' | 'month'>('week');
const anchor = ref(data.today);
const members = computed(() => data.membersOf(props.site.id));
const week = computed(() => siteWeekDates(anchor.value, props.site.startDate));

const title = computed(() => {
  if (mode.value === 'month') return f.monthYear(anchor.value);
  const w = week.value;
  return f.weekRange(w[0] ?? anchor.value, w[6] ?? anchor.value);
});

function shift(dir: -1 | 1) {
  anchor.value =
    mode.value === 'week' ? addDays(anchor.value, dir * 7) : addMonths(anchor.value, dir);
}

const canNext = computed(() => {
  if (mode.value === 'week') return (week.value[6] ?? '') < data.today;
  return anchor.value.slice(0, 7) < data.today.slice(0, 7);
});
const canPrev = computed(() => {
  if (mode.value === 'week') return (week.value[0] ?? '') > props.site.startDate;
  return anchor.value.slice(0, 7) > props.site.startDate.slice(0, 7);
});

// --- bugun kech qolganlar ---
const showLate = computed(() => data.today >= props.site.startDate);
const lateMembers = computed(() =>
  members.value.filter((m) => {
    const a = data.getAttendance(props.site.id, m.workerId, data.today);
    if (m.isHelper) return Boolean(a && a.status !== 'absent');
    return !a || a.status !== 'absent';
  }),
);
function overtime(workerId: string) {
  return data.getAttendance(props.site.id, workerId, data.today)?.overtimeHours ?? 0;
}
function tapLate(workerId: string) {
  telegram.haptic('light');
  data.cycleOvertime(props.site.id, workerId, data.today);
}

const helperOpen = ref(false);
</script>

<template>
  <div>
    <!-- Tor ekranda (360px) Hafta|Oy keyingi qatorga o‘tadi -->
    <div class="mb-3 flex flex-wrap items-center justify-end gap-x-1 gap-y-2">
      <div class="flex min-w-[214px] flex-1 items-center">
        <button
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-chip disabled:opacity-30"
          :disabled="!canPrev"
          :aria-label="t('site.prev')"
          @click="shift(-1)"
        >
          <ChevronLeft :size="26" :stroke-width="2.5" />
        </button>
        <span class="min-w-0 flex-1 truncate text-center text-[18px] font-bold tracking-tight">
          {{ title }}
        </span>
        <button
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-chip disabled:opacity-30"
          :disabled="!canNext"
          :aria-label="t('site.next')"
          @click="shift(1)"
        >
          <ChevronRight :size="26" :stroke-width="2.5" />
        </button>
      </div>
      <Segmented
        v-model="mode"
        size="sm"
        class="w-[136px] shrink-0"
        :options="[
          { value: 'week', label: t('site.week') },
          { value: 'month', label: t('site.month') },
        ]"
      />
    </div>

    <p v-if="members.length === 0" class="py-6 text-center text-[16px] text-muted">
      {{ t('site.noMembers') }}
    </p>
    <template v-else>
      <WeekGrid v-if="mode === 'week'" :site="site" :anchor="anchor" :members="members" />
      <MonthGrid v-else :site="site" :anchor="anchor" :members="members" />
    </template>

    <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-medium text-muted">
      <span>✓ {{ t('site.legendFull') }}</span>
      <span>½ {{ t('site.legendHalf') }}</span>
      <span>✕ {{ t('site.legendAbsent') }}</span>
      <span>+2 {{ t('site.legendLate') }}</span>
    </div>

    <section v-if="showLate && lateMembers.length" class="card mt-4 p-4">
      <h3 class="mb-3 text-[18px] font-bold">{{ t('site.lateToday') }}</h3>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="m in lateMembers"
          :key="m.workerId"
          type="button"
          class="h-[48px] rounded-[14px] border px-4 text-[17px] font-semibold transition-colors active:scale-[0.97]"
          :class="
            overtime(m.workerId) > 0
              ? 'border-ink bg-ink text-white'
              : 'border-line-strong bg-bg text-ink'
          "
          @click="tapLate(m.workerId)"
        >
          {{ data.workerById.get(m.workerId)?.name }}
          <template v-if="overtime(m.workerId) > 0">
            · {{ t('common.nHours', { n: overtime(m.workerId) }) }}
          </template>
          <template v-else>&nbsp;+</template>
        </button>
      </div>
    </section>

    <BigButton variant="dashed" size="md" class="mt-4" @click="helperOpen = true">
      <Plus :size="22" :stroke-width="2.5" />{{ t('site.addHelper') }}
    </BigButton>

    <HelperSheet v-model:open="helperOpen" :site="site" />
  </div>
</template>
