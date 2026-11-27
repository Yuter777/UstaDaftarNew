<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed } from 'vue';
import { ChevronRight } from 'lucide-vue-next';
import { daysBetween, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import Avatar from './ui/Avatar.vue';

const props = defineProps<{ site: Site }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const members = computed(() => data.membersOf(props.site.id));
const shown = computed(() => members.value.slice(0, 5));
const extra = computed(() => Math.max(0, members.value.length - 5));
const status = computed(() => data.todayStatus(props.site.id));
const finished = computed(() => props.site.status === 'finished');

const daysText = computed(() => {
  const end = finished.value ? (props.site.endDate ?? data.today) : data.today;
  return f.days(Math.max(1, daysBetween(props.site.startDate, end) + 1));
});

const debt = computed(() => {
  const s = data.settlement(props.site.id);
  return s?.clientDebt && s.clientDebt > 0 ? s.clientDebt : 0;
});
</script>

<template>
  <RouterLink
    :to="paths.site(site.id)"
    class="card flex flex-col p-4 transition-[transform,box-shadow] hover:shadow-[0_4px_16px_rgba(28,26,23,0.08)] active:scale-[0.99]"
  >
    <div class="flex items-start gap-3">
      <div class="min-w-0 flex-1">
        <h2 class="text-21 leading-tight font-bold wrap-anywhere">{{ site.name }}</h2>
        <p class="mt-1 text-16 text-muted">
          {{ t('objects.since', { date: f.dm(site.startDate), days: daysText }) }}
        </p>
      </div>
      <span
        v-if="finished"
        class="shrink-0 rounded-full bg-chip px-3 py-1.5 text-15 font-bold text-ink"
      >
        {{ t('objects.finishedOn', { date: f.dm(site.endDate ?? site.finishedAt ?? '') }) }}
      </span>
      <span
        v-else-if="status.marked"
        class="shrink-0 rounded-full bg-ok-soft px-3 py-1.5 text-15 font-bold text-ok-text"
      >
        {{ t('objects.todayCount', { a: status.present, b: status.total }) }}
      </span>
      <span
        v-else
        class="shrink-0 rounded-full bg-half-bg px-3 py-1.5 text-15 font-bold text-half-text"
      >
        {{ t('objects.notMarked') }}
      </span>
    </div>

    <p v-if="debt > 0" class="mt-1.5 text-15 font-semibold text-accent-text">
      {{ t('objects.clientDebt', { v: f.compact(debt) }) }}
    </p>

    <div class="mt-auto flex items-center gap-3 pt-4">
      <!-- tor ekranda avatarlar tugma ustiga chiqmasin: ortiqchasi kesiladi -->
      <div class="flex min-w-0 flex-1 -space-x-2 overflow-hidden p-0.5">
        <Avatar
          v-for="m in shown"
          :key="m.workerId"
          :name="data.workerById.get(m.workerId)?.name ?? '?'"
          :role="data.workerById.get(m.workerId)?.roleTag"
          :helper="m.isHelper"
          :size="38"
          ring
        />
        <span
          v-if="extra > 0"
          class="inline-flex size-[38px] items-center justify-center rounded-full bg-chip text-14 font-bold ring-2 ring-surface"
        >
          +{{ extra }}
        </span>
      </div>
      <span
        class="inline-flex h-[46px] shrink-0 items-center gap-1.5 rounded-[12px] bg-accent pr-3 pl-4 text-18 font-bold text-white"
      >
        {{ t('objects.attendance') }}
        <ChevronRight :size="22" :stroke-width="2.5" />
      </span>
    </div>
  </RouterLink>
</template>
