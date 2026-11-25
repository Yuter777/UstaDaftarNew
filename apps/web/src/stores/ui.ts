import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'ok';
}

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<Toast[]>([]);
  let seq = 0;

  function toast(text: string, kind: Toast['kind'] = 'info', ms = 2600): void {
    const id = ++seq;
    toasts.value.push({ id, text, kind });
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id);
    }, ms);
  }

  return { toasts, toast };
});
