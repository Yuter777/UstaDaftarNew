<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, ref, watch } from 'vue';
import {
  Archive,
  BookOpen,
  ChevronRight,
  Download,
  MessageSquare,
  Moon,
  Send,
  Sun,
  SunMoon,
} from 'lucide-vue-next';
import { addMonths } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useExcel } from '@/composables/useExcel';
import { useFmt } from '@/composables/useFmt';
import { googleEnabled, loadAuthProviders } from '@/lib/authProviders';
import { openGuide } from '@/lib/guide';
import { telegram } from '@/lib/telegram';
import { useAuthStore } from '@/stores/auth';
import { useDataStore } from '@/stores/data';
import { THEMES, useSettingsStore, type Theme } from '@/stores/settings';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Chip from '@/components/ui/Chip.vue';
import { LOCALES, type Locale } from '@/i18n';

const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const auth = useAuthStore();
const settings = useSettingsStore();
const ui = useUiStore();
const router = useRouter();
const excel = useExcel();

onMounted(() => {
  data.load();
  loadAuthProviders();
});

const initials = computed(() =>
  (data.team?.name || 'Usta Daftar')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join(''),
);

const tgLine = computed(() => {
  const s = auth.session?.telegram;
  if (s?.username) return `@${s.username}`;
  return s?.phone ?? '';
});
const tgConnected = computed(() => auth.session?.provider === 'telegram' || telegram.isInside);

const linking = ref(false);
async function linkGoogle() {
  if (linking.value) return;
  linking.value = true;
  try {
    await auth.linkGoogle();
  } catch {
    ui.toast(t(navigator.onLine ? 'errors.authFailed' : 'errors.offline'), 'error');
  } finally {
    linking.value = false;
  }
}

// --- brigada nomi ---
const nameOpen = ref(false);
const teamName = ref('');
watch(nameOpen, (v) => {
  if (v) teamName.value = data.team?.name ?? '';
});
async function saveName() {
  if (teamName.value.trim() && (await data.renameTeam(teamName.value.trim()))) {
    nameOpen.value = false;
  }
}

// --- Excel ---
const monthOpen = ref(false);
const siteOpen = ref(false);
const months = computed(() => Array.from({ length: 6 }, (_, i) => addMonths(data.today, -i)));
const reportMonth = ref(data.today);
const exportSites = computed(() => [
  ...data.activeSites,
  ...data.finishedSites,
  ...data.archivedSites,
]);

async function downloadMonth() {
  await excel.month(reportMonth.value);
  monthOpen.value = false;
}
async function downloadSite(id: string) {
  await excel.site(id);
  siteOpen.value = false;
}

// --- til ---
const langOpen = ref(false);
const curLang = computed(() => LOCALES.find((x) => x.code === settings.locale) ?? LOCALES[0]!);
function setLang(l: Locale) {
  settings.choose(l);
  langOpen.value = false;
}

// --- ko‘rinish (mavzu) ---
const themeOpen = ref(false);
const THEME_META = {
  dark: { icon: Moon, label: 'profile.themeDark' },
  light: { icon: Sun, label: 'profile.themeLight' },
  system: { icon: SunMoon, label: 'profile.themeSystem' },
} as const;
const curTheme = computed(() => THEME_META[settings.theme]);
function setTheme(th: Theme) {
  settings.setTheme(th);
  themeOpen.value = false;
}

async function logout() {
  // Yuborilmagan yozuvlar bilan chiqilsa, ular yo‘qolishi mumkin
  const unsent = await auth.unsent();
  if (unsent) {
    ui.toast(t('sync.logoutBlocked', { n: unsent }), 'error', 5000);
    return;
  }
  await auth.signOut();
  data.reset();
  router.replace(paths.login);
}
</script>

