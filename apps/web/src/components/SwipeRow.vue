<script setup lang="ts">
import { ref } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';

/** Chapga surib o‘chirish */
defineEmits<{ remove: [] }>();
const { t } = useI18n();

const W = 88;
const x = ref(0);
const dragging = ref(false);
let startX = 0;
let startY = 0;
let base = 0;
let locked: 'h' | 'v' | null = null;

function down(e: PointerEvent) {
  startX = e.clientX;
  startY = e.clientY;
  base = x.value;
  locked = null;
  dragging.value = true;
}

function move(e: PointerEvent) {
  if (!dragging.value) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  if (!locked) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    locked = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    if (locked === 'h') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  if (locked !== 'h') return;
  x.value = Math.min(0, Math.max(-W * 1.3, base + dx));
}

function up() {
  if (!dragging.value) return;
  dragging.value = false;
  x.value = x.value < -W / 2 ? -W : 0;
}

function close() {
  x.value = 0;
}
defineExpose({ close });
</script>

<template>
  <div class="relative overflow-hidden rounded-[14px] bg-accent-text">
    <button
      type="button"
      class="absolute inset-y-0 right-0 flex items-center justify-center text-white"
      :style="{ width: `${W}px` }"
      :aria-label="t('common.delete')"
      :tabindex="x < 0 ? 0 : -1"
      @click="$emit('remove')"
    >
      <Trash2 :size="24" :stroke-width="2.25" />
    </button>
    <div
      class="relative bg-surface"
      :class="dragging ? '' : 'transition-transform duration-200'"
      :style="{ transform: `translateX(${x}px)`, touchAction: 'pan-y' }"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <slot />
    </div>
  </div>
</template>
