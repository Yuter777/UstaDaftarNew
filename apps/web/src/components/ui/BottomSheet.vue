<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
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

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.closable) close();
}

watch(
  open,
  (v) => {
    document.body.style.overflow = v ? 'hidden' : '';
    if (v) window.addEventListener('keydown', onKey);
    else window.removeEventListener('keydown', onKey);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKey);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="fixed inset-0 z-40 bg-black/45" @click="closable && close()" />
    </Transition>
    <Transition name="sheet">
      <div
        v-if="open"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="safe-bottom fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[26px] bg-surface px-5 pt-3"
      >
        <div class="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line-strong" />
        <div v-if="title || $slots.header" class="mb-4 flex items-center gap-3">
          <slot name="header">
            <h2 class="flex-1 text-[22px] leading-tight font-extrabold">{{ title }}</h2>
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
</style>
