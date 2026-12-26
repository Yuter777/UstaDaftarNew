<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, History, X } from 'lucide-vue-next';
import { monthGrid, type DayStatus, type ObjectWorker, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import Tag from '@/components/ui/Tag.vue';

const props = defineProps<{ site: Site; anchor: string; members: ObjectWorker[] }>();
const emit = defineEmits<{ beforeStart: [] }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const cells = computed(() => monthGrid(props.anchor));

const future = (date: string) => date > data.today;
const beforeStart = (date: string) => date < props.site.startDate;
/** Belgilab bo‘lmaydigan kun (kelajak yoki obyekt boshlanishidan oldin) */
const disabled = (date: string) => future(date) || beforeStart(date);

function stats(date: string) {
  let present = 0;
  let marked = 0;
  for (const m of props.members) {
    const a = data.getAttendance(props.site.id, m.workerId, date);
    if (!a) continue;
    marked++;
    if (a.status !== 'absent') present++;
  }
  return { present, marked };
}

const dayOpen = ref(false);
const day = ref('');
function openDay(date: string) {
  if (future(date)) return;
  if (beforeStart(date)) {
    telegram.notify('warning');
    emit('beforeStart');
    return;
  }
  day.value = date;
  dayOpen.value = true;
}

function status(m: ObjectWorker): DayStatus | null {
  return data.getAttendance(props.site.id, m.workerId, day.value)?.status ?? null;
}

function set(m: ObjectWorker, st: DayStatus) {
  telegram.haptic('light');
  data.setAttendance(props.site.id, m.workerId, day.value, status(m) === st ? null : st);
}

const btns: { st: DayStatus; cls: string }[] = [
  { st: 'full', cls: 'bg-ok text-white border-ok' },
  { st: 'half', cls: 'bg-half-bg text-half-text border-half-border' },
  { st: 'absent', cls: 'bg-absent-bg text-absent-text border-absent-bg' },
];
</script>

<template>
  <div>
    <div class="mb-1 grid grid-cols-7 gap-1">
      <span v-for="i in 7" :key="i" class="py-1 text-center text-13 font-semibold text-muted">
        {{ f.weekdayShortByIndex(i - 1) }}
      </span>
    </div>
    <div class="grid grid-cols-7 gap-1">
      <template v-for="(d, i) in cells" :key="d ?? `x${i}`">
        <div v-if="!d" />
        <button
          v-else
          type="button"
          class="flex h-[54px] flex-col sm:h-[68px] items-center justify-center rounded-[10px] leading-none"
          :class="[
            disabled(d) ? 'text-muted/50' : 'bg-surface',
            d === data.today ? 'ring-2 ring-accent' : '',
            !disabled(d) && stats(d).present > 0 ? 'border border-ok/30' : '',
          ]"
          :disabled="future(d)"
          :aria-disabled="beforeStart(d) || undefined"
          :aria-label="`${f.dm(d)}: ${t('site.presentCount', { n: stats(d).present })}`"
          @click="openDay(d)"
        >
          <span class="text-16 font-bold">{{ Number(d.slice(8)) }}</span>
          <span
            v-if="!disabled(d) && stats(d).marked > 0"
            class="mt-1 rounded-full px-1.5 py-0.5 text-11 font-bold"
            :class="stats(d).present > 0 ? 'bg-ok text-white' : 'bg-absent-bg text-absent-text'"
          >
            {{ stats(d).present }}
          </span>
          <span v-else-if="!disabled(d)" class="mt-1 size-1.5 rounded-full bg-line-strong" />
        </button>
      </template>
    </div>

    <BottomSheet v-model:open="dayOpen" :title="day ? f.longDate(day) : ''">
      <div class="flex flex-col gap-2 pb-3">
        <p
          v-if="day < data.today"
          class="flex items-start gap-2 rounded-[12px] bg-half-bg px-3 py-2.5 text-15 font-medium text-half-text"
        >
          <History :size="18" :stroke-width="2.25" class="mt-0.5 shrink-0" />
          <span>{{ t('dayPick.pastHint') }}</span>
        </p>
        <div
          v-for="m in members"
          :key="m.workerId"
          class="flex items-center gap-3 rounded-[14px] bg-bg py-2 pr-2 pl-3"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate text-18 font-bold">
              {{ data.workerById.get(m.workerId)?.name }}
            </p>
            <Tag :role="data.workerById.get(m.workerId)?.roleTag ?? 'shogird'" />
          </div>
          <button
            v-for="b in btns"
            :key="b.st"
            type="button"
            class="flex size-[52px] items-center justify-center rounded-[12px] border-2"
            :class="status(m) === b.st ? b.cls : 'border-line-strong bg-surface text-muted'"
            :aria-pressed="status(m) === b.st"
            :aria-label="t(`site.status.${b.st}`)"
            @click="set(m, b.st)"
          >
            <Check v-if="b.st === 'full'" :size="26" :stroke-width="3" />
            <span v-else-if="b.st === 'half'" class="text-22 font-extrabold">½</span>
            <X v-else :size="24" :stroke-width="2.25" />
          </button>
        </div>
      </div>
    </BottomSheet>
  </div>
</template>
