<script setup lang="ts">
withDefaults(defineProps<{ selected?: boolean; disabled?: boolean }>(), {
  selected: false,
  disabled: false,
});
defineEmits<{ click: [MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    :aria-pressed="selected"
    class="inline-flex h-[44px] items-center gap-1.5 rounded-full border px-5 text-[17px] font-semibold whitespace-nowrap transition-colors active:scale-[0.97] disabled:opacity-40"
    :class="selected ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface text-ink'"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>
