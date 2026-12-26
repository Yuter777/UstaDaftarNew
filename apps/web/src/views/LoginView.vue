<script setup lang="ts">
import { paths } from '@/router/paths';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Send } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import type { AuthProvider } from '@/data';
import { AuthCancelledError, BotLoginError } from '@/data/authErrors';
import { pendingBotLogin } from '@/data/supabaseAuth';
import { isNative, openTelegramApp } from '@/lib/native';
import { googleEnabled, loadAuthProviders } from '@/lib/authProviders';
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
/** Saytda Telegram bilan kirish: bot havolasi — tasdiqlash kutilmoqda */
const botUrl = ref<string | null>(null);
let waiting: AbortController | null = null;

function next() {
  const n = route.query.next;
  return typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/';
}

onMounted(async () => {
  loadAuthProviders();
  await auth.init();
  if (auth.session) router.replace(next());
  // Telegram’da tasdiqlayotganda Android ilovani yopgan bo‘lsa — kutish davom etadi
  else if (isNative && pendingBotLogin()) void signIn('telegram');
});

onBeforeUnmount(() => waiting?.abort());

function openTelegram(url: string) {
  if (isNative) {
    openTelegramApp(url).catch(() => ui.toast(t('errors.authFailed'), 'error'));
    return;
  }
  // Bosishdan keyin darhol ochishga urinamiz; brauzer bloklasa — panelda tugma bor
  window.open(url, '_blank', 'noopener');
}

function onBotLinkClick(e: MouseEvent) {
  if (!isNative || !botUrl.value) return;
  e.preventDefault();
  openTelegram(botUrl.value);
}

async function signIn(p: AuthProvider) {
  if (busy.value) return;
  busy.value = true;
  waiting = new AbortController();
  try {
    await auth.signIn(p, {
      signal: waiting.signal,
      onBotLink: (url, resumed) => {
        botUrl.value = url;
        if (!resumed) openTelegram(url);
      },
    });
    router.replace(next());
  } catch (e) {
    if (e instanceof AuthCancelledError) return;
    if (e instanceof BotLoginError) {
      ui.toast(t(e.reason === 'rejected' ? 'login.tgRejected' : 'login.tgExpired'), 'error');
    } else {
      ui.toast(t(navigator.onLine ? 'errors.authFailed' : 'errors.offline'), 'error');
    }
  } finally {
    busy.value = false;
    botUrl.value = null;
    waiting = null;
  }
}

function cancelWaiting() {
  waiting?.abort();
}
</script>

<template>
  <main class="page page-narrow flex flex-col justify-center pb-10">
    <div class="flex flex-col items-center text-center sm:mx-auto sm:w-full sm:max-w-[440px]">
      <img src="/favicon.svg" alt="" width="84" height="84" class="rounded-[22px]" />
      <h1 class="mt-5 text-34 font-extrabold tracking-tight">{{ t('app.name') }}</h1>
      <p class="mt-1 text-17 text-muted">{{ t('login.tagline') }}</p>
      <LangSwitch v-if="!botUrl" class="mt-6" />
    </div>

    <!-- Botda tasdiqlash kutilmoqda -->
    <section
      v-if="botUrl"
      class="card mt-8 flex flex-col items-center gap-4 p-5 text-center sm:mx-auto sm:w-full sm:max-w-[440px]"
      aria-live="polite"
    >
      <h2 class="text-22 font-extrabold">{{ t('login.tgWaitTitle') }}</h2>
      <ol class="flex w-full flex-col gap-2 text-left text-17">
        <li class="flex gap-3">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft-2 text-15 font-bold text-accent-text"
            >1</span
          >
          {{ t('login.tgStep1') }}
        </li>
        <li class="flex gap-3">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft-2 text-15 font-bold text-accent-text"
            >2</span
          >
          {{ t('login.tgStep2') }}
        </li>
      </ol>
      <a
        :href="botUrl"
        target="_blank"
        rel="noopener"
        class="inline-flex h-[58px] w-full items-center justify-center gap-2.5 rounded-[16px] bg-accent px-6 text-19 font-bold text-white select-none active:scale-[0.98]"
        @click="onBotLinkClick"
      >
        <Send :size="22" :stroke-width="2.25" />{{ t('login.tgOpen') }}
      </a>
      <p class="flex items-center gap-2 text-15 text-muted">
        <span
          class="size-4 animate-spin rounded-full border-2 border-line-strong border-t-accent"
          aria-hidden="true"
        />
        {{ t('login.tgWaiting') }}
      </p>
      <button
        type="button"
        class="h-[44px] px-4 text-16 font-semibold text-muted underline underline-offset-4"
        @click="cancelWaiting"
      >
        {{ t('common.cancel') }}
      </button>
    </section>

    <div v-else class="mt-8 flex flex-col gap-3 sm:mx-auto sm:w-full sm:max-w-[440px]">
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
