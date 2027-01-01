import { computed, ref, watch } from 'vue';
import { useDataStore } from '@/stores/data';

/**
 * Eski tugagan obyektlar davomati ilova ochilganda yuklanmaydi (trafik tejaladi) —
 * uni ko‘rsatadigan sahifa shu composable bilan so‘raydi.
 */
export function useSiteAttendance(siteIds: () => readonly string[]) {
  const data = useDataStore();
  const failed = ref(false);
  const ready = computed(
    () => data.status === 'ready' && siteIds().every((id) => data.hasAttendance(id)),
  );

  async function fetch() {
    if (data.status !== 'ready' || ready.value) return;
    failed.value = !(await data.ensureAttendance(siteIds()));
  }

  watch([() => data.status, () => siteIds().join(), ready], () => void fetch(), {
    immediate: true,
  });

  return {
    ready,
    failed,
    retry() {
      failed.value = false;
      void fetch();
    },
  };
}
