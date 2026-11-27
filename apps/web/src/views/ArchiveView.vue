<script setup lang="ts">
import { paths } from '@/router/paths';
import { onMounted } from 'vue';
import { Archive, ChevronRight } from 'lucide-vue-next';
import { siteTotalUzs } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import TopBar from '@/components/ui/TopBar.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const { t } = useI18n();
const f = useFmt();
const data = useDataStore();

onMounted(() => data.load());
</script>

<template>
  <main class="page page-narrow pb-8">
    <TopBar :title="t('archive.title')" :back="paths.profile" />
    <Skeleton v-if="data.status !== 'ready'" :h="80" />
    <div v-else-if="data.archivedSites.length" class="flex flex-col gap-2">
      <RouterLink
        v-for="s in data.archivedSites"
        :key="s.id"
        :to="paths.site(s.id, 'money')"
        class="card flex items-center gap-3 p-4 active:scale-[0.99]"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate text-19 font-bold">{{ s.name }}</p>
          <p class="text-15 text-muted">
            {{ f.dm(s.startDate) }} → {{ s.endDate ? f.dmy(s.endDate) : '' }}
            <template v-if="siteTotalUzs(s)"> · {{ f.compact(siteTotalUzs(s) ?? 0) }}</template>
          </p>
        </div>
        <ChevronRight :size="22" class="text-muted" />
      </RouterLink>
    </div>
    <EmptyState v-else :icon="Archive" :title="t('archive.empty')" />
  </main>
</template>
