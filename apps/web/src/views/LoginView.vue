<script setup lang="ts">
import { paths } from '@/router/paths';
import { onMounted, ref } from 'vue';
import { Send } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { dataSource, type AuthProvider } from '@/data';
import { telegram } from '@/lib/telegram';
import { googleEnabled, loadAuthProviders } from '@/lib/authProviders';
import { AuthCancelledError, preloadTelegramWidget } from '@/lib/telegramLogin';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import BigButton from '@/components/ui/BigButton.vue';
import LangSwitch from '@/components/LangSwitch.vue';

const { t } = useI18n();
const auth = useAuthStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const busy = ref(false);

function next() {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/';
}

onMounted(async () => {
  // Oddiy brauzerda Telegram popup darhol ochilishi uchun skript oldindan yuklanadi
  if (dataSource === 'supabase' && !telegram.isInside) preloadTelegramWidget().catch(() => {});
  loadAuthProviders();
  await auth.init();
  if (auth.session) router.replace(next());
});

async function signIn(p: AuthProvider) {
  if (busy.value) return;
  busy.value = true;
  try {
    await auth.signIn(p);
    router.replace(next());
  } catch (e) {
    if (e instanceof AuthCancelledError) return;
    ui.toast(t(navigator.onLine ? 'errors.authFailed' : 'errors.offline'), 'error');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main class="page page-narrow flex flex-col justify-center pb-10">
    <div class="flex flex-col items-center text-center sm:mx-auto sm:w-full sm:max-w-[440px]">
      <img src="/favicon.svg" alt="" width="84" height="84" class="rounded-[22px]" />
      <h1 class="mt-5 text-34 font-extrabold tracking-tight">{{ t('app.name') }}</h1>
      <p class="mt-1 text-17 text-muted">{{ t('login.tagline') }}</p>
      <LangSwitch class="mt-6" />
    </div>
    <div class="mt-8 flex flex-col gap-3 sm:mx-auto sm:w-full sm:max-w-[440px]">
      <BigButton :disabled="busy" @click="signIn('telegram')">
        <Send :size="22" :stroke-width="2.25" />{{ t('login.telegram') }}
      </BigButton>
      <BigButton
        v-if="googleEnabled"
        variant="secondary"
        :disabled="busy"
        @click="signIn('google')"
      >
        <span class="text-20 font-extrabold">G</span>{{ t('login.google') }}
      </BigButton>
      <a
        :href="paths.privacy"
        class="mx-auto mt-2 inline-flex min-h-[44px] items-center px-3 text-15 text-muted underline underline-offset-4"
        >{{ t('login.privacy') }}</a
      >
    </div>
  </main>
</template>
