import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getRepo, type SharedView } from '@/data';

/** Ulashilgan link (ommaviy, faqat ko‘rish) */
export const useSharedStore = defineStore('shared', () => {
  const view = ref<SharedView | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'invalid' | 'error'>('idle');

  async function load(token: string): Promise<void> {
    status.value = 'loading';
    try {
      view.value = await getRepo().getSharedView(token);
      status.value = view.value ? 'ready' : 'invalid';
    } catch {
      status.value = 'error';
    }
  }

  return { view, status, load };
});
