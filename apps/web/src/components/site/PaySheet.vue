<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, Trash2 } from 'lucide-vue-next';
import {
  roundMoney,
  toUzs,
  type Currency,
  type Money,
  type Payment,
  type RateSource,
  type Site,
} from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import { useFxStore } from '@/stores/fx';
import { useUiStore } from '@/stores/ui';
import { useFormFeedback } from '@/composables/useFormFeedback';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Chip from '@/components/ui/Chip.vue';
import FieldError from '@/components/ui/FieldError.vue';
import NumberInput from '@/components/NumberInput.vue';
import CurrencySwitch from '@/components/CurrencySwitch.vue';
import FxRow from '@/components/FxRow.vue';
import DateField from '@/components/DateField.vue';

const props = defineProps<{
  site: Site;
  initialDirection: 'out' | 'in';
  initialWorkerId?: string | null;
  /** Berilsa — yangi to‘lov emas, shu to‘lovni o‘zgartirish */
  editing?: Payment | null;
}>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const fx = useFxStore();
const ui = useUiStore();
const fail = useFormFeedback();

const direction = ref<'out' | 'in'>('out');
const workerId = ref<string | null>(null);
const amount = ref<number | null>(null);
const currency = ref<Currency>('UZS');
const rate = ref(fx.rate);
const rateSource = ref<RateSource>('cbu');
const paidAt = ref(data.today);
const saving = ref(false);
const tried = ref(false);
/** Tahrirlashda valyutani qo‘yganda summa tozalanib ketmasin */
let keepAmount = false;

watch(open, async (v) => {
  if (!v) return;
  tried.value = false;
  const e = props.editing;
  if (e) {
    direction.value = e.direction;
    workerId.value = e.workerId ?? null;
    if (currency.value !== e.money.currency) keepAmount = true;
    currency.value = e.money.currency;
    amount.value = e.money.amount;
    paidAt.value = e.paidAt;
    rateSource.value = e.money.rateSource;
    if (e.money.currency === 'USD') rate.value = e.money.rateToUzs;
    else rate.value = await fx.ensure();
    return;
  }
  direction.value = props.initialDirection;
  workerId.value = props.initialWorkerId ?? null;
  amount.value = null;
  currency.value = 'UZS';
  paidAt.value = data.today;
  rateSource.value = 'cbu';
  rate.value = await fx.ensure();
});

const members = computed(() => data.membersOf(props.site.id));
const settlement = computed(() => data.settlement(props.site.id));

const amountUzs = computed(() => {
  const a = amount.value ?? 0;
  return currency.value === 'USD' ? Math.round(a * rate.value) : a;
});

function add(n: number) {
  amount.value = roundMoney((amount.value ?? 0) + n, currency.value);
}

const quick = computed(() =>
  currency.value === 'UZS'
    ? [
        { n: 100_000, label: t('pay.q100k') },
        { n: 500_000, label: t('pay.q500k') },
        { n: 1_000_000, label: t('pay.q1m') },
      ]
    : [
        { n: 50, label: '+$50' },
        { n: 100, label: '+$100' },
        { n: 500, label: '+$500' },
      ],
);

watch(currency, () => {
  if (keepAmount) {
    keepAmount = false;
    return;
  }
  amount.value = null;
});

/**
 * Tahrirlashda eski summa hisobda allaqachon bor: ko‘rsatkich faqat farqqa o‘zgaradi
 * (o‘sha odam / mijoz bo‘lsa). Boshqa odamga o‘tkazilsa — butun summa yangisiga.
 */
const alreadyCounted = computed(() => {
  const e = props.editing;
  if (!e || e.direction !== direction.value) return 0;
  if (direction.value === 'out' && e.workerId !== workerId.value) return 0;
  return toUzs(e.money);
});
const delta = computed(() => amountUzs.value - alreadyCounted.value);

const preview = computed(() => {
  const s = settlement.value;
  if (!s) return null;
  if (direction.value === 'in') {
    if (s.clientDebt === null) return null;
    return {
      label: t('pay.debtRemains'),
      from: s.clientDebt,
      to: s.clientDebt - delta.value,
      over: false,
    };
  }
  const row = s.rows.find((r) => r.workerId === workerId.value);
  if (!row || !workerId.value) return null;
  const name = data.workerById.get(workerId.value)?.name ?? '';
  if (row.remaining !== null) {
    return {
      label: t('pay.remainsFor', { name }),
      from: row.remaining,
      to: row.remaining - delta.value,
      // Hisobidan ko‘p berilyapti — qizil ogohlantirish
      over: delta.value > 0 && row.remaining - delta.value < 0,
    };
  }
  return { label: t('money.received'), from: row.paid, to: row.paid + delta.value, over: false };
});

const workerMissing = computed(() => direction.value === 'out' && !workerId.value);
const amountMissing = computed(() => !((amount.value ?? 0) > 0));