<template>
  <main class="page page-narrow pb-[96px] lg:pb-12">
    <h1 class="pt-6 pb-4 text-34 leading-tight font-extrabold tracking-tight">
      {{ t('profile.title') }}
    </h1>

    <button
      type="button"
      class="flex w-full items-center gap-4 rounded-[20px] bg-dark-card p-4 text-left text-white"
      @click="nameOpen = true"
    >
      <span
        class="flex size-[60px] shrink-0 items-center justify-center rounded-full bg-accent text-22 font-extrabold"
      >
        {{ initials }}
      </span>
      <span class="min-w-0">
        <span class="block truncate text-22 font-extrabold">{{
          data.team?.name || t('profile.teamNameEmpty')
        }}</span>
        <span class="text-16 text-white/75">
          {{
            t('profile.summary', { people: data.workers.length, sites: data.activeSites.length })
          }}
        </span>
      </span>
    </button>

    <h2 class="mt-5 mb-2 px-1 text-16 font-bold text-muted">{{ t('profile.login') }}</h2>
    <div class="card divide-y divide-line">
      <div class="flex min-h-[72px] items-center gap-3 px-4 py-3">
        <span
          class="flex size-11 items-center justify-center rounded-[12px] bg-tg-soft text-tg-text"
        >
          <Send :size="22" :stroke-width="2.25" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-18 font-bold">Telegram</p>
          <p class="truncate text-15 text-muted">{{ tgLine }}</p>
        </div>
        <span v-if="tgConnected" class="text-16 font-bold text-ok">
          {{ t('profile.connected') }} ✓
        </span>
      </div>
      <div
        v-if="googleEnabled || auth.session?.googleLinked"
        class="flex min-h-[72px] items-center gap-3 px-4 py-3"
      >
        <span
          class="flex size-11 items-center justify-center rounded-[12px] bg-bg text-20 font-extrabold"
        >
          G
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-18 font-bold">Google</p>
          <p class="truncate text-15 text-muted">{{ t('profile.googleHint') }}</p>
        </div>
        <span v-if="auth.session?.googleLinked" class="text-16 font-bold text-ok">
          {{ t('profile.connected') }} ✓
        </span>
        <button
          v-else
          type="button"
          class="h-[44px] rounded-[12px] bg-accent px-4 text-16 font-bold text-white disabled:opacity-60"
          :disabled="linking"
          @click="linkGoogle"
        >
          {{ t('profile.link') }}
        </button>
      </div>
    </div>

    <h2 class="mt-5 mb-2 px-1 text-16 font-bold text-muted">{{ t('profile.excel') }}</h2>
    <div class="card divide-y divide-line">
      <button
        type="button"
        class="flex min-h-[64px] w-full items-center gap-3 px-4 text-left"
        @click="monthOpen = true"
      >
        <span class="flex size-11 items-center justify-center rounded-[12px] bg-ok-soft text-ok">
          <Download :size="22" :stroke-width="2.25" />
        </span>
        <span class="text-18 font-bold">
          {{ t('profile.monthly', { month: f.monthName(reportMonth) }) }}
        </span>
      </button>
      <button
        type="button"
        class="flex min-h-[64px] w-full items-center gap-3 px-4 text-left"
        @click="siteOpen = true"
      >
        <span class="flex size-11 items-center justify-center rounded-[12px] bg-ok-soft text-ok">
          <Download :size="22" :stroke-width="2.25" />
        </span>
        <span class="text-18 font-bold">{{ t('profile.estimate') }}</span>
      </button>
    </div>

    <div class="card mt-4 divide-y divide-line">
      <RouterLink :to="paths.archive" class="flex min-h-[72px] items-center gap-3 px-4 py-3">
        <span class="flex size-11 items-center justify-center rounded-[12px] bg-bg text-muted">
          <Archive :size="22" :stroke-width="2.25" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-18 font-bold">{{ t('profile.archive') }}</p>
          <p class="text-15 text-muted">
            {{ t('profile.archiveHint', { n: data.archivedSites.length }) }}
          </p>
        </div>
        <ChevronRight :size="22" class="text-muted" />
      </RouterLink>
      <button
        type="button"
        class="flex min-h-[64px] w-full items-center gap-3 px-4 text-left"
        @click="langOpen = true"
      >
        <span
          class="flex size-11 items-center justify-center rounded-[12px] bg-bg text-15 font-extrabold text-muted"
        >
          {{ curLang.short }}
        </span>
        <span class="flex-1 text-18 font-bold">{{ t('profile.lang') }}</span>
        <span class="text-16 font-semibold text-muted">{{ curLang.label }}</span>
      </button>
      <button
        type="button"
        class="flex min-h-[64px] w-full items-center gap-3 px-4 text-left"
        @click="themeOpen = true"
      >
        <span class="flex size-11 items-center justify-center rounded-[12px] bg-bg text-muted">
          <component :is="curTheme.icon" :size="22" :stroke-width="2.25" />
        </span>
        <span class="flex-1 text-18 font-bold">{{ t('profile.theme') }}</span>
        <span class="text-16 font-semibold text-muted">{{ t(curTheme.label) }}</span>
      </button>
      <button
        type="button"
        class="flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left"
        @click="openGuide"
      >
        <span class="flex size-11 items-center justify-center rounded-[12px] bg-bg text-muted">
          <BookOpen :size="22" :stroke-width="2.25" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-18 font-bold">{{ t('guide.open') }}</p>
          <p class="text-15 text-muted">{{ t('guide.openHint') }}</p>
        </div>
        <ChevronRight :size="22" class="text-muted" />
      </button>
      <div class="flex min-h-[72px] items-center gap-3 px-4 py-3" aria-disabled="true">
        <span
          class="flex size-11 items-center justify-center rounded-[12px] bg-accent-soft-2 text-accent"
        >
          <MessageSquare :size="22" :stroke-width="2.25" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-18 font-bold">{{ t('profile.autoAttendance') }}</p>
          <p class="text-15 text-muted">{{ t('profile.autoAttendanceHint') }}</p>
        </div>
        <span
          class="shrink-0 rounded-full bg-accent-soft-2 px-3 py-1 text-14 font-bold text-accent-text"
        >
          {{ t('common.soon') }}
        </span>
      </div>
    </div>

    <button
      v-if="!telegram.isInside"
      type="button"
      class="mx-auto mt-6 block h-[44px] px-4 text-16 font-semibold text-muted underline underline-offset-4"
      @click="logout"
    >
      {{ t('profile.logout') }}
    </button>

    <!-- Sheetlar -->
    <BottomSheet v-model:open="nameOpen" :title="t('profile.teamName')">
      <form class="flex flex-col gap-3 pb-2" @submit.prevent="saveName">
        <input v-model="teamName" class="field" :aria-label="t('profile.teamName')" />
        <BigButton type="submit">{{ t('common.save') }}</BigButton>
      </form>
    </BottomSheet>

    <BottomSheet v-model:open="monthOpen" :title="t('profile.pickMonth')">
      <div class="flex flex-wrap gap-2">
        <Chip
          v-for="m in months"
          :key="m"
          :selected="m.slice(0, 7) === reportMonth.slice(0, 7)"
          @click="reportMonth = m"
        >
          {{ f.monthYear(m) }}
        </Chip>
      </div>
      <BigButton class="mt-4 mb-2" :disabled="excel.busy.value" @click="downloadMonth">
        <Download :size="22" :stroke-width="2.25" />{{ t('profile.download') }}
      </BigButton>
    </BottomSheet>

    <BottomSheet v-model:open="siteOpen" :title="t('profile.pickSite')">
      <div class="flex flex-col gap-2 pb-2">
        <button
          v-for="s in exportSites"
          :key="s.id"
          type="button"
          class="flex min-h-[56px] items-center gap-3 rounded-[14px] border border-line px-4 text-left disabled:opacity-50"
          :disabled="excel.busy.value"
          @click="downloadSite(s.id)"
        >
          <span class="min-w-0 flex-1 truncate text-18 font-bold">{{ s.name }}</span>
          <Download :size="20" class="text-ok" />
        </button>
      </div>
    </BottomSheet>

    <BottomSheet v-model:open="langOpen" :title="t('profile.lang')">
      <div class="flex flex-col gap-2 pb-2">
        <button
          v-for="l in LOCALES"
          :key="l.code"
          type="button"
          class="h-[58px] rounded-[14px] border-2 px-4 text-left text-19 font-bold"
          :class="
            settings.locale === l.code ? 'border-accent bg-accent-soft' : 'border-line-strong'
          "
          :aria-pressed="settings.locale === l.code"
          :lang="l.code"
          @click="setLang(l.code)"
        >
          {{ l.label }}
        </button>
      </div>
    </BottomSheet>

    <BottomSheet v-model:open="themeOpen" :title="t('profile.theme')">
      <div class="flex flex-col gap-2 pb-2">
        <button
          v-for="th in THEMES"
          :key="th"
          type="button"
          class="flex min-h-[58px] items-center gap-3 rounded-[14px] border-2 px-4 text-left"
          :class="settings.theme === th ? 'border-accent bg-accent-soft' : 'border-line-strong'"
          :aria-pressed="settings.theme === th"
          @click="setTheme(th)"
        >
          <component :is="THEME_META[th].icon" :size="22" :stroke-width="2.25" />
          <span class="min-w-0 flex-1">
            <span class="block text-19 font-bold">{{ t(THEME_META[th].label) }}</span>
            <span v-if="th === 'system'" class="block text-15 text-muted">
              {{ t('profile.themeSystemHint') }}
            </span>
          </span>
        </button>
      </div>
    </BottomSheet>
  </main>
</template>
