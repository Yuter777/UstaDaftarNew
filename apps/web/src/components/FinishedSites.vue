<script setup lang="ts">
/**
 * «Tugagan» obyektlar: uch xil ko‘rinish — blok (katta karta), ro‘yxat, kichik (kataklar).
 * Tanlov shu qurilmada eslab qolinadi; tanlanmagan bo‘lsa — ko‘p obyektda ro‘yxat (settings store).
 */
import { paths } from '@/router/paths';
import { computed } from 'vue';
import { ChevronRight, LayoutGrid, List, StretchHorizontal } from 'lucide-vue-next';
import { siteTotalUzs, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import { defaultFinishedView, useSettingsStore, type FinishedView } from '@/stores/settings';
import SiteCard from '@/components/SiteCard.vue';
import Segmented from '@/components/ui/Segmented.vue';

const props = defineProps<{ sites: Site[] }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const settings = useSettingsStore();

const view = computed<FinishedView>({
  get: () => settings.finishedView ?? defaultFinishedView(props.sites.length),
  set: (v) => settings.setFinishedView(v),
});
const views = computed(() => [
  { value: 'block' as const, label: t('objects.viewBlock'), icon: StretchHorizontal },
  { value: 'list' as const, label: t('objects.viewList'), icon: List },
  { value: 'small' as const, label: t('objects.viewSmall'), icon: LayoutGrid },
]);

const rows = computed(() =>
  props.sites.map((site) => ({
    site,
    end: site.endDate ?? site.finishedAt?.slice(0, 10) ?? '',
    total: siteTotalUzs(site),
    debt: Math.max(0, data.settlement(site.id)?.clientDebt ?? 0),
  })),
);
</script>

<template>
  <div>
    <Segmented
      v-model="view"
      :options="views"
      size="sm"
      :aria-label="t('objects.view')"
      class="mb-3 sm:max-w-[420px]"
    />

    <div
      v-if="view === 'block'"
      class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3"
    >
      <SiteCard v-for="s in sites" :key="s.id" :site="s" />
    </div>

    <div v-else-if="view === 'list'" class="card divide-y divide-line overflow-hidden">
      <RouterLink
        v-for="r in rows"
        :key="r.site.id"
        :to="paths.site(r.site.id)"
        class="flex min-h-[64px] items-center gap-3 py-2 pr-2 pl-4 active:bg-chip"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate text-18 leading-tight font-bold">{{ r.site.name }}</p>
          <p class="mt-0.5 truncate text-15 text-muted">
            {{ f.dm(r.site.startDate) }} → {{ r.end ? f.dmy(r.end) : '' }}
          </p>
        </div>
        <div class="shrink-0 text-right">
          <p v-if="r.total" class="text-16 font-bold tabular-nums">{{ f.compact(r.total) }}</p>
          <p v-if="r.debt > 0" class="text-13 font-semibold text-accent-text">
            {{ t('money.debt', { v: f.compact(r.debt) }) }}
          </p>
        </div>
        <ChevronRight :size="20" class="shrink-0 text-muted" />
      </RouterLink>
    </div>

    <div v-else class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      <RouterLink
        v-for="r in rows"
        :key="r.site.id"
        :to="paths.site(r.site.id)"
        class="card flex min-h-[64px] flex-col justify-center px-3 py-2.5 active:scale-[0.99]"
      >
        <p class="truncate text-16 leading-tight font-bold">{{ r.site.name }}</p>
        <p v-if="r.debt > 0" class="mt-0.5 truncate text-14 font-semibold text-accent-text">
          {{ t('money.debt', { v: f.compact(r.debt) }) }}
        </p>
        <p v-else class="mt-0.5 truncate text-14 text-muted">{{ r.end ? f.dmy(r.end) : '' }}</p>
      </RouterLink>
    </div>
  </div>
</template>
