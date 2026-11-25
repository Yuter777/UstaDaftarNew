import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getRepo, type AuthProvider, type Session } from '@/data';

export const useAuthStore = defineStore('auth', () => {
  const repo = getRepo();
  const session = ref<Session | null>(null);
  const ready = ref(false);

  async function init(): Promise<void> {
    if (ready.value) return;
    try {
      session.value = await repo.getSession();
    } finally {
      ready.value = true;
    }
  }

  async function signIn(provider: AuthProvider): Promise<void> {
    session.value = await repo.signIn(provider);
  }

  async function signOut(): Promise<void> {
    await repo.signOut();
    session.value = null;
  }

  async function linkGoogle(): Promise<void> {
    session.value = await repo.linkGoogle();
  }

  return { session, ready, init, signIn, signOut, linkGoogle };
});
