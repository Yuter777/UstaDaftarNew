import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { shareLink, sharedUrl } from '@/lib/share';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';

export function useShareWorker() {
  const { t } = useI18n();
  const data = useDataStore();
  const ui = useUiStore();
  const busy = ref(false);

  async function share(workerId: string) {
    if (busy.value) return;
    busy.value = true;
    try {
      const token = await data.shareToken(workerId);
      if (!token) return;
      const name = data.workerById.get(workerId)?.name ?? '';
      const res = await shareLink(sharedUrl(token), t('person.shareText', { name }));
      if (res === 'copied') ui.toast(t('person.copied'), 'ok');
      if (res === 'failed') ui.toast(sharedUrl(token));
    } finally {
      busy.value = false;
    }
  }

  return { share, busy };
}
