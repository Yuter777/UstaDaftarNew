<script setup lang="ts">
import { computed } from 'vue';
import { ChevronRight, Plus, Send } from 'lucide-vue-next';
import { toUzs, type Payment, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Tag from '@/components/ui/Tag.vue';
import SwipeRow from '@/components/SwipeRow.vue';

/**
 * To‘lovlar ro‘yxati: odamga berilganlar (`workerId`) yoki mijozdan olinganlar (`client`).
 * Qatorni bosish — o‘zgartirish, chapga surish — o‘chirish.
 */
const props = defineProps<{ site: Site; workerId: string | null; client?: boolean }>();
const emit = defineEmits<{
  /** Yangi to‘lov: odam ID’si yoki mijoz uchun null */
  pay: [string | null];
  edit: [Payment];
  editTotal: [];
}>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const { share } = useShareWorker();

const worker = computed(() =>
  !props.client && props.workerId ? data.workerById.get(props.workerId) : undefined,
);
const list = computed(() =>
  data
    .paymentsOf(props.site.id)
    .filter((p) =>
      props.client ? p.direction === 'in' : p.direction === 'out' && p.workerId === props.workerId,
    )
    .sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1)),
);
const settlement = computed(() => (props.client ? data.settlement(props.site.id) : null));

async function remove(id: string) {
  if (await data.deletePayment(id)) ui.toast(t('money.deleted'));
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="client ? t('money.clientHistory') : undefined">
    <template v-if="!client" #header>
      <div v-if="worker" class="flex min-w-0 flex-1 items-center gap-2">
        <h2 class="truncate text-22 font-extrabold">{{ worker.name }}</h2>
        <Tag :role="worker.roleTag" />
      </div>
    </template>

    <div class="pb-2">
      <!-- Mijoz: obyekt summasi va qarz — summani shu yerdan o‘zgartirish mumkin -->
      <button
        v-if="client"
        type="button"
        class="mb-4 flex min-h-[60px] w-full items-center gap-3 rounded-[14px] bg-bg px-4 py-2 text-left"
        @click="emit('editTotal')"
      >
        <span class="min-w-0 flex-1">
          <span class="block text-15 font-semibold text-muted">{{ t('money.totalTitle') }}</span>
          <span class="block text-19 font-bold tabular-nums">
            {{ settlement?.totalUzs != null ? f.money(settlement.totalUzs) : '—' }}
          </span>
        </span>
        <span class="text-16 font-semibold text-accent-text">{{ t('common.edit') }}</span>
        <ChevronRight :size="20" class="shrink-0 text-muted" />
      </button>

      <h3 class="mb-2 text-15 font-semibold text-muted">{{ t('money.history') }}</h3>
      <div v-if="list.length" class="flex flex-col gap-2">
        <SwipeRow v-for="p in list" :key="p.id" @remove="remove(p.id)" @tap="emit('edit', p)">
          <button
            type="button"
            class="flex h-[56px] w-full items-center gap-2 border border-line px-4 text-left text-17"
            :aria-label="`${t('common.edit')}: ${f.dmy(p.paidAt)}`"
          >
            <span class="flex-1 text-muted">{{ f.dmy(p.paidAt) }}</span>
            <span class="font-bold tabular-nums">
              <template v-if="p.money.currency === 'USD'">
                {{ f.money(p.money.amount, 'USD') }}
                <span class="font-medium text-muted">· {{ f.money(toUzs(p.money)) }}</span>
              </template>
              <template v-else>{{ f.money(p.money.amount) }}</template>
            </span>
            <ChevronRight :size="18" class="-mr-1 shrink-0 text-muted" />
          </button>
        </SwipeRow>
        <p class="mt-1 text-center text-14 text-muted">{{ t('money.editHint') }}</p>
      </div>
      <p v-else class="rounded-[14px] bg-bg py-6 text-center text-16 text-muted">
        {{ client ? t('money.noClientPayments') : t('money.noPayments') }}
      </p>

      <div class="mt-4 flex gap-3">
        <BigButton v-if="client || workerId" @click="emit('pay', client ? null : workerId)">
          <Plus :size="22" :stroke-width="2.5" />{{ t('money.addPayment') }}
        </BigButton>
        <button
          v-if="!client && workerId"
          type="button"
          class="flex h-[58px] w-[64px] shrink-0 items-center justify-center rounded-[16px] border border-line-strong"
          :aria-label="t('money.sendLink')"
          @click="share(workerId)"
        >
          <Send :size="24" :stroke-width="2" />
        </button>
      </div>
    </div>
  </BottomSheet>
</template>
