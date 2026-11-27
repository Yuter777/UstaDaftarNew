<script setup lang="ts">
import { ref } from 'vue';
import type { RateSource } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useFxStore } from '@/stores/fx';
import NumberInput from './NumberInput.vue';

const props = defineProps<{ usdAmount: number }>();
const rate = defineModel<number>('rate', { required: true });
const source = defineModel<RateSource>('source', { required: true });
const { t } = useI18n();
const f = useFmt();
const fx = useFxStore();

const editing = ref(false);
const draft = ref<number | null>(null);

function startEdit() {
  draft.value = rate.value;
  editing.value = true;
}

function apply() {
  if (draft.value && draft.value > 0) {
    rate.value = draft.value;
    source.value = 'manual';
  }
  editing.value = false;
}
</script>

<template>
  <div class="rounded-[14px] bg-bg px-4 py-3">
    <div v-if="!editing" class="flex items-center gap-3">
      <div class="min-w-0 flex-1">
        <p class="text-[17px] font-bold">1 $ = {{ f.money(rate) }} {{ t('common.som') }}</p>
        <p
          v-if="source !== 'manual' && fx.stale"
          class="text-[14px] font-semibold text-accent-text"
        >
          {{ t('fx.stale') }}
        </p>
        <p class="text-[14px] text-muted">
          {{ source === 'manual' ? t('fx.manual') : t('fx.cbuToday') }}
          <template v-if="props.usdAmount > 0">
            ·
            <span class="whitespace-nowrap"
              >= {{ f.money(props.usdAmount * rate) }} {{ t('common.som') }}</span
            >
          </template>
        </p>
      </div>
      <button
        type="button"
        class="h-[44px] rounded-[10px] border border-line-strong bg-surface px-3 text-[15px] font-semibold"
        @click="startEdit"
      >
        {{ t('fx.change') }}
      </button>
    </div>
    <div v-else class="flex items-center gap-2">
      <span class="text-[17px] font-bold whitespace-nowrap">1 $ =</span>
      <NumberInput v-model="draft" input-class="field !min-h-[44px]" :label="t('fx.rate')" />
      <button
        type="button"
        class="h-[44px] shrink-0 rounded-[10px] bg-ink px-4 text-[15px] font-bold text-white"
        @click="apply"
      >
        OK
      </button>
    </div>
  </div>
</template>
