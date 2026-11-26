<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  defaultEndDate,
  isArchived,
  settleSite,
  type ObjectWorker,
  type SettleRow,
  type Site,
} from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useFmt } from '@/composables/useFmt';
import { useSiteTotal } from '@/composables/useSiteTotal';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import TopBar from '@/components/ui/TopBar.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import DateField from '@/components/DateField.vue';
import NumberInput from '@/components/NumberInput.vue';
import SiteTotalForm from '@/components/site/SiteTotalForm.vue';

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const router = useRouter();
const st = useSiteTotal();
const { mode, area, price, sum, currency, rate, source } = st;

const site = computed(() => data.siteById.get(props.id));
const finished = computed(() => site.value?.status === 'finished');
const autoEnd = computed(() =>
  site.value ? (defaultEndDate(data.attendanceOf(site.value.id)) ?? data.today) : data.today,
);
const endDate = ref('');
const pieces = reactive<Record<string, number | null>>({});
const saving = ref(false);
const tried = ref(false);
let inited = false;

function init(s: Site) {
  if (inited) return;
  inited = true;
  endDate.value = s.endDate ?? autoEnd.value;
  st.init(s);
  for (const o of data.membersOf(s.id)) {
    if (o.payType === 'piece') pieces[o.workerId] = o.pieceAmount ?? null;
  }
}

onMounted(async () => {
  await data.load();
  if (site.value) init(site.value);
});
watch(site, (s) => s && init(s));

/** Ishlagan kunlar (kamida bitta odam kelgan kunlar) */
const workDays = computed(() => {
  if (!site.value) return 0;
  const s = site.value;
  const days = new Set(
    data
      .attendanceOf(s.id)
      .filter((a) => a.status !== 'absent' && a.date >= s.startDate && a.date <= endDate.value)
      .map((a) => a.date),
  );
  return days.size;
});

const preview = computed(() => {
  const s = site.value;
  if (!s) return null;
  const virtual: Site = { ...s, endDate: endDate.value, total: st.money() };
  const ows: ObjectWorker[] = data.objectWorkers.map((o) =>
    o.objectId === s.id && o.payType === 'piece'
      ? { ...o, pieceAmount: pieces[o.workerId] ?? 0 }
      : o,
  );
  return settleSite(virtual, ows, data.attendance, data.payments, { asFinished: true });
});

const fixedRows = computed(() => preview.value?.rows.filter((r) => r.payType !== 'percent') ?? []);
const percentRows = computed(
  () => preview.value?.rows.filter((r) => r.payType === 'percent') ?? [],
);
const name = (id: string) => data.workerById.get(id)?.name ?? '';

function rowNote(r: SettleRow): string {
  const days = f.days(r.days, r.overtimeHours);
  if (r.isHelper) {
    const role = data.workerById.get(r.workerId)?.roleTag ?? 'usta';
    return t('finish.helperNote', { role: t(`role.${role}`).toLowerCase(), days });
  }
  return days;
}

const canReopen = computed(
  () => finished.value && site.value && !isArchived(site.value, data.today),
);

