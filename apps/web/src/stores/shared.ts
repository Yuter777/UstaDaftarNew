import { defineStore } from 'pinia';
import { ref } from 'vue';
import { formatName } from '@usta/core';
import { getRepo, type SharedView } from '@/data';

/** Ulashilgan link (ommaviy, faqat ko‘rish) */
export const useSharedStore = defineStore('shared', () => {
  const view = ref<SharedView | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'invalid' | 'error'>('idle');

  async function load(token: string): Promise<void> {
    status.value = 'loading';
    try {
      const v = await getRepo().getSharedView(token);
      view.value = v ? { ...v, worker: { ...v.worker, name: formatName(v.worker.name) } } : null;
      status.value = view.value ? 'ready' : 'invalid';
    } catch {
      status.value = 'error';
    }
  }

  return { view, status, load };
});
