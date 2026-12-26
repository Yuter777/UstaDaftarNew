<script setup lang="ts">
import { computed, ref } from 'vue';
import { weekDates, type DayStatus, type ObjectWorker, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import Tag from '@/components/ui/Tag.vue';
import AttCell from './AttCell.vue';
import DayPickSheet from './DayPickSheet.vue';

const props = defineProps<{ site: Site; anchor: string; members: ObjectWorker[] }>();
const emit = defineEmits<{ beforeStart: [] }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

/** Hafta doim dushanbadan; obyekt boshlanishidan oldingi kunlar belgilanmaydi */
const dates = computed(() => weekDates(props.anchor));

const future = (date: string) => date > data.today;
const beforeStart = (date: string) => date < props.site.startDate;

function cell(m: ObjectWorker, date: string) {
  return data.getAttendance(props.site.id, m.workerId, date);
}

function label(m: ObjectWorker, date: string) {
  const st: DayStatus | 'empty' = cell(m, date)?.status ?? 'empty';
  return `${data.workerById.get(m.workerId)?.name ?? ''}, ${f.dm(date)}: ${t(`site.status.${st}`)}`;
}

// O‘tgan kun — bitta bosish bilan o‘zgarib ketmasin: tanlov oynasi
const pickOpen = ref(false);
const pickWorker = ref<string | null>(null);
const pickDate = ref('');

function tap(m: ObjectWorker, date: string) {
  if (future(date)) return;
  if (beforeStart(date)) {
    telegram.notify('warning');
    emit('beforeStart');
    return;
  }
  if (date < data.today) {
    pickWorker.value = m.workerId;
    pickDate.value = date;
    pickOpen.value = true;
    return;
  }
  telegram.haptic('light');
  data.cycleAttendance(props.site.id, m.workerId, date);
}
</script>

<template>
  <div
    class="grid grid-cols-[88px_repeat(7,minmax(0,1fr))] gap-x-1 gap-y-2.5 sm:grid-cols-[140px_repeat(7,minmax(0,1fr))] sm:gap-x-2 lg:grid-cols-[180px_repeat(7,minmax(0,1fr))]"
  >
    <div />
    <div
      v-for="d in dates"
      :key="d"
      class="flex h-[50px] flex-col items-center justify-center rounded-[10px] leading-tight"
      :class="d === data.today ? 'bg-accent text-white' : 'text-muted'"
    >
      <span class="text-13 font-semibold">{{ f.weekdayShort(d) }}</span>
      <span class="text-18 font-bold" :class="d === data.today ? '' : 'text-ink/70'">
        {{ Number(d.slice(8)) }}
      </span>
    </div>

    <template v-for="m in members" :key="m.workerId">
      <div class="flex min-w-0 flex-col justify-center">
        <span class="truncate text-17 leading-tight font-bold">
          {{ data.workerById.get(m.workerId)?.name }}
        </span>
        <Tag
          :role="data.workerById.get(m.workerId)?.roleTag ?? 'shogird'"
          class="mt-1 self-start"
        />
      </div>
      <AttCell
        v-for="d in dates"
        :key="d"
        :status="cell(m, d)?.status ?? null"
        :today="d === data.today"
        :disabled="future(d)"
        :locked="beforeStart(d)"
        :dash="m.isHelper && d < data.today"
        :label="label(m, d)"
        @tap="tap(m, d)"
      />
    </template>
  </div>

  <DayPickSheet v-model:open="pickOpen" :site="site" :worker-id="pickWorker" :date="pickDate" />
</template>
