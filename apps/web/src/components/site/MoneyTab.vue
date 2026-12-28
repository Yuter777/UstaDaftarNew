<script setup lang="ts">
import { computed, ref } from 'vue';
import { Ellipsis, Send } from 'lucide-vue-next';
import { toUzs, type Payment, type SettleRow, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useDataStore } from '@/stores/data';
import Tag from '@/components/ui/Tag.vue';
import PaySheet from './PaySheet.vue';
import PaymentHistorySheet from './PaymentHistorySheet.vue';
import TotalSheet from './TotalSheet.vue';
import PromiseSheet from './PromiseSheet.vue';

const props = defineProps<{ site: Site }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const { share } = useShareWorker();

const s = computed(() => data.settlement(props.site.id));
const fixedRows = computed(() => s.value?.rows.filter((r) => r.payType !== 'percent') ?? []);
const percentRows = computed(() => s.value?.rows.filter((r) => r.payType === 'percent') ?? []);
const progress = computed(() => {
  const v = s.value;
  if (!v?.totalUzs) return 0;
  return Math.min(100, Math.max(0, (v.clientPaid / v.totalUzs) * 100));
});

const worker = (id: string) => data.workerById.get(id);

/** Qator bo‘laklari — har biri raqam o‘rtasidan bo‘linmasligi uchun alohida */
function rateLine(r: SettleRow): string[] {
  if (r.payType === 'piece') return [r.pieceAmount ? t('money.piece') : t('money.pieceAfter')];
  const rate =
    r.payType === 'monthly'
      ? t('money.perMonth', { v: f.money(r.rate) })
      : t('money.perDay', { v: f.money(r.rate) });
  const days = f.days(r.days);
  return [r.isHelper ? t('money.helperDays', { days }) : days, rate];
}

/** `$200 (1$ = 11 980) + 604 000` */
function usdLine(workerId: string): string[] | null {
  const ps = data
    .paymentsOf(props.site.id)
    .filter((p: Payment) => p.direction === 'out' && p.workerId === workerId);
  const usd = ps.filter((p) => p.money.currency === 'USD');
  if (!usd.length) return null;
  const parts = usd.map(
    (p) => `${f.money(p.money.amount, 'USD')} (1$ = ${f.money(p.money.rateToUzs)})`,
  );
  const som = ps.filter((p) => p.money.currency === 'UZS').reduce((a, p) => a + toUzs(p.money), 0);
  return som > 0 ? [...parts, f.money(som)] : parts;
}

// --- sheetlar ---
const payOpen = ref(false);
const payDir = ref<'out' | 'in'>('out');
const payWorker = ref<string | null>(null);
/** To‘lovni o‘zgartirish (null — yangi to‘lov) */
const editing = ref<Payment | null>(null);
function openPay(direction: 'out' | 'in' = 'out', workerId: string | null = null) {
  editing.value = null;
  payDir.value = direction;
  payWorker.value = workerId;
  payOpen.value = true;
}
defineExpose({ openPay });

const histOpen = ref(false);
const histWorker = ref<string | null>(null);
/** Mijozdan olingan pullar ro‘yxati (odamniki emas) */
const histClient = ref(false);
function openHistory(id: string) {
  histClient.value = false;
  histWorker.value = id;
  histOpen.value = true;
}
function openClientHistory() {
  histClient.value = true;
  histWorker.value = null;
  histOpen.value = true;
}
/** Ro‘yxat yopilib bo‘lgach keyingi oyna ochiladi (ikki sheet ustma-ust chiqmasin) */
function fromHistory(next: () => void) {
  histOpen.value = false;
  setTimeout(next, 220);
}
function payFromHistory(id: string | null) {
  fromHistory(() => openPay(id ? 'out' : 'in', id));
}
function editFromHistory(p: Payment) {
  fromHistory(() => {
    editing.value = p;
    payDir.value = p.direction;
    payWorker.value = p.workerId ?? null;
    payOpen.value = true;
  });
}
function totalFromHistory() {
  fromHistory(() => (totalOpen.value = true));
}

const totalOpen = ref(false);
const promiseOpen = ref(false);

