<script setup lang="ts">
import { computed } from 'vue';
import { siteWeekDates, type DayStatus, type ObjectWorker, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import Tag from '@/components/ui/Tag.vue';
import AttCell from './AttCell.vue';

const props = defineProps<{ site: Site; anchor: string; members: ObjectWorker[] }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const dates = computed(() => siteWeekDates(props.anchor, props.site.startDate));

function disabled(date: string) {
  return date > data.today || date < props.site.startDate;
}

function cell(m: ObjectWorker, date: string) {
  return data.getAttendance(props.site.id, m.workerId, date);
}

function label(m: ObjectWorker, date: string) {
  const st: DayStatus | 'empty' = cell(m, date)?.status ?? 'empty';
  return `${data.workerById.get(m.workerId)?.name ?? ''}, ${f.dm(date)}: ${t(`site.status.${st}`)}`;
}

function tap(m: ObjectWorker, date: string) {
  if (disabled(date)) return;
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
      <span class="text-[13px] font-semibold">{{ f.weekdayShort(d) }}</span>
      <span class="text-[18px] font-bold" :class="d === data.today ? '' : 'text-ink/70'">
        {{ Number(d.slice(8)) }}
      </span>
    </div>

    <template v-for="m in members" :key="m.workerId">
      <div class="flex min-w-0 flex-col justify-center">
        <span class="truncate text-[17px] leading-tight font-bold">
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
        :overtime="cell(m, d)?.overtimeHours"
        :today="d === data.today"
        :disabled="disabled(d)"
        :dash="m.isHelper && d < data.today"
        :label="label(m, d)"
        @tap="tap(m, d)"
      />
    </template>
  </div>
</template>
