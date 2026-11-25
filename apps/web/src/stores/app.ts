import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useAppStore = defineStore('app', () => {
  const dataSource = ref<'mock' | 'supabase'>(import.meta.env.VITE_DATA_SOURCE ?? 'mock');
  return { dataSource };
});
