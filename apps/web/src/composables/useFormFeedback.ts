import { telegram } from '@/lib/telegram';
import { useUiStore } from '@/stores/ui';

/**
 * Forma to‘liq to‘ldirilmay yuborilsa — jim turmaslik kerak (Google formalaridagidek):
 * telefon tebranadi, tepada qizil xabar chiqadi va xato maydonga olib boradi.
 */
export function useFormFeedback() {
  const ui = useUiStore();

  return function fail(message: string, target?: HTMLElement | null): void {
    telegram.notify('error');
    // Ketma-ket bosilsa bir xil xabar ustma-ust chiqmasin
    if (!ui.toasts.some((x) => x.text === message)) ui.toast(message, 'error');
    if (!target) return;
    // Fokus shu bosish ichida berilsa, telefonda klaviatura ham ochiladi
    if (target instanceof HTMLInputElement) target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}