async function confirm() {
  tried.value = true;
  const s = site.value;
  const total = st.money();
  if (!s || !total || saving.value) return;
  saving.value = true;
  const pieceAmounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(pieces)) pieceAmounts[k] = v ?? 0;
  const ok = await data.finishSite(s.id, {
    endDate: endDate.value,
    totalMode: mode.value,
    areaM2: mode.value === 'm2' ? (area.value ?? undefined) : undefined,
    pricePerM2: mode.value === 'm2' ? (price.value ?? undefined) : undefined,
    total,
    pieceAmounts,
  });
  saving.value = false;
  if (ok) {
    telegram.notify('success');
    ui.toast(t('finish.closed'), 'ok');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

async function reopen() {
  if (site.value && (await data.reopenSite(site.value.id))) {
    ui.toast(t('finish.reopened'), 'ok');
    router.replace(`/obyekt/${props.id}`);
  }
}
</script>

<template>
  <main class="page page-narrow pb-[140px]">
    <template v-if="data.status === 'ready' && site && preview">
      <TopBar
        :title="finished ? t('finish.finishedTitle') : t('finish.title')"
        :subtitle="site.name"
        :back="`/obyekt/${site.id}`"
      />

      <div class="flex flex-col gap-3">
        <!-- Ish vaqti -->
        <section class="card flex items-center gap-3 p-4">
          <div class="min-w-0 flex-1">
            <p class="text-[15px] font-semibold text-muted">{{ t('finish.period') }}</p>
            <p class="text-[22px] leading-snug font-extrabold tabular-nums max-[380px]:text-[19px]">
              <span class="whitespace-nowrap">{{ f.dm(site.startDate) }} →</span>
              <DateField
                v-model="endDate"
                variant="link"
                :min="site.startDate"
                :max="data.today"
                :label="t('finish.period')"
              >
                <span class="whitespace-nowrap underline decoration-dotted underline-offset-4">
                  {{ f.dmy(endDate) }}
                </span>
              </DateField>
            </p>
            <p v-if="endDate === autoEnd && !finished" class="text-[14px] text-muted">
              {{ t('finish.autoEnd') }}
            </p>
          </div>
          <span class="shrink-0 rounded-[12px] bg-bg px-3 py-2 text-[18px] font-bold">
            {{ f.days(workDays) }}
          </span>
        </section>

        <!-- Obyekt summasi -->
        <section class="card p-4">
          <p class="mb-3 text-[15px] font-semibold text-muted">{{ t('finish.total') }}</p>
          <SiteTotalForm
            v-model:mode="mode"
            v-model:area="area"
            v-model:price="price"
            v-model:sum="sum"
            v-model:currency="currency"
            v-model:rate="rate"
            v-model:source="source"
          />
          <div
            class="mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-[12px] bg-accent-soft px-4 py-3 text-[16px]"
          >
            <span class="whitespace-nowrap">
              {{ t('finish.clientPaid') }} <b>{{ f.compact(preview.clientPaid) }}</b>
            </span>
            <span
              v-if="preview.clientDebt !== null && preview.clientDebt > 0"
              class="font-bold whitespace-nowrap text-accent-text"
            >
              {{ t('finish.debt', { v: f.money(preview.clientDebt) }) }}
            </span>
          </div>
          <p v-if="tried && !st.money()" class="mt-2 text-[15px] font-semibold text-accent-text">
            {{ t('finish.needTotal') }}
          </p>
        </section>

        <!-- 1. Kunlik ishlaganlar -->
        <section v-if="fixedRows.length" class="card p-4">
          <p class="mb-2 text-[15px] font-semibold text-muted">{{ t('finish.fixed') }}</p>
          <div
            v-for="r in fixedRows"
            :key="r.workerId"
            class="flex min-h-[48px] items-center justify-between gap-3 py-1 text-[18px]"
          >
            <span class="min-w-0">
              <b>{{ name(r.workerId) }}</b>
              <span v-if="r.payType !== 'piece'"> · {{ rowNote(r) }}</span>
              <span v-else> · {{ t('payType.piece').toLowerCase() }}</span>
            </span>
            <NumberInput
              v-if="r.payType === 'piece'"
              v-model="pieces[r.workerId]!"
              :label="t('finish.pieceInput')"
              :placeholder="t('finish.pieceInput')"
              input-class="field !min-h-[44px] !w-[150px] text-right"
            />
            <b v-else class="shrink-0 whitespace-nowrap tabular-nums">{{
              f.money(r.earned ?? 0)
            }}</b>
          </div>
          <div class="mt-2 flex items-center justify-between border-t border-line pt-3 text-[18px]">
            <span class="text-muted">{{ t('finish.deduct') }}</span>
            <b class="text-muted tabular-nums">− {{ f.money(preview.fixedTotal) }}</b>
          </div>
        </section>

        <!-- 2. Qolgani foizga -->
        <section
          v-if="percentRows.length"
          class="rounded-[18px] border-2 border-accent bg-surface p-4"
        >
          <div class="mb-2 flex items-center justify-between">
            <span class="text-[15px] font-semibold text-muted">{{ t('finish.pool') }}</span>
            <b class="text-[20px] tabular-nums">{{ f.money(Math.max(0, preview.pool ?? 0)) }}</b>
          </div>
          <div
            v-for="r in percentRows"
            :key="r.workerId"
            class="flex min-h-[44px] items-center justify-between text-[18px]"
          >
            <span
              ><b>{{ name(r.workerId) }}</b> · {{ r.percent }}%</span
            >
            <b class="text-[20px] text-accent tabular-nums">{{ f.money(r.earned ?? 0) }}</b>
          </div>
          <p
            v-if="preview.warnings.includes('percentSumNot100')"
            class="mt-2 rounded-[10px] bg-half-bg px-3 py-2 text-[15px] font-semibold text-half-text"
          >
            {{ t('finish.percentWarn', { n: preview.percentSum }) }}
            <template v-if="(preview.unallocated ?? 0) > 0">
              · {{ t('finish.unallocated') }} {{ f.money(preview.unallocated ?? 0) }}
            </template>
          </p>
        </section>
        <section
          v-else-if="preview.pool !== null"
          class="flex items-center justify-between rounded-[18px] border-2 border-accent bg-surface p-4 text-[18px]"
        >
          <span class="font-semibold">{{ t('finish.teamKeeps') }}</span>
          <b class="text-[22px] text-accent tabular-nums">
            {{ f.money(Math.max(0, preview.pool)) }}
          </b>
        </section>

        <p
          v-if="preview.warnings.includes('poolNegative')"
          class="rounded-[12px] bg-half-bg px-3 py-2 text-[15px] font-semibold text-half-text"
        >
          {{ t('finish.poolNegative') }}
        </p>
      </div>

      <div
        class="safe-bottom fixed-x fixed bottom-0 z-20 border-t border-line bg-bg/95 pt-3 backdrop-blur"
      >
        <div class="bar page-narrow">
          <BigButton v-if="!finished" :disabled="saving" @click="confirm">
            {{ t('finish.confirm') }}
          </BigButton>
          <BigButton v-else-if="canReopen" variant="dark" @click="reopen">
            {{ t('finish.reopen') }}
          </BigButton>
          <p class="mt-2 text-center text-[14px] text-muted">{{ t('finish.archiveNote') }}</p>
        </div>
      </div>
    </template>

    <div v-else class="pt-6">
      <Skeleton v-if="data.status !== 'ready'" :h="120" :rows="4" />
      <EmptyState v-else :title="t('site.notFound')" />
    </div>
  </main>
</template>