function money(): Money {
  return currency.value === 'USD'
    ? {
        amount: roundMoney(amount.value ?? 0, 'USD'),
        currency: 'USD',
        rateToUzs: rate.value,
        rateSource: rateSource.value,
      }
    : { amount: amount.value ?? 0, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' };
}

async function save() {
  if (saving.value) return;
  tried.value = true;
  if (workerMissing.value) return fail(t('pay.pickWorker'));
  if (amountMissing.value) {
    return fail(t('pay.needAmount'), document.getElementById('pay-amount'));
  }
  saving.value = true;
  const target = direction.value === 'out' ? (workerId.value ?? undefined) : undefined;
  const ok = props.editing
    ? await data.updatePayment({
        ...props.editing,
        workerId: target,
        money: money(),
        paidAt: paidAt.value,
      })
    : await data.addPayment({
        objectId: props.site.id,
        workerId: target,
        direction: direction.value,
        money: money(),
        paidAt: paidAt.value,
      });
  saving.value = false;
  if (ok) {
    telegram.notify('success');
    ui.toast(t('pay.saved'), 'ok');
    open.value = false;
  }
}

async function remove() {
  if (!props.editing || saving.value) return;
  saving.value = true;
  const ok = await data.deletePayment(props.editing.id);
  saving.value = false;
  if (ok) {
    ui.toast(t('money.deleted'));
    open.value = false;
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" :closable="true">
    <template #header>
      <h2 v-if="editing" class="min-w-0 flex-1 truncate text-22 leading-tight font-extrabold">
        {{ t('pay.editTitle') }}
      </h2>
      <div v-else class="flex min-w-0 flex-1 items-center gap-1 rounded-[16px] bg-bg p-1">
        <button
          v-for="d in ['out', 'in'] as const"
          :key="d"
          type="button"
          class="h-[48px] min-w-0 flex-1 truncate rounded-[12px] px-1 text-16 tracking-tight font-bold"
          :class="direction === d ? 'bg-ink text-on-ink' : 'text-muted'"
          :aria-pressed="direction === d"
          @click="direction = d"
        >
          {{ d === 'out' ? t('pay.toWorker') : t('pay.fromClient') }}
        </button>
      </div>
    </template>

    <div class="flex flex-col gap-4 pb-2">
      <div v-if="direction === 'out'">
        <div class="flex flex-wrap gap-2">
          <Chip
            v-for="m in members"
            :key="m.workerId"
            :selected="workerId === m.workerId"
            @click="workerId = m.workerId"
          >
            {{ data.workerById.get(m.workerId)?.name }}
          </Chip>
        </div>
        <FieldError v-if="tried && workerMissing" class="!mt-2" :text="t('pay.pickWorker')" />
      </div>
      <div
        v-else-if="settlement?.clientDebt !== null && settlement?.clientDebt !== undefined"
        class="flex items-center justify-between rounded-[14px] bg-bg px-4 py-3"
      >
        <span class="text-17 font-semibold text-muted">{{ t('pay.clientDebt') }}</span>
        <span class="text-19 font-bold">{{ f.money(settlement.clientDebt) }}</span>
      </div>

      <div
        class="flex items-center gap-2 rounded-[16px] border-2 border-accent bg-surface py-2 pr-2 pl-4"
      >
        <NumberInput
          id="pay-amount"
          v-model="amount"
          :decimals="currency === 'USD'"
          :label="t('pay.amount')"
          input-class="min-w-0 flex-1 bg-transparent text-30 font-extrabold outline-none placeholder:text-line-strong"
        />
        <CurrencySwitch v-model="currency" />
      </div>
      <FieldError v-if="tried && amountMissing" class="!-mt-2" :text="t('pay.needAmount')" />

      <div class="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
        <button
          v-for="q in quick"
          :key="q.n"
          type="button"
          class="h-[48px] rounded-[12px] border border-line-strong bg-bg text-16 font-semibold active:scale-[0.97]"
          @click="add(q.n)"
        >
          {{ q.label }}
        </button>
        <button
          type="button"
          class="h-[48px] w-[52px] rounded-[12px] border border-line-strong bg-bg text-17 font-bold"
          aria-label="C"
          @click="amount = null"
        >
          C
        </button>
      </div>

      <FxRow
        v-if="currency === 'USD'"
        v-model:rate="rate"
        v-model:source="rateSource"
        :usd-amount="amount ?? 0"
      />

      <div class="flex items-center justify-between gap-3 px-1">
        <span v-if="preview" class="text-16 font-semibold text-muted">
          {{ preview.label }}
        </span>
        <span v-if="preview" class="text-18 font-bold whitespace-nowrap tabular-nums">
          {{ f.money(preview.from) }} →
          <span :class="{ 'text-bad': preview.over }">{{ f.money(preview.to) }}</span>
        </span>
      </div>
      <p v-if="preview?.over" role="alert" class="-mt-2 px-1 text-15 font-semibold text-bad">
        {{ t('pay.overWarn', { v: f.money(-preview.to) }) }}
      </p>

      <div class="flex items-center gap-3">
        <DateField v-model="paidAt" variant="link" :max="data.today" :label="t('common.today')">
          <span
            class="inline-flex h-[44px] items-center rounded-[10px] px-2 text-16 font-semibold text-muted underline decoration-dotted underline-offset-4"
          >
            {{ paidAt === data.today ? t('common.today') : f.dmy(paidAt) }}
          </span>
        </DateField>
        <BigButton :disabled="saving" class="flex-1" @click="save">
          <Check :size="24" :stroke-width="2.75" />{{ t('common.save') }}
        </BigButton>
      </div>
      <BigButton v-if="editing" variant="secondary" size="md" :disabled="saving" @click="remove">
        <Trash2 :size="20" :stroke-width="2.25" />{{ t('common.delete') }}
      </BigButton>
    </div>
  </BottomSheet>
</template>
