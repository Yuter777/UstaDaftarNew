<script setup lang="ts">
import { computed } from 'vue';
import type { PayType } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';

const props = defineProps<{ payType: PayType; value: number; disabled?: boolean }>();
defineEmits<{ click: [] }>();
const { t } = useI18n();
const f = useFmt();

const text = computed(() => {
  const v = props.payType === 'percent' ? String(props.value) : f.money(props.value);
  return t(`payType.chip.${props.payType}`, { v });
});
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    class="h-[48px] shrink-0 rounded-[12px] border border-line-strong bg-bg px-3.5 text-[16px] font-semibold whitespace-nowrap active:scale-[0.97] disabled:opacity-50"
    @click.stop="$emit('click')"
  >
    {{ text }}
  </button>
</template>
