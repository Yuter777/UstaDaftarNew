<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Link2Off, Send } from 'lucide-vue-next';
import { addMonths, monthGrid, toIsoDate, type Attendance } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useSharedStore } from '@/stores/shared';
import Tag from '@/components/ui/Tag.vue';
import Chip from '@/components/ui/Chip.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import LoadError from '@/components/LoadError.vue';
import { botLink } from '@/lib/bot';
import { telegram } from '@/lib/telegram';

const props = defineProps<{ token: string }>();
const { t } = useI18n();
const f = useFmt();
const store = useSharedStore();
const today = toIsoDate(new Date());

onMounted(() => store.load(props.token));

const siteId = ref<string | null>(null);
const month = ref(today);

const site = computed(
  () => store.view?.sites.find((s) => s.id === siteId.value) ?? store.view?.sites[0],
);

watch(
  site,
  (s) => {
    if (!s) return;
    siteId.value = s.id;
    const end = s.status === 'finished' && s.endDate ? s.endDate : today;
    month.value = end;
  },
  { immediate: true },
);

const attMap = computed(() => {
  const m = new Map<string, Attendance>();
  for (const a of site.value?.attendance ?? []) m.set(a.date, a);
  return m;
});
const cells = computed(() => monthGrid(month.value));

const canPrev = computed(
  () => Boolean(site.value) && month.value.slice(0, 7) > (site.value?.startDate.slice(0, 7) ?? ''),
);
const canNext = computed(() => month.value.slice(0, 7) < today.slice(0, 7));

const payments = computed(() =>
  [...(site.value?.payments ?? [])].sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1)),
);

// Linkni ochgan odamga (shogird/usta) — o‘zi ham daftar ochishi uchun taklif; manba: share
const inviteUrl = botLink('share');
function openInvite(e: MouseEvent) {
  if (telegram.openTelegramLink(inviteUrl)) e.preventDefault();
}

function cellClass(d: string) {
  const a = attMap.value.get(d);
  if (a?.status === 'full') return 'bg-ok text-white';
  if (a?.status === 'half') return 'bg-half-bg text-half-text border-2 border-half-border';
  if (a?.status === 'absent') return 'bg-absent-bg text-absent-text';
  return 'text-muted/60';
}
</script>