// uzoq bosish → va'da sanasi
let pressTimer: ReturnType<typeof setTimeout> | null = null;
let longPressed = false;
function pressStart() {
  longPressed = false;
  pressTimer = setTimeout(() => {
    longPressed = true;
    promiseOpen.value = true;
  }, 550);
}
function pressEnd() {
  if (pressTimer) clearTimeout(pressTimer);
  pressTimer = null;
}
function cardClick() {
  if (longPressed) return;
  openClientHistory();
}
</script>

<template>
  <div v-if="s" class="grid grid-cols-1 gap-3 lg:grid-cols-2">
    <!-- Mijoz kartasi -->
    <div
      v-if="s.totalUzs !== null"
      role="button"
      tabindex="0"
      class="relative rounded-[20px] bg-dark-card p-4 pb-5 text-white select-none lg:col-span-2 lg:p-6"
      @pointerdown="pressStart"
      @pointerup="pressEnd"
      @pointerleave="pressEnd"
      @pointercancel="pressEnd"
      @contextmenu.prevent
      @click="cardClick"
      @keydown.enter="openClientHistory()"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="text-16 font-semibold text-white/75">{{ t('money.clientPaid') }}</span>
        <div class="flex items-center gap-1">
          <span
            v-if="site.clientPromiseDate"
            class="rounded-full bg-highlight px-3 py-1 text-15 font-bold text-on-highlight"
          >
            {{ t('money.promise', { date: f.dm(site.clientPromiseDate) }) }}
          </span>
          <button
            type="button"
            class="-mr-2 flex size-11 items-center justify-center rounded-full text-white/70"
            :aria-label="t('money.setPromise')"
            @click.stop="promiseOpen = true"
            @pointerdown.stop
          >
            <Ellipsis :size="22" />
          </button>
        </div>
      </div>
      <div class="mt-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <p class="tabular-nums">
          <span class="text-32 font-extrabold">{{ f.money(s.clientPaid) }}</span>
          <span class="text-17 font-semibold text-white/70"> / {{ f.compact(s.totalUzs) }} </span>
        </p>
        <p
          v-if="s.clientDebt !== null && s.clientDebt > 0"
          class="text-18 font-bold text-highlight"
        >
          {{ t('money.debt', { v: f.money(s.clientDebt) }) }}
        </p>
      </div>
      <div class="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
        <div class="h-full rounded-full bg-highlight" :style="{ width: `${progress}%` }" />
      </div>
    </div>
    <div
      v-else
      class="flex items-center justify-between gap-3 rounded-[20px] bg-dark-card p-4 lg:col-span-2"
    >
      <span class="text-17 font-semibold text-white/85">{{ t('money.noTotal') }}</span>
      <button
        type="button"
        class="h-[44px] shrink-0 rounded-[10px] bg-highlight px-4 text-16 font-bold text-on-highlight"
        @click="totalOpen = true"
      >
        {{ t('money.enterTotal') }}
      </button>
    </div>

    <!-- Kunlik / oylik / ishbay -->
    <div
      v-for="r in fixedRows"
      :key="r.workerId"
      role="button"
      tabindex="0"
      class="card flex items-center gap-2 py-3.5 pr-1.5 pl-4 active:scale-[0.99]"
      @click="openHistory(r.workerId)"
      @keydown.enter="openHistory(r.workerId)"
    >
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span class="line-clamp-2 text-20 leading-tight font-bold wrap-anywhere">{{
            worker(r.workerId)?.name
          }}</span>
          <Tag :role="worker(r.workerId)?.roleTag ?? 'shogird'" />
        </div>
        <p class="mt-0.5 text-15 text-muted">
          <template v-for="(seg, i) in rateLine(r)" :key="i">
            <template v-if="i > 0"> · </template>
            <span class="whitespace-nowrap">{{ seg }}</span>
          </template>
        </p>
        <p class="text-15 text-muted">
          <span class="whitespace-nowrap">{{
            t('money.calc', { v: f.money(r.earned ?? 0) })
          }}</span>
          ·
          <span class="whitespace-nowrap">{{ t('money.got', { v: f.money(r.paid) }) }}</span>
        </p>
      </div>
      <div class="shrink-0 text-right">
        <p
          class="text-14"
          :class="(r.remaining ?? 0) < 0 ? 'font-semibold text-bad' : 'text-muted'"
        >
          {{ (r.remaining ?? 0) < 0 ? t('money.overpaid') : t('money.remains') }}
        </p>
        <p v-if="r.remaining === 0 && (r.earned ?? 0) > 0" class="text-19 font-bold text-ok">
          {{ t('money.paidOff') }} ✓
        </p>
        <p
          v-else
          class="text-24 font-extrabold tabular-nums"
          :class="(r.remaining ?? 0) < 0 ? 'text-bad' : 'text-accent'"
        >
          {{ f.money(Math.abs(r.remaining ?? 0)) }}
        </p>
      </div>
      <button
        type="button"
        class="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-chip"
        :aria-label="t('money.sendLink')"
        @click.stop="share(r.workerId)"
      >
        <Send :size="22" :stroke-width="2" />
      </button>
    </div>

    <!-- Foizchilar -->
    <template v-if="percentRows.length">
      <h3 class="mt-2 text-17 font-bold text-muted lg:col-span-2">
        {{ t('money.percentTitle') }}
      </h3>
      <div
        v-for="r in percentRows"
        :key="r.workerId"
        role="button"
        tabindex="0"
        class="card flex items-center gap-2 py-3.5 pr-1.5 pl-4 active:scale-[0.99]"
        @click="openHistory(r.workerId)"
        @keydown.enter="openHistory(r.workerId)"
      >
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span class="line-clamp-2 text-20 leading-tight font-bold wrap-anywhere">{{
              worker(r.workerId)?.name
            }}</span>
            <Tag :role="worker(r.workerId)?.roleTag ?? 'shogird'" />
          </div>
          <p class="mt-0.5 text-15 text-muted">
            <template v-if="r.earned === null">
              {{ t('money.percentAfter', { p: r.percent ?? 0 }) }}
            </template>
            <template v-else>
              {{ t('money.percentDone', { p: r.percent ?? 0, v: f.money(r.earned) }) }}
            </template>
          </p>
          <p v-if="usdLine(r.workerId)" class="text-15 text-muted">
            <template v-for="(seg, i) in usdLine(r.workerId)" :key="i">
              <template v-if="i > 0"> + </template>
              <span class="whitespace-nowrap">{{ seg }}</span>
            </template>
          </p>
        </div>
        <div class="shrink-0 text-right">
          <template v-if="r.remaining === null">
            <p class="text-14 text-muted">{{ t('money.received') }}</p>
            <p class="text-24 font-extrabold tabular-nums">
              {{ f.money(r.paid) }}
            </p>
          </template>
          <template v-else>
            <p class="text-14" :class="r.remaining < 0 ? 'font-semibold text-bad' : 'text-muted'">
              {{ r.remaining < 0 ? t('money.overpaid') : t('money.remains') }}
            </p>
            <p v-if="r.remaining === 0" class="text-19 font-bold text-ok">
              {{ t('money.paidOff') }} ✓
            </p>
            <p
              v-else
              class="text-24 font-extrabold tabular-nums"
              :class="r.remaining < 0 ? 'text-bad' : 'text-accent'"
            >
              {{ f.money(Math.abs(r.remaining)) }}
            </p>
          </template>
        </div>
        <button
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-chip"
          :aria-label="t('money.sendLink')"
          @click.stop="share(r.workerId)"
        >
          <Send :size="22" :stroke-width="2" />
        </button>
      </div>
    </template>

    <PaySheet
      v-model:open="payOpen"
      :site="site"
      :initial-direction="payDir"
      :initial-worker-id="payWorker"
      :editing="editing"
    />
    <PaymentHistorySheet
      v-model:open="histOpen"
      :site="site"
      :worker-id="histWorker"
      :client="histClient"
      @pay="payFromHistory"
      @edit="editFromHistory"
      @edit-total="totalFromHistory"
    />
    <TotalSheet v-model:open="totalOpen" :site="site" />
    <PromiseSheet v-model:open="promiseOpen" :site="site" />
  </div>
</template>
