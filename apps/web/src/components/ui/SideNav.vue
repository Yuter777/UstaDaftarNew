<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed } from 'vue';
import { Archive, House, Plus, UserRound, UsersRound } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDataStore } from '@/stores/data';

/** Desktop (≥1024px) uchun chap menyu. Telefonda BottomNav ishlatiladi. */
const { t } = useI18n();
const route = useRoute();
const data = useDataStore();

const items = computed(() => [
  {
    to: paths.home,
    label: t('nav.objects'),
    icon: House,
    count: data.status === 'ready' ? data.activeSites.length : undefined,
    active: route.path === paths.home || route.path.startsWith(paths.sitePrefix),
  },
  {
    to: paths.people,
    label: t('nav.people'),
    icon: UsersRound,
    count: data.status === 'ready' ? data.workers.length : undefined,
    active: route.path.startsWith(paths.people),
  },
  {
    to: paths.archive,
    label: t('archive.title'),
    icon: Archive,
    count: undefined,
    active: route.path.startsWith(paths.archive),
  },
  {
    to: paths.profile,
    label: t('nav.profile'),
    icon: UserRound,
    count: undefined,
    active: route.path.startsWith(paths.profile),
  },
]);

const teamName = computed(() => data.team?.name || t('profile.teamNameEmpty'));
const initials = computed(() =>
  (data.team?.name || 'Usta Daftar')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join(''),
);
</script>

<template>
  <aside
    class="fixed inset-y-0 left-0 z-30 hidden w-[var(--side-w)] flex-col border-r border-line bg-surface px-4 py-6 lg:flex"
    :aria-label="t('nav.label')"
  >
    <RouterLink :to="paths.home" class="flex items-center gap-3 px-2">
      <img src="/favicon.svg" alt="" width="40" height="40" class="rounded-[12px]" />
      <span class="text-21 font-extrabold tracking-tight">{{ t('app.name') }}</span>
    </RouterLink>

    <RouterLink
      :to="paths.siteNew"
      class="mt-7 inline-flex h-[50px] items-center justify-center gap-2 rounded-[14px] bg-accent text-17 font-bold text-white transition-opacity hover:opacity-90"
    >
      <Plus :size="22" :stroke-width="2.5" />{{ t('objects.newSite') }}
    </RouterLink>

    <nav class="mt-6 flex flex-col gap-1">
      <RouterLink
        v-for="it in items"
        :key="it.to"
        :to="it.to"
        class="flex h-[48px] items-center gap-3 rounded-[12px] px-3 text-17 font-semibold transition-colors"
        :class="
          it.active ? 'bg-accent-soft text-accent-text' : 'text-muted hover:bg-bg hover:text-ink'
        "
        :aria-current="it.active ? 'page' : undefined"
      >
        <component :is="it.icon" :size="22" :stroke-width="2" />
        <span class="flex-1">{{ it.label }}</span>
        <span
          v-if="it.count !== undefined"
          class="min-w-[28px] rounded-full px-2 py-0.5 text-center text-13 font-bold tabular-nums"
          :class="it.active ? 'bg-accent-soft-2' : 'bg-bg'"
        >
          {{ it.count }}
        </span>
      </RouterLink>
    </nav>

    <RouterLink
      :to="paths.profile"
      class="mt-auto flex items-center gap-3 rounded-[16px] bg-bg p-3 transition-colors hover:bg-chip"
    >
      <span
        class="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-15 font-bold text-on-ink"
      >
        {{ initials }}
      </span>
      <span class="min-w-0">
        <span class="block truncate text-16 font-bold" :class="data.team?.name ? '' : 'text-muted'">
          {{ teamName }}
        </span>
        <span class="block truncate text-13 text-muted">
          {{
            t('profile.summary', { people: data.workers.length, sites: data.activeSites.length })
          }}
        </span>
      </span>
    </RouterLink>
  </aside>
</template>
