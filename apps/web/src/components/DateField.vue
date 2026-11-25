<script setup lang="ts">
import { computed } from 'vue';
import { Calendar } from 'lucide-vue-next';
import { useFmt } from '@/composables/useFmt';

const props = withDefaults(
  defineProps<{ min?: string; max?: string; variant?: 'field' | 'link'; label?: string }>(),
  { variant: 'field' },
);
const model = defineModel<string>({ required: true });
const f = useFmt();
const text = computed(() => (model.value ? f.dmy(model.value) : ''));

function onChange(e: Event) {
  const v = (e.target as HTMLInputElement).value;
  if (v) model.value = v;
}

function openPicker(e: Event) {
  const input = e.currentTarget as HTMLInputElement;
  try {
    input.showPicker?.();
  } catch {
    /* ba'zi brauzerlarda yo‘q */
  }
}
</script>

<template>
  <label
    class="relative block"
    :class="variant === 'field' ? 'field flex items-center justify-between' : 'inline-flex'"
  >
    <span v-if="variant === 'field'" class="text-[18px] font-medium">{{ text }}</span>
    <slot v-else :text="text" />
    <Calendar v-if="variant === 'field'" :size="24" :stroke-width="2" class="text-muted" />
    <input
      type="date"
      class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      :value="model"
      :min="props.min"
      :max="props.max"
      :aria-label="label"
      @change="onChange"
      @click="openPicker"
    />
  </label>
</template>
