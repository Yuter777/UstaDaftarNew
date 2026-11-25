<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check } from 'lucide-vue-next';
import { roundMoney, type Currency, type RateSource, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { telegram } from '@/lib/telegram';
import { useDataStore } from '@/stores/data';
import { useFxStore } from '@/stores/fx';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Chip from '@/components/ui/Chip.vue';
import NumberInput from '@/components/NumberInput.vue';
import CurrencySwitch from '@/components/CurrencySwitch.vue';
import FxRow from '@/components/FxRow.vue';
import DateField from '@/components/DateField.vue';

const props = defineProps<{
  site: Site;
  initialDirection: 'out' | 'in';
  initialWorkerId?: string | null;
}>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const fx = useFxStore();
const ui = useUiStore();

const direction = ref<'out' | 'in'>('out');
const workerId = ref<string | null>(null);
const amount = ref<number | null>(null);
const currency = ref<Currency>('UZS');
const rate = ref(fx.rate);
const rateSource = ref<RateSource>('cbu');
const paidAt = ref(data.today);
const saving = ref(false);
const tried = ref(false);

watch(open, async (v) => {
  if (!v) return;
  direction.value = props.initialDirection;
  workerId.value = props.initialWorkerId ?? null;
  amount.value = null;
  currency.value = 'UZS';
  paidAt.value = data.today;
  rateSource.value = 'cbu';
  tried.value = false;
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
  amount.value = null;
});

const preview = computed(() => {
  const s = settlement.value;
  if (!s) return null;
  if (direction.value === 'in') {
    if (s.clientDebt === null) return null;
    return {
      label: t('pay.debtRemains'),
      from: s.clientDebt,
      to: s.clientDebt - amountUzs.value,
    };
  }
  const row = s.rows.find((r) => r.workerId === workerId.value);
  if (!row || !workerId.value) return null;
  const name = data.workerById.get(workerId.value)?.name ?? '';
  if (row.remaining !== null) {
    return {
      label: t('pay.remainsFor', { name }),
      from: row.remaining,
      to: row.remaining - amountUzs.value,
    };
  }
  return { label: t('money.received'), from: row.paid, to: row.paid + amountUzs.value };
});

const valid = computed(
  () => (amount.value ?? 0) > 0 && (direction.value === 'in' || Boolean(workerId.value)),
);

async function save() {
  tried.value = true;
  if (!valid.value || saving.value) return;
  saving.value = true;
  const ok = await data.addPayment({
    objectId: props.site.id,
    workerId: direction.value === 'out' ? (workerId.value ?? undefined) : undefined,
    direction: direction.value,
    money:
      currency.value === 'USD'
        ? {
            amount: roundMoney(amount.value ?? 0, 'USD'),
            currency: 'USD',
            rateToUzs: rate.value,
            rateSource: rateSource.value,
          }
        : { amount: amount.value ?? 0, currency: 'UZS', rateToUzs: 1, rateSource: 'cbu' },
    paidAt: paidAt.value,
  });
  saving.value = false;
  if (ok) {
    telegram.notify('success');
    ui.toast(t('pay.saved'), 'ok');
    open.value = false;
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" :closable="true">
    <template #header>
      <div class="flex min-w-0 flex-1 items-center gap-1 rounded-[16px] bg-bg p-1">
        <button
          v-for="d in ['out', 'in'] as const"
          :key="d"
          type="button"
          class="h-[48px] min-w-0 flex-1 truncate rounded-[12px] px-1 text-[16px] tracking-tight max-[380px]:text-[14px] font-bold"
          :class="direction === d ? 'bg-ink text-white' : 'text-muted'"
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
        <p v-if="tried && !workerId" class="mt-2 text-[15px] font-semibold text-accent-text">
          {{ t('pay.pickWorker') }}
        </p>
      </div>
      <div
        v-else-if="settlement?.clientDebt !== null && settlement?.clientDebt !== undefined"
        class="flex items-center justify-between rounded-[14px] bg-bg px-4 py-3"
      >
        <span class="text-[17px] font-semibold text-muted">{{ t('pay.clientDebt') }}</span>
        <span class="text-[19px] font-bold">{{ f.money(settlement.clientDebt) }}</span>
      </div>

      <div
        class="flex items-center gap-2 rounded-[16px] border-2 border-accent bg-surface py-2 pr-2 pl-4"
      >
        <NumberInput
          v-model="amount"
          :decimals="currency === 'USD'"
          :label="t('pay.amount')"
          input-class="min-w-0 flex-1 bg-transparent text-[30px] font-extrabold outline-none placeholder:text-line-strong"
        />
        <CurrencySwitch v-model="currency" />
      </div>

      <div class="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
        <button
          v-for="q in quick"
          :key="q.n"
          type="button"
          class="h-[48px] rounded-[12px] border border-line-strong bg-bg text-[16px] font-semibold active:scale-[0.97]"
          @click="add(q.n)"
        >
          {{ q.label }}
        </button>
        <button
          type="button"
          class="h-[48px] w-[52px] rounded-[12px] border border-line-strong bg-bg text-[17px] font-bold"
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
        <span v-if="preview" class="text-[16px] font-semibold text-muted">
          {{ preview.label }}
        </span>
        <span v-if="preview" class="text-[18px] font-bold whitespace-nowrap tabular-nums">
          {{ f.money(preview.from) }} → {{ f.money(preview.to) }}
        </span>
      </div>

      <div class="flex items-center gap-3">
        <DateField v-model="paidAt" variant="link" :max="data.today" :label="t('common.today')">
          <span
            class="inline-flex h-[44px] items-center rounded-[10px] px-2 text-[16px] font-semibold text-muted underline decoration-dotted underline-offset-4"
          >
            {{ paidAt === data.today ? t('common.today') : f.dmy(paidAt) }}
          </span>
        </DateField>
        <BigButton :disabled="saving" class="flex-1" @click="save">
          <Check :size="24" :stroke-width="2.75" />{{ t('common.save') }}
        </BigButton>
      </div>
    </div>
  </BottomSheet>
</template>
