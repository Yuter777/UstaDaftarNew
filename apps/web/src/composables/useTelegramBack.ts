import { onBeforeUnmount, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { telegram } from '@/lib/telegram';

/** Telegram ichida tizimning "orqaga" tugmasini ko‘rsatadi */
export function useTelegramBack(to?: string | (() => void)) {
  const router = useRouter();
  const go = () => {
    if (typeof to === 'function') to();
    else if (to) router.push(to);
    else if (window.history.state?.back) router.back();
    else router.push('/');
  };
  onMounted(() => telegram.showBack(go));
  onBeforeUnmount(() => telegram.hideBack());
  return go;
}
