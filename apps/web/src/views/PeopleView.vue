<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, ref } from 'vue';
import { Plus, Send, UsersRound } from 'lucide-vue-next';
import type { RoleTag } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useDataStore } from '@/stores/data';
import Avatar from '@/components/ui/Avatar.vue';
import Chip from '@/components/ui/Chip.vue';
import Tag from '@/components/ui/Tag.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import LoadError from '@/components/LoadError.vue';
import PersonFormSheet from '@/components/PersonFormSheet.vue';

const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const { share } = useShareWorker();

onMounted(() => data.load());

const filter = ref<'all' | RoleTag>('all');
const counts = computed(() => ({
  all: data.workers.length,
  usta: data.workers.filter((w) => w.roleTag === 'usta').length,
  shogird: data.workers.filter((w) => w.roleTag === 'shogird').length,
}));
const list = computed(() =>
  data.workers
    .filter((w) => filter.value === 'all' || w.roleTag === filter.value)
    .sort((a, b) => (a.roleTag === b.roleTag ? 0 : a.roleTag === 'usta' ? -1 : 1)),
);

interface RowInfo {
  where: string;
  kind: 'percent' | 'remains';
  percent?: number;
  remaining: number;
}

const info = computed(() => {
  const m = new Map<string, RowInfo>();
  for (const w of data.workers) {
    const site = data.currentSiteOf(w.id);
    const b = data.balance(w.id);
    const pendingRow = b.perSite.find((p) => p.row.earned === null);
    m.set(w.id, {
      where: site?.name ?? t('people.free'),
      kind: b.pending && b.remaining <= 0 && pendingRow ? 'percent' : 'remains',
      percent: pendingRow?.row.percent,
      remaining: b.remaining,
    });
  }
  return m;
});

// Yangi odam saqlangach sahifa o‘zgarmaydi — odam ro‘yxatda paydo bo‘ladi
const formOpen = ref(false);
</script>

<template>
  <main class="page pb-[96px] lg:pb-12">
    <header class="flex items-center justify-between pt-6 pb-4">
      <h1 class="text-34 leading-tight font-extrabold tracking-tight">
        {{ t('people.title') }}
      </h1>
      <button
        type="button"
        class="inline-flex h-[52px] items-center gap-2 rounded-full bg-ink px-5 text-18 font-bold text-on-ink active:scale-[0.97]"
        @click="formOpen = true"
      >
        <Plus :size="22" :stroke-width="2.5" />{{ t('people.add') }}
      </button>
    </header>

    <!-- Filtr: uchta teng tugma, hech qachon gorizontal scroll bo‘lmaydi -->
    <div class="mb-3 flex gap-1.5 sm:max-w-[520px] sm:gap-2">
      <Chip
        v-for="k in ['all', 'usta', 'shogird'] as const"
        :key="k"
        fill
        :selected="filter === k"
        @click="filter = k"
      >
        <span class="truncate">{{ t(`people.${k}`) }}</span>
        <span class="shrink-0 tabular-nums opacity-60">{{ counts[k] }}</span>
      </Chip>
    </div>

    <Skeleton v-if="data.status === 'loading' || data.status === 'idle'" :h="72" :rows="5" />
    <LoadError v-else-if="data.status === 'error'" @retry="data.load(true)" />
    <div
      v-else-if="list.length"
      class="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-3 2xl:grid-cols-3"
    >
      <RouterLink
        v-for="w in list"
        :key="w.id"
        :to="paths.person(w.id)"
        class="card flex min-h-[72px] items-center gap-2 py-2.5 pr-1 pl-3 min-[400px]:gap-3 transition-shadow hover:shadow-[0_4px_16px_rgba(28,26,23,0.08)] active:scale-[0.99]"
      >
        <Avatar :name="w.name" :role="w.roleTag" :size="44" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span class="line-clamp-2 text-19 leading-tight font-bold wrap-anywhere">{{
              w.name
            }}</span>
            <Tag :role="w.roleTag" />
          </div>
          <p class="truncate text-15 text-muted">{{ info.get(w.id)?.where }}</p>
        </div>
        <div class="shrink-0 text-right">
          <template v-if="info.get(w.id)?.kind === 'percent'">
            <p class="text-13 text-muted">
              {{ t('people.percent', { p: info.get(w.id)?.percent ?? 0 }) }}
            </p>
            <p class="text-17 font-bold text-muted">{{ t('people.afterFinish') }}</p>
          </template>
          <template v-else-if="(info.get(w.id)?.remaining ?? 0) < 0">
            <p class="text-13 font-semibold text-bad">{{ t('money.overpaid') }}</p>
            <p class="text-19 font-extrabold text-bad tabular-nums">
              {{ f.money(-(info.get(w.id)?.remaining ?? 0)) }}
            </p>
          </template>
          <template v-else>
            <p class="text-13 text-muted">{{ t('people.remains') }}</p>
            <p
              class="text-19 font-extrabold tabular-nums"
              :class="(info.get(w.id)?.remaining ?? 0) > 0 ? 'text-accent' : 'text-muted'"
            >
              {{ f.money(info.get(w.id)?.remaining ?? 0) }}
            </p>
          </template>
        </div>
        <button
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-chip"
          :aria-label="t('person.sendLink')"
          @click.prevent.stop="share(w.id)"
        >
          <Send :size="22" :stroke-width="2" />
        </button>
      </RouterLink>
    </div>
    <EmptyState v-else :icon="UsersRound" :title="t('people.empty')" />

    <PersonFormSheet v-model:open="formOpen" with-phone />
  </main>
</template>
