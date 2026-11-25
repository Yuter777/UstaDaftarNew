<script setup lang="ts" generic="T extends string">
defineProps<{
  options: { value: T; label: string }[];
  size?: 'lg' | 'sm';
  /** qora tanlangan (Pul yozish sheet) */
  dark?: boolean;
}>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div
    role="tablist"
    class="flex gap-1 rounded-[16px] bg-chip p-1.5"
    :class="size === 'sm' ? 'rounded-[12px] p-1' : ''"
  >
    <button
      v-for="o in options"
      :key="o.value"
      role="tab"
      type="button"
      :aria-selected="model === o.value"
      class="min-w-0 flex-1 truncate rounded-[12px] px-2 font-semibold transition-colors"
      :class="[
        size === 'sm'
          ? 'h-[38px] rounded-[9px] text-[15px]'
          : 'h-[48px] text-[17px] max-[400px]:text-[15px]',
        model === o.value
          ? dark
            ? 'bg-ink text-white'
            : 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
          : 'text-muted',
      ]"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