<template>
  <main class="page page-narrow pb-10">
    <header class="flex items-center justify-between pt-5 pb-4">
      <span class="text-18 font-extrabold tracking-wide text-accent">
        {{ t('shared.brand') }}
      </span>
      <span class="text-15 font-semibold text-muted">{{ t('shared.readOnly') }}</span>
    </header>

    <Skeleton v-if="store.status === 'loading' || store.status === 'idle'" :h="140" />
    <LoadError v-else-if="store.status === 'error'" @retry="store.load(token)" />
    <EmptyState
      v-else-if="store.status === 'invalid' || !store.view || !site"
      :icon="Link2Off"
      :title="t('shared.invalid')"
      :text="t('shared.invalidText')"
    />
    <template v-else>
      <div class="flex items-center gap-2">
        <h1 class="text-32 leading-tight font-extrabold">{{ store.view.worker.name }}</h1>
        <Tag :role="store.view.worker.roleTag" />
      </div>
      <div class="mt-1 flex items-center gap-1">
        <p class="min-w-0 flex-1 truncate text-17 text-muted">
          {{ site.name }} · {{ f.monthYear(month) }}
        </p>
        <button
          type="button"
          class="flex size-11 items-center justify-center rounded-full disabled:opacity-30"
          :disabled="!canPrev"
          :aria-label="t('site.prev')"
          @click="month = addMonths(month, -1)"
        >
          <ChevronLeft :size="24" :stroke-width="2.5" />
        </button>
        <button
          type="button"
          class="flex size-11 items-center justify-center rounded-full disabled:opacity-30"
          :disabled="!canNext"
          :aria-label="t('site.next')"
          @click="month = addMonths(month, 1)"
        >
          <ChevronRight :size="24" :stroke-width="2.5" />
        </button>
      </div>

      <!-- Obyektlar ko‘p bo‘lsa — keyingi qatorga o‘tadi (gorizontal scroll yo‘q) -->
      <div v-if="store.view.sites.length > 1" class="mt-2 flex flex-wrap gap-2">
        <Chip
          v-for="s in store.view.sites"
          :key="s.id"
          :selected="s.id === site.id"
          @click="siteId = s.id"
        >
          <span class="truncate">{{ s.name }}</span>
        </Chip>
      </div>

      <section class="mt-4 rounded-[22px] bg-dark-card p-5 text-white">
        <p
          v-if="site.row.remaining !== null && site.row.remaining < 0"
          class="text-16 font-semibold text-red-400"
        >
          {{ t('shared.overpaid') }}
        </p>
        <p v-else class="text-16 font-semibold text-white/75">{{ t('shared.remains') }}</p>
        <p
          v-if="site.row.remaining !== null"
          class="mt-1 text-38 leading-tight font-extrabold tabular-nums"
          :class="site.row.remaining < 0 ? 'text-red-400' : 'text-highlight'"
        >
          {{ f.moneyWithUnit(Math.abs(site.row.remaining)) }}
        </p>
        <p v-else class="mt-1 text-22 font-bold text-highlight">
          {{ t('shared.afterFinish') }}
        </p>
        <div class="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
          <div>
            <p class="text-14 text-white/70">{{ t('shared.worked') }}</p>
            <p class="text-19 font-bold">{{ f.days(site.row.days) }}</p>
          </div>
          <div>
            <p class="text-14 text-white/70">{{ t('shared.calculated') }}</p>
            <p class="text-19 font-bold tabular-nums">
              {{ site.row.earned !== null ? f.money(site.row.earned) : '—' }}
            </p>
          </div>
          <div>
            <p class="text-14 text-white/70">{{ t('shared.got') }}</p>
            <p class="text-19 font-bold tabular-nums">{{ f.money(site.row.paid) }}</p>
          </div>
        </div>
      </section>

      <section class="card mt-4 p-4">
        <h2 class="mb-2 text-19 font-bold">{{ t('shared.whenCame') }}</h2>
        <div class="grid grid-cols-7 gap-1.5">
          <span v-for="i in 7" :key="i" class="text-center text-13 font-semibold text-muted">
            {{ f.weekdayShortByIndex(i - 1) }}
          </span>
          <template v-for="(d, i) in cells" :key="d ?? `x${i}`">
            <div v-if="!d" />
            <div
              v-else
              class="flex h-[46px] items-center justify-center rounded-[10px] text-16 font-bold"
              :class="[cellClass(d), d === today ? 'ring-2 ring-accent' : '']"
            >
              {{ Number(d.slice(8)) }}
            </div>
          </template>
        </div>
        <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-14 text-muted">
          <span class="inline-flex items-center gap-1.5">
            <span class="size-3.5 rounded bg-ok" />{{ t('site.legendFull') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-3.5 rounded border-2 border-half-border bg-half-bg" />
            {{ t('site.legendHalf') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="size-3.5 rounded bg-absent-bg" />{{ t('site.legendAbsent') }}
          </span>
        </div>
      </section>

      <h2 class="mt-5 mb-2 text-19 font-bold">{{ t('shared.payments') }}</h2>
      <div v-if="payments.length" class="flex flex-col gap-2">
        <div
          v-for="p in payments"
          :key="p.id"
          class="card flex h-[56px] items-center justify-between px-4 text-17"
        >
          <span>{{ f.dm(p.paidAt) }}</span>
          <b class="tabular-nums">{{ f.money(p.money.amount, p.money.currency) }}</b>
        </div>
      </div>
      <p v-else class="rounded-[14px] bg-surface py-5 text-center text-16 text-muted">
        {{ t('shared.noPayments') }}
      </p>

      <section class="card mt-8 p-5">
        <h2 class="text-19 font-bold">{{ t('shared.inviteTitle') }}</h2>
        <p class="mt-1 text-16 text-muted">{{ t('shared.inviteText') }}</p>
        <a
          :href="inviteUrl"
          target="_blank"
          rel="noopener"
          class="mt-4 flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[16px] bg-accent text-18 font-bold text-white transition-transform select-none active:scale-[0.98]"
          @click="openInvite"
        >
          <Send :size="20" :stroke-width="2.5" />
          {{ t('shared.inviteBtn') }}
        </a>
      </section>
    </template>
  </main>
</template>
