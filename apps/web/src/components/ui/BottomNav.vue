<script setup lang="ts">
import { paths } from '@/router/paths';
import { House, UserRound, UsersRound } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

const { t } = useI18n();
const route = useRoute();

const items = [
  {
    to: paths.home,
    key: 'nav.objects',
    icon: House,
    match: (p: string) => p === paths.home || p.startsWith(paths.sitePrefix),
  },
  {
    to: paths.people,
    key: 'nav.people',
    icon: UsersRound,
    match: (p: string) => p.startsWith(paths.people),
  },
  {
    to: paths.profile,
    key: 'nav.profile',
    icon: UserRound,
    match: (p: string) => p.startsWith(paths.profile) || p.startsWith(paths.archive),
  },
];
</script>

<template>
  <nav
    class="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface lg:hidden"
    :aria-label="t('nav.label')"
  >
    <div class="mx-auto grid max-w-[480px] grid-cols-3 sm:max-w-[600px]">
      <RouterLink
        v-for="it in items"
        :key="it.to"
        :to="it.to"
        class="flex h-[64px] flex-col items-center justify-center gap-1 text-13 font-semibold"
        :class="it.match(route.path) ? 'text-accent' : 'text-muted'"
        :aria-current="it.match(route.path) ? 'page' : undefined"
      >
        <component :is="it.icon" :size="26" :stroke-width="2" />
        {{ t(it.key) }}
      </RouterLink>
    </div>
  </nav>
</template>
