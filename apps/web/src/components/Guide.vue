<script setup lang="ts">
/**
 * Yangi foydalanuvchi uchun qisqa qo‘llanma: xush kelibsiz → obyekt → davomat → pul.
 * Birinchi kirishda bir marta (ObjectsView → maybeOpenGuide), Profil → «Qo‘llanma» dan qayta.
 * Surish (swipe), ← → tugmalari va Esc ishlaydi.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Bell, Building2, CalendarCheck, ChevronLeft, Send, Wallet } from 'lucide-vue-next';
import { nextDayStatus, type DayStatus } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { paths } from '@/router/paths';
import { closeGuide } from '@/lib/guide';
import { telegram } from '@/lib/telegram';
import AttCell from '@/components/site/AttCell.vue';
import BigButton from '@/components/ui/BigButton.vue';
import LangSwitch from '@/components/LangSwitch.vue';

const { t } = useI18n();
const router = useRouter();

const STEPS = ['welcome', 'site', 'attendance', 'money'] as const;
const step = ref(0);
const kind = computed(() => STEPS[step.value]!);
const last = computed(() => step.value === STEPS.length - 1);

const content = computed(() => {
  switch (kind.value) {
    case 'welcome':
      return { title: t('guide.welcomeTitle'), text: t('guide.welcomeText') };
    case 'site':
      return { title: t('guide.siteTitle'), text: t('guide.siteText') };
    case 'attendance':
      return { title: t('guide.attTitle'), text: t('guide.attText') };
    default:
      return { title: t('guide.moneyTitle'), text: t('guide.moneyText') };
  }
});

function go(i: number) {
  if (i < 0 || i >= STEPS.length) return;
  step.value = i;
  telegram.haptic('light');
}

function finish(startSite: boolean) {
  closeGuide();
  if (startSite) router.push(paths.siteNew);
}

// --- davomat namunasi: bosib ko‘rish ---
const demo = ref<DayStatus | null>(null);
function tapDemo() {
  demo.value = nextDayStatus(demo.value);
  telegram.haptic('light');
}

// --- surish ---
let startX: number | null = null;
function onDown(e: PointerEvent) {
  startX = e.clientX;
}
function onUp(e: PointerEvent) {
  if (startX === null) return;
  const dx = e.clientX - startX;
  startX = null;
  if (dx < -50) go(step.value + 1);
  else if (dx > 50) go(step.value - 1);
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') go(step.value + 1);
  else if (e.key === 'ArrowLeft') go(step.value - 1);
  else if (e.key === 'Escape') finish(false);
}

onMounted(() => {
  document.body.style.overflow = 'hidden';
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div
    class="fixed inset-0 z-[55] flex flex-col bg-bg"
    role="dialog"
    aria-modal="true"
    :aria-label="t('guide.open')"
  >
    <div
      class="mx-auto flex min-h-0 w-full max-w-[480px] flex-1 flex-col px-4 pt-[max(12px,env(safe-area-inset-top),var(--tg-top))] sm:max-w-[620px] sm:px-6"
    >
      <!-- Tepa: orqaga, nuqtalar, o‘tkazib yuborish -->
      <div class="flex h-12 items-center justify-between">
        <button
          type="button"
          class="flex size-11 items-center justify-center rounded-full active:bg-chip"
          :class="step === 0 && 'invisible'"
          :aria-label="t('common.back')"
          @click="go(step - 1)"
        >
          <ChevronLeft :size="26" :stroke-width="2.5" />
        </button>
        <div class="flex gap-2" aria-hidden="true">
          <span
            v-for="(_, i) in STEPS"
            :key="i"
            class="h-2 rounded-full transition-all"
            :class="i === step ? 'w-6 bg-accent' : 'w-2 bg-line-strong'"
          />
        </div>
        <button
          type="button"
          class="h-11 px-2 text-16 font-semibold text-muted"
          :class="last && 'invisible'"
          @click="finish(false)"
        >
          {{ t('guide.skip') }}
        </button>
      </div>

      <!-- Kartochka -->
      <div
        class="flex min-h-0 flex-1 touch-pan-y flex-col items-center justify-center overflow-y-auto py-6 text-center select-none"
        @pointerdown="onDown"
        @pointerup="onUp"
        @pointercancel="startX = null"
      >
        <div class="mb-7 flex min-h-[120px] items-center justify-center">
          <img
            v-if="kind === 'welcome'"
            src="/favicon.svg"
            alt=""
            width="104"
            height="104"
            class="rounded-[28px]"
          />
          <span
            v-else-if="kind === 'site'"
            class="flex size-28 items-center justify-center rounded-full bg-accent-soft-2 text-accent"
          >
            <Building2 :size="52" :stroke-width="1.75" />
          </span>
          <div v-else-if="kind === 'attendance'" class="flex flex-col items-center gap-3">
            <span class="flex size-16 items-center justify-center rounded-full bg-ok-soft text-ok">
              <CalendarCheck :size="32" :stroke-width="2" />
            </span>
            <div class="w-[84px]">
              <AttCell :status="demo" today :label="t('guide.attTry')" @tap="tapDemo" />
            </div>
            <span class="text-15 font-semibold text-accent-text">{{ t('guide.attTry') }}</span>
          </div>
          <span
            v-else
            class="flex size-28 items-center justify-center rounded-full bg-ok-soft text-ok"
          >
            <Wallet :size="52" :stroke-width="1.75" />
          </span>
        </div>

        <h2 class="text-28 leading-tight font-extrabold tracking-tight">{{ content.title }}</h2>
        <p class="mt-3 max-w-[400px] text-18 text-muted">{{ content.text }}</p>

        <LangSwitch v-if="kind === 'welcome'" class="mt-7" />

        <div
          v-if="kind === 'attendance'"
          class="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-15 font-medium text-muted"
        >
          <span>✓ {{ t('site.legendFull') }}</span>
          <span>½ {{ t('site.legendHalf') }}</span>
          <span>✕ {{ t('site.legendAbsent') }}</span>
        </div>

        <div
          v-if="kind === 'money'"
          class="mt-6 flex w-full max-w-[400px] flex-col gap-2 text-left"
        >
          <div class="card flex items-center gap-3 px-4 py-3">
            <Send :size="22" :stroke-width="2.25" class="shrink-0 text-accent" />
            <span class="text-16">{{ t('guide.share') }}</span>
          </div>
          <div class="card flex items-center gap-3 px-4 py-3">
            <Bell :size="22" :stroke-width="2.25" class="shrink-0 text-accent" />
            <span class="text-16">{{ t('guide.remind') }}</span>
          </div>
        </div>
      </div>

      <!-- Pastki tugmalar -->
      <div class="safe-bottom flex flex-col gap-2 pt-2">
        <template v-if="last">
          <BigButton @click="finish(true)">{{ t('guide.start') }}</BigButton>
          <button
            type="button"
            class="h-[48px] text-17 font-semibold text-muted"
            @click="finish(false)"
          >
            {{ t('guide.later') }}
          </button>
        </template>
        <BigButton v-else @click="go(step + 1)">{{ t('guide.next') }}</BigButton>
      </div>
    </div>
  </div>
</template>
