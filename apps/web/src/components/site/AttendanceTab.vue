<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CalendarClock, ChevronLeft, ChevronRight, History, Plus, X } from 'lucide-vue-next';
import { addDays, addMonths, weekDates, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useTip } from '@/lib/guide';
import { useDataStore } from '@/stores/data';
import Segmented from '@/components/ui/Segmented.vue';
import BigButton from '@/components/ui/BigButton.vue';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import WeekGrid from './WeekGrid.vue';
import MonthGrid from './MonthGrid.vue';
import AddPeopleSheet from './AddPeopleSheet.vue';
import AttHistorySheet from './AttHistorySheet.vue';

const props = defineProps<{ site: Site }>();
const emit = defineEmits<{ editSite: [] }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const mode = ref<'week' | 'month'>('week');
/** Tugagan obyekt — oxirgi ish haftasidan ochiladi (bugungi hafta unda bo‘sh) */
const anchor = ref((props.site.status === 'finished' && props.site.endDate) || data.today);
// Qayta ochildi — yana bugungi hafta
watch(
  () => props.site.status,
  (status) => {
    if (status === 'active') anchor.value = data.today;
  },
);
const members = computed(() => data.membersOf(props.site.id));
/** Hafta doim dushanbadan yakshanbagacha */
const week = computed(() => weekDates(anchor.value));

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

const helperOpen = ref(false);
const historyOpen = ref(false);

// Obyekt boshlanishidan oldingi kun bosildi — nima uchun belgilanmasligini tushuntiramiz
const beforeOpen = ref(false);
function editStart() {
  beforeOpen.value = false;
  setTimeout(() => emit('editSite'), 220);
}

/** Birinchi davomatgacha: katakchani qanday bosish (bir marta, yopilsa qaytmaydi) */
const tip = useTip('attendance');
const showTip = computed(
  () =>
    tip.visible.value &&
    members.value.length > 0 &&
    !data.attendance.some((a) => a.objectId === props.site.id),
);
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
        <span class="min-w-0 flex-1 truncate text-center text-18 font-bold tracking-tight">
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
        fit
        class="min-w-[136px] shrink-0"
        :options="[
          { value: 'week', label: t('site.week') },
          { value: 'month', label: t('site.month') },
        ]"
      />
    </div>

    <div
      v-if="showTip"
      class="mb-3 flex items-start gap-3 rounded-[14px] bg-accent-soft py-3 pr-1 pl-4 text-16 text-accent-text"
      role="note"
    >
      <span class="text-20 leading-none" aria-hidden="true">👆</span>
      <p class="min-w-0 flex-1">{{ t('guide.tipAttendance') }}</p>
      <button
        type="button"
        class="-my-2 flex size-10 shrink-0 items-center justify-center rounded-full active:bg-accent-soft-2"
        :aria-label="t('common.close')"
        @click="tip.dismiss()"
      >
        <X :size="20" :stroke-width="2.25" />
      </button>
    </div>

    <p v-if="members.length === 0" class="py-6 text-center text-16 text-muted">
      {{ t('site.noMembers') }}
    </p>
    <template v-else>
      <WeekGrid
        v-if="mode === 'week'"
        :site="site"
        :anchor="anchor"
        :members="members"
        @before-start="beforeOpen = true"
      />
      <MonthGrid
        v-else
        :site="site"
        :anchor="anchor"
        :members="members"
        @before-start="beforeOpen = true"
      />
    </template>

    <div class="mt-3 flex items-center gap-3">
      <div class="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-1 text-14 font-medium text-muted">
        <span>✓ {{ t('site.legendFull') }}</span>
        <span>½ {{ t('site.legendHalf') }}</span>
        <span>✕ {{ t('site.legendAbsent') }}</span>
      </div>
      <button
        type="button"
        class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-3 text-14 font-semibold text-muted active:bg-chip"
        @click="historyOpen = true"
      >
        <History :size="16" :stroke-width="2.25" />{{ t('attHistory.button') }}
      </button>
    </div>

    <BigButton variant="dashed" size="md" class="mt-4" @click="helperOpen = true">
      <Plus :size="22" :stroke-width="2.5" />{{ t('site.addHelper') }}
    </BigButton>

    <AddPeopleSheet v-model:open="helperOpen" :site="site" />
    <AttHistorySheet v-model:open="historyOpen" :site="site" />

    <BottomSheet v-model:open="beforeOpen" :title="t('site.beforeStartTitle')">
      <div class="flex flex-col gap-4 pb-2">
        <p class="flex items-start gap-3 text-17">
          <CalendarClock :size="24" :stroke-width="2" class="mt-0.5 shrink-0 text-muted" />
          <span>{{ t('site.beforeStartText', { date: f.dmy(site.startDate) }) }}</span>
        </p>
        <BigButton @click="editStart">{{ t('site.changeStart') }}</BigButton>
      </div>
    </BottomSheet>
  </div>
</template>
