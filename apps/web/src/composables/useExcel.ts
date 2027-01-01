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

  /** Eski tugagan obyektlar davomati oldindan yuklanmagan — eksportdan oldin olinadi */
  async function needAttendance(siteIds: readonly string[]) {
    if (!(await data.ensureAttendance(siteIds))) throw new Error('attendance');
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
        await needAttendance([siteId]);
        await exportSiteEstimate(tt, snapshot(), siteId, data.today);
      }),
    month: (month: string) =>
      run(async () => {
        const { exportMonthlyReport, sitesInMonth } = await import('@/lib/excel');
        await needAttendance(sitesInMonth(data.sites, month).map((s) => s.id));
        await exportMonthlyReport(tt, snapshot(), month, f.monthYear(month));
      }),
  };
}
