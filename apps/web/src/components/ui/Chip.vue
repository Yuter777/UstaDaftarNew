<script setup lang="ts">
withDefaults(
  defineProps<{
    selected?: boolean;
    disabled?: boolean;
    /** Qatorni teng bo‘lib to‘ldiradi (filtr), sig‘masa matn qisqaradi — scroll bo‘lmaydi */
    fill?: boolean;
  }>(),
  { selected: false, disabled: false, fill: false },
);
defineEmits<{ click: [MouseEvent] }>();
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    :aria-pressed="selected"
    class="inline-flex h-[44px] max-w-full items-center rounded-full border font-semibold whitespace-nowrap transition-colors active:scale-[0.97] disabled:opacity-40"
    :class="[
      selected ? 'border-ink bg-ink text-on-ink' : 'border-line-strong bg-surface text-ink',
      fill ? 'min-w-0 flex-1 justify-center gap-1 px-1.5 text-15' : 'gap-1.5 px-4 text-17',
    ]"
    @click="$emit('click', $event)"
  >
    <slot />
  </button>
</template>
