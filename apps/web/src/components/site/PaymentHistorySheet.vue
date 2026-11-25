<script setup lang="ts">
import { computed } from 'vue';
import { Plus, Send } from 'lucide-vue-next';
import { toUzs, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Tag from '@/components/ui/Tag.vue';
import SwipeRow from '@/components/SwipeRow.vue';

const props = defineProps<{ site: Site; workerId: string | null }>();
const emit = defineEmits<{ pay: [string] }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const { share } = useShareWorker();

const worker = computed(() => (props.workerId ? data.workerById.get(props.workerId) : undefined));
const list = computed(() =>
  data
    .paymentsOf(props.site.id)
    .filter((p) => p.direction === 'out' && p.workerId === props.workerId)
    .sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1)),
);

async function remove(id: string) {
  if (await data.deletePayment(id)) ui.toast(t('money.deleted'));
}
</script>

<template>
  <BottomSheet v-model:open="open">
    <template #header>
      <div v-if="worker" class="flex min-w-0 flex-1 items-center gap-2">
        <h2 class="truncate text-[22px] font-extrabold">{{ worker.name }}</h2>
        <Tag :role="worker.roleTag" />
      </div>
    </template>

    <div class="pb-2">
      <h3 class="mb-2 text-[15px] font-semibold text-muted">{{ t('money.history') }}</h3>
      <div v-if="list.length" class="flex flex-col gap-2">
        <SwipeRow v-for="p in list" :key="p.id" @remove="remove(p.id)">
          <div
            class="flex h-[56px] items-center justify-between border border-line px-4 text-[17px]"
          >
            <span class="text-muted">{{ f.dmy(p.paidAt) }}</span>
            <span class="font-bold tabular-nums">
              <template v-if="p.money.currency === 'USD'">
                {{ f.money(p.money.amount, 'USD') }}
                <span class="font-medium text-muted">· {{ f.money(toUzs(p.money)) }}</span>
              </template>
              <template v-else>{{ f.money(p.money.amount) }}</template>
            </span>
          </div>
        </SwipeRow>
        <p class="mt-1 text-center text-[14px] text-muted">{{ t('money.swipeHint') }}</p>
      </div>
      <p v-else class="rounded-[14px] bg-bg py-6 text-center text-[16px] text-muted">
        {{ t('money.noPayments') }}
      </p>

      <div class="mt-4 flex gap-3">
        <BigButton v-if="workerId" @click="emit('pay', workerId)">
          <Plus :size="22" :stroke-width="2.5" />{{ t('money.addPayment') }}
        </BigButton>
        <button
          v-if="workerId"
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
