<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, watch } from 'vue';
import { Building2, Plus } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import { maybeOpenGuide } from '@/lib/guide';
import FinishedSites from '@/components/FinishedSites.vue';
import SiteCard from '@/components/SiteCard.vue';
import LoadError from '@/components/LoadError.vue';
import Segmented from '@/components/ui/Segmented.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import LangSwitch from '@/components/LangSwitch.vue';

const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const route = useRoute();
const router = useRouter();

onMounted(() => data.load());

// Yangi brigada (hali obyekt ham, odam ham yo‘q) — birinchi kirishda qisqa qo‘llanma (bir marta)
watch(
  () => data.status,
  (st) => {
    if (st === 'ready') maybeOpenGuide(data.sites.length === 0 && data.workers.length === 0);
  },
  { immediate: true },
);

const tab = computed<'active' | 'finished'>({
  get: () => (route.query.tab === 'tugagan' ? 'finished' : 'active'),
  set: (v) => router.replace({ query: v === 'finished' ? { tab: 'tugagan' } : {} }),
});

const tabs = computed(() => [
  { value: 'active' as const, label: t('objects.active', { n: data.activeSites.length }) },
  { value: 'finished' as const, label: t('objects.finished', { n: data.finishedSites.length }) },
]);

const list = computed(() => (tab.value === 'active' ? data.activeSites : data.finishedSites));

/** Desktop statistikasi — faqat haqiqiy ma'lumotdan hisoblanadi */
const stats = computed(() => {
  const active = data.activeSites;
  let unmarked = 0;
  let debt = 0;
  for (const s of active) {
    if (!data.todayStatus(s.id).marked) unmarked++;
    const d = data.settlement(s.id)?.clientDebt ?? 0;
    if (d > 0) debt += d;
  }
  return { active: active.length, unmarked, debt, people: data.workers.length };
});

const initials = computed(() => {
  const words = (data.team?.name || 'Usta Daftar').split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
});
</script>

<template>
  <main class="page pb-[170px] lg:pb-12">
    <header class="flex items-start justify-between pt-6 pb-4">
      <div>
        <p class="text-16 font-medium text-muted">{{ f.longDate(data.today) }}</p>
        <h1 class="text-34 leading-tight font-extrabold tracking-tight">
          {{ t('objects.title') }}
        </h1>
      </div>
      <RouterLink
        :to="paths.profile"
        class="flex size-12 items-center justify-center rounded-full bg-ink text-17 font-bold text-on-ink lg:hidden"
        :aria-label="t('nav.profile')"
      >
        {{ initials }}
      </RouterLink>
    </header>

    <div v-if="data.status === 'ready'" class="mb-5 hidden grid-cols-4 gap-3 lg:grid">
      <div class="card p-4">
        <p class="text-14 font-semibold text-muted">{{ t('objects.statActive') }}</p>
        <p class="mt-1 text-28 font-extrabold tabular-nums">{{ stats.active }}</p>
      </div>
      <div class="card p-4">
        <p class="text-14 font-semibold text-muted">{{ t('objects.statUnmarked') }}</p>
        <p
          class="mt-1 text-28 font-extrabold tabular-nums"
          :class="stats.unmarked > 0 ? 'text-half-text' : 'text-ok'"
        >
          {{ stats.unmarked }}
        </p>
      </div>
      <div class="card p-4">
        <p class="text-14 font-semibold text-muted">{{ t('objects.statDebt') }}</p>
        <p
          class="mt-1 truncate text-28 font-extrabold tabular-nums"
          :class="stats.debt > 0 ? 'text-accent-text' : ''"
        >
          {{ f.compact(stats.debt) }}
        </p>
      </div>
      <div class="card p-4">
        <p class="text-14 font-semibold text-muted">{{ t('objects.statPeople') }}</p>
        <p class="mt-1 text-28 font-extrabold tabular-nums">{{ stats.people }}</p>
      </div>
    </div>

    <Segmented v-model="tab" :options="tabs" class="sm:max-w-[420px]" />

    <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
      <Skeleton
        v-if="data.status === 'loading' || data.status === 'idle'"
        :h="150"
        class="col-span-full"
      />
      <LoadError
        v-else-if="data.status === 'error'"
        class="col-span-full"
        @retry="data.load(true)"
      />
      <template v-else>
        <FinishedSites
          v-if="tab === 'finished' && list.length"
          :sites="list"
          class="col-span-full"
        />
        <template v-else>
          <SiteCard v-for="s in list" :key="s.id" :site="s" />
        </template>
        <EmptyState
          v-if="list.length === 0 && tab === 'active'"
          class="col-span-full"
          :icon="Building2"
          :title="t('objects.emptyActive')"
          :text="t('objects.emptyActiveText')"
        >
          <BigButton @click="router.push(paths.siteNew)">
            <Plus :size="22" :stroke-width="2.5" />{{ t('objects.newSite') }}
          </BigButton>
          <!-- Yangi brigada (hali birorta obyekt yo‘q) — tilni shu yerda tanlab olsin -->
          <div v-if="data.sites.length === 0" class="mt-6 flex justify-center">
            <LangSwitch />
          </div>
        </EmptyState>
        <EmptyState
          v-if="list.length === 0 && tab === 'finished'"
          class="col-span-full"
          :title="t('objects.emptyFinished')"
        />
      </template>
    </div>

    <RouterLink
      v-if="data.status === 'ready' && !(list.length === 0 && tab === 'active')"
      :to="paths.siteNew"
      class="fixed right-[max(16px,calc(50vw-224px))] sm:right-[max(24px,calc(50vw-356px))] lg:hidden bottom-[calc(80px+max(env(safe-area-inset-bottom),var(--tg-bottom)))] z-20 inline-flex h-[60px] items-center gap-2 rounded-full bg-ink pr-6 pl-5 text-19 font-bold text-on-ink shadow-[0_8px_24px_rgba(28,26,23,0.28)] active:scale-[0.97]"
    >
      <Plus :size="24" :stroke-width="2.5" />
      {{ t('objects.newSite') }}
    </RouterLink>
  </main>
</template>
