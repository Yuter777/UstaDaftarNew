<script lang="ts">
/** Ochiq oynalar soni: oyna ichidan yana oyna ochilsa, yangisi ustida turadi */
let openCount = 0;
</script>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';

const props = withDefaults(defineProps<{ title?: string; closable?: boolean }>(), {
  closable: true,
});
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();

function close() {
  open.value = false;
}

/** Shu oyna nechanchi bo‘lib ochilgan (0 — eng pastki) */
const depth = ref(0);
let counted = false;

function onKey(e: KeyboardEvent) {
  // Faqat eng ustidagi oyna Esc bilan yopiladi
  if (e.key === 'Escape' && props.closable && depth.value === openCount - 1) close();
}

function setOpen(v: boolean) {
  if (v === counted) return;
  counted = v;
  if (v) {
    depth.value = openCount++;
    window.addEventListener('keydown', onKey);
  } else {
    openCount = Math.max(0, openCount - 1);
    window.removeEventListener('keydown', onKey);
  }
  // Ichki oyna yopilganda tashqisi ochiq bo‘lsa — sahifa aylanmasin
  document.body.style.overflow = openCount > 0 ? 'hidden' : '';
}

watch(open, setOpen, { immediate: true });

onBeforeUnmount(() => setOpen(false));
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 bg-black/45"
        :style="{ zIndex: 40 + depth * 2 }"
        @click="closable && close()"
      />
    </Transition>
    <Transition name="sheet">
      <div
        v-if="open"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        :style="{ zIndex: 41 + depth * 2 }"
        class="sheet-panel safe-bottom fixed inset-x-0 bottom-0 mx-auto max-h-[calc(92dvh-var(--tg-top))] w-full max-w-[480px] overflow-y-auto rounded-t-[26px] bg-surface px-5 pt-3 sm:top-1/2 sm:bottom-auto sm:max-h-[86dvh] sm:w-[calc(100%-48px)] sm:max-w-[540px] sm:-translate-y-1/2 sm:rounded-[26px] sm:px-6 sm:pt-6 sm:pb-6 sm:shadow-[0_24px_64px_rgba(28,26,23,0.25)]"
      >
        <div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line-strong sm:hidden" />
        <div v-if="title || $slots.header" class="mb-4 flex items-center gap-3">
          <slot name="header">
            <h2 class="flex-1 text-22 leading-tight font-extrabold">{{ title }}</h2>
          </slot>
          <button
            v-if="closable"
            type="button"
            class="flex size-11 shrink-0 items-center justify-center rounded-full bg-bg"
            :aria-label="t('common.close')"
            @click="close"
          >
            <X :size="24" :stroke-width="2.25" />
          </button>
        </div>
        <slot />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.sheet-enter-active,
.sheet-leave-active {
  transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.sheet-enter-from,
.sheet-leave-to {
  transform: translateY(100%);
}
/* Planshet/desktop: pastdan chiquvchi panel o‘rniga markazdagi oyna */
@media (min-width: 640px) {
  .sheet-enter-active,
  .sheet-leave-active {
    transition:
      transform 0.2s ease,
      opacity 0.2s ease;
  }
  .sheet-enter-from,
  .sheet-leave-to {
    transform: scale(0.96);
    opacity: 0;
  }
}
</style>
