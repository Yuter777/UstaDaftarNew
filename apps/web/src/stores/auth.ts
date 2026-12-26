import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import { getRepo, type AuthProvider, type Session, type SignInOptions } from '@/data';
import { useSettingsStore } from './settings';

export const useAuthStore = defineStore('auth', () => {
  const repo = getRepo();
  const settings = useSettingsStore();
  const session = ref<Session | null>(null);
  const ready = ref(false);

  /**
   * Til profil bilan bir xil bo‘lsin (bot va eslatmalar shu tilda yozadi):
   * qurilmada til tanlanmagan bo‘lsa — profil tilini olamiz, farq qilsa — profilga yozamiz.
   */
  function syncLang(s: Session | null) {
    if (!s) return;
    settings.adopt(s.lang);
    if (s.lang === settings.locale) return;
    s.lang = settings.locale;
    repo.saveLang(settings.locale).catch(() => {
      /* keyingi ochilishda qayta yoziladi */
    });
  }
  watch(
    () => settings.locale,
    () => syncLang(session.value),
  );

  async function init(): Promise<void> {
    if (ready.value) return;
    try {
      session.value = await repo.getSession();
      syncLang(session.value);
    } catch {
      // internet yo‘q yoki kirish xatosi — Kirish sahifasida qayta urinish mumkin
      session.value = null;
    } finally {
      ready.value = true;
    }
  }

  async function signIn(provider: AuthProvider, opts?: SignInOptions): Promise<void> {
    session.value = await repo.signIn(provider, opts);
    syncLang(session.value);
  }

  /** Serverga hali yetib bormagan o‘zgarishlar soni (avval yuborib ko‘riladi) */
  const unsent = async (): Promise<number> => (await repo.flushPending?.()) ?? 0;

  async function signOut(): Promise<void> {
    await repo.signOut();
    session.value = null;
  }

  async function linkGoogle(): Promise<void> {
    session.value = await repo.linkGoogle();
    syncLang(session.value);
  }

  return { session, ready, init, signIn, signOut, unsent, linkGoogle };
});
