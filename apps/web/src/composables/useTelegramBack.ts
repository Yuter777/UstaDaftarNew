import { onBeforeUnmount, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { clearBack, setBack } from '@/lib/native';
import { telegram } from '@/lib/telegram';

/** Telegram ichida tizimning "orqaga" tugmasini ko‘rsatadi; Android ilovada — telefon tugmasi */
export function useTelegramBack(to?: string | (() => void)) {
  const router = useRouter();
  const go = () => {
    if (typeof to === 'function') to();
    else if (to) router.push(to);
    else if (window.history.state?.back) router.back();
    else router.push('/');
  };
  onMounted(() => {
    telegram.showBack(go);
    setBack(go);
  });
  onBeforeUnmount(() => {
    telegram.hideBack();
    clearBack(go);
  });
  return go;
}
