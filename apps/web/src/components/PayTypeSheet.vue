<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { PayType } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import BottomSheet from './ui/BottomSheet.vue';
import BigButton from './ui/BigButton.vue';
import NumberInput from './NumberInput.vue';

const props = defineProps<{ name: string; payType: PayType; value: number }>();
const emit = defineEmits<{ save: [{ payType: PayType; value: number }] }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();

const type = ref<PayType>(props.payType);
const val = ref<number | null>(props.value || null);

watch(open, (v) => {
  if (v) {
    type.value = props.payType;
    val.value = props.value || null;
  }
});

function pick(p: PayType) {
  if (p !== type.value) val.value = null;
  type.value = p;
}

const valid = computed(() => type.value === 'piece' || (val.value ?? 0) > 0);

function save() {
  if (!valid.value) return;
  emit('save', { payType: type.value, value: type.value === 'piece' ? 0 : (val.value ?? 0) });
  open.value = false;
}

const hint = (p: PayType) => {
  if (p === type.value && val.value) {
    return p === 'percent'
      ? `${val.value}%`
      : p === 'daily'
        ? `${f.money(val.value)} / ${t('common.day')}`
        : '';
  }
  return p === 'daily' ? t('payType.dailyHint') : p === 'percent' ? t('payType.percentHint') : '';
};
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('payType.question', { name })">
    <div class="flex flex-col gap-3">
      <button
        v-for="p in ['daily', 'percent'] as const"
        :key="p"
        type="button"
        class="flex h-[64px] items-center justify-between rounded-[16px] border-2 px-5 text-left"
        :class="type === p ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface'"
        :aria-pressed="type === p"
        @click="pick(p)"
      >
        <span class="text-[20px] font-bold">{{ t(`payType.${p}`) }}</span>
        <span
          class="text-[17px] font-semibold"
          :class="type === p ? 'text-accent-text' : 'text-muted'"
        >
          {{ hint(p) }}
        </span>
      </button>
    </div>

    <p class="mt-5 mb-2 text-[15px] font-semibold text-muted">{{ t('payType.other') }}</p>
    <div class="grid grid-cols-2 gap-3">
      <button
        v-for="p in ['monthly', 'piece'] as const"
        :key="p"
        type="button"
        class="h-[54px] rounded-[14px] border-2 text-[18px] font-bold"
        :class="type === p ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface'"
        :aria-pressed="type === p"
        @click="pick(p)"
      >
        {{ t(`payType.${p}`) }}
      </button>
    </div>

    <div class="mt-5">
      <template v-if="type === 'piece'">
        <p class="rounded-[12px] bg-bg px-4 py-3 text-[16px] text-muted">
          {{ t('payType.pieceHint') }}
        </p>
      </template>
      <template v-else>
        <label class="label">{{ t(`payType.${type}Label`) }}</label>
        <div class="relative">
          <NumberInput
            v-model="val"
            :decimals="type === 'percent'"
            :label="t(`payType.${type}Label`)"
          />
          <span
            class="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[17px] text-muted"
          >
            {{ type === 'percent' ? '%' : t('common.som') }}
          </span>
        </div>
      </template>
    </div>

    <div class="mt-5 mb-2">
      <BigButton :disabled="!valid" @click="save">{{ t('common.done') }}</BigButton>
    </div>
  </BottomSheet>
</template>
