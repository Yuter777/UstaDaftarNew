<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowRight, Check, X } from 'lucide-vue-next';
import type { DayStatus, Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

/** Obyekt davomatidagi o‘tgan kun o‘zgarishlari: kim, qaysi kun, nimadan nimaga, qachon */
const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

const loading = ref(false);
const failed = ref(false);

watch(open, async (v) => {
  if (!v) return;
  loading.value = true;
  failed.value = !(await data.loadChanges(props.site.id));
  loading.value = false;
});

const list = computed(() => data.changesOf(props.site.id));

/** O‘zgartirilgan vaqt: `26.12 19:44` */
function when(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const cls: Record<DayStatus, string> = {
  full: 'bg-ok text-white',
  half: 'border border-half-border bg-half-bg text-half-text',
  absent: 'bg-absent-bg text-absent-text',
};
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('attHistory.title')">
    <div class="pb-2">
      <Skeleton v-if="loading && !list.length" :h="52" :rows="4" />
      <template v-else-if="list.length">
        <p v-if="failed" class="mb-2 text-14 text-muted">{{ t('attHistory.offline') }}</p>
        <ul
          class="flex flex-col divide-y divide-line overflow-hidden rounded-[14px] border border-line"
        >
          <li v-for="c in list" :key="c.id" class="flex items-center gap-3 bg-bg px-3 py-2">
            <div class="min-w-0 flex-1 leading-tight">
              <p class="truncate text-16 font-bold">
                {{ data.workerById.get(c.workerId)?.name ?? '—' }}
              </p>
              <p class="text-14 font-semibold">
                {{ t('attHistory.day', { date: f.dm(c.date), wd: f.weekdayShort(c.date) }) }}
              </p>
              <p class="text-13 text-muted tabular-nums">
                {{ t('attHistory.at', { when: when(c.changedAt) }) }}
              </p>
            </div>
            <div
              class="flex shrink-0 items-center gap-1.5"
              :aria-label="`${t(`site.status.${c.from ?? 'empty'}`)} → ${t(`site.status.${c.to ?? 'empty'}`)}`"
            >
              <template v-for="(st, i) in [c.from, c.to]" :key="i">
                <ArrowRight v-if="i === 1" :size="16" :stroke-width="2.5" class="text-muted" />
                <span
                  class="flex size-[30px] items-center justify-center rounded-[8px]"
                  :class="st ? cls[st] : 'border border-dashed border-line-strong text-muted'"
                >
                  <Check v-if="st === 'full'" :size="18" :stroke-width="3" />
                  <span v-else-if="st === 'half'" class="text-15 font-extrabold">½</span>
                  <X v-else-if="st === 'absent'" :size="16" :stroke-width="2.5" />
                  <span v-else class="text-14 font-bold">–</span>
                </span>
              </template>
            </div>
          </li>
        </ul>
      </template>
      <p v-else class="rounded-[14px] bg-bg px-4 py-6 text-center text-16 text-muted">
        {{ failed ? t('attHistory.offline') : t('attHistory.empty') }}
      </p>
    </div>
  </BottomSheet>
</template>
