<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { Building2, Plus } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useFmt } from '@/composables/useFmt';
import { useDataStore } from '@/stores/data';
import SiteCard from '@/components/SiteCard.vue';
import LoadError from '@/components/LoadError.vue';
import Segmented from '@/components/ui/Segmented.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';

const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const route = useRoute();
const router = useRouter();

onMounted(() => data.load());

const tab = computed<'active' | 'finished'>({
  get: () => (route.query.tab === 'tugagan' ? 'finished' : 'active'),
  set: (v) => router.replace({ query: v === 'finished' ? { tab: 'tugagan' } : {} }),
});

const tabs = computed(() => [
  { value: 'active' as const, label: t('objects.active', { n: data.activeSites.length }) },
  { value: 'finished' as const, label: t('objects.finished', { n: data.finishedSites.length }) },
]);

const list = computed(() => (tab.value === 'active' ? data.activeSites : data.finishedSites));

const initials = computed(() => {
  const words = (data.team?.name ?? 'U D').split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
});
</script>

<template>
  <main class="page pb-[170px]">
    <header class="flex items-start justify-between pt-6 pb-4">
      <div>
        <p class="text-[16px] font-medium text-muted">{{ f.longDate(data.today) }}</p>
        <h1 class="text-[34px] leading-tight font-extrabold tracking-tight">
          {{ t('objects.title') }}
        </h1>
      </div>
      <RouterLink
        to="/profil"
        class="flex size-12 items-center justify-center rounded-full bg-ink text-[17px] font-bold text-white"
        :aria-label="t('nav.profile')"
      >
        {{ initials }}
      </RouterLink>
    </header>

    <Segmented v-model="tab" :options="tabs" />

    <div class="mt-4 flex flex-col gap-3">
      <Skeleton v-if="data.status === 'loading' || data.status === 'idle'" :h="150" />
      <LoadError v-else-if="data.status === 'error'" @retry="data.load(true)" />
      <template v-else>
        <SiteCard v-for="s in list" :key="s.id" :site="s" />
        <EmptyState
          v-if="list.length === 0 && tab === 'active'"
          :icon="Building2"
          :title="t('objects.emptyActive')"
          :text="t('objects.emptyActiveText')"
        >
          <BigButton @click="router.push('/obyekt/yangi')">
            <Plus :size="22" :stroke-width="2.5" />{{ t('objects.newSite') }}
          </BigButton>
        </EmptyState>
        <EmptyState
          v-if="list.length === 0 && tab === 'finished'"
          :title="t('objects.emptyFinished')"
        />
      </template>
    </div>

    <RouterLink
      v-if="data.status === 'ready' && !(list.length === 0 && tab === 'active')"
      to="/obyekt/yangi"
      class="fixed right-[max(16px,calc(50vw-224px))] bottom-[calc(80px+env(safe-area-inset-bottom))] z-20 inline-flex h-[60px] items-center gap-2 rounded-full bg-ink pr-6 pl-5 text-[19px] font-bold text-white shadow-[0_8px_24px_rgba(28,26,23,0.28)] active:scale-[0.97]"
    >
      <Plus :size="24" :stroke-width="2.5" />
      {{ t('objects.newSite') }}
    </RouterLink>
  </main>
</template>
