import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import { useFmt } from './useFmt';

export function useExcel() {
  const { t } = useI18n();
  const f = useFmt();
  const data = useDataStore();
  const ui = useUiStore();
  const busy = ref(false);

  const tt = (k: string, p?: Record<string, unknown>) => (p ? t(k, p) : t(k));

  function snapshot() {
    return {
      workers: data.workers,
      sites: data.sites,
      objectWorkers: data.objectWorkers,
      attendance: data.attendance,
      payments: data.payments,
    };
  }

  async function run(fn: () => Promise<void>) {
    if (busy.value) return;
    busy.value = true;
    try {
      await fn();
      ui.toast(t('excel.ready'), 'ok');
    } catch {
      ui.toast(t('excel.failed'), 'error');
    } finally {
      busy.value = false;
    }
  }

  return {
    busy,
    site: (siteId: string) =>
      run(async () => {
        const { exportSiteEstimate } = await import('@/lib/excel');
        await exportSiteEstimate(tt, snapshot(), siteId, data.today);
      }),
    month: (month: string) =>
      run(async () => {
        const { exportMonthlyReport } = await import('@/lib/excel');
        await exportMonthlyReport(tt, snapshot(), month, f.monthYear(month));
      }),
  };
}
