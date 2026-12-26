<script setup lang="ts">
/** Android ilova: internet yo‘qligi va hali yuborilmagan yozuvlar soni (tepada) */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { CloudUpload, WifiOff } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { isOffline } from '@/lib/net';

const { t } = useI18n();
const offline = ref(isOffline());
const pending = ref(0);
/** Oddiy (tez) yuborishda belgi miltillamasin */
const slow = ref(false);
const visible = defineModel<boolean>('visible', { required: true });
const show = computed(() => offline.value || (pending.value > 0 && slow.value));
watch(show, (v) => (visible.value = v), { immediate: true });
let timer: ReturnType<typeof setTimeout> | undefined;

const onNet = () => (offline.value = isOffline());
function onPending(e: Event) {
  pending.value = (e as CustomEvent<number>).detail;
  if (!pending.value) {
    clearTimeout(timer);
    timer = undefined;
    slow.value = false;
  } else timer ??= setTimeout(() => (slow.value = true), 2000);
}

onMounted(() => {
  window.addEventListener('online', onNet);
  window.addEventListener('offline', onNet);
  window.addEventListener('usta:pending', onPending);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  window.removeEventListener('online', onNet);
  window.removeEventListener('offline', onNet);
  window.removeEventListener('usta:pending', onPending);
});
</script>

<template>
  <div
    v-if="show"
    class="sticky top-0 z-30 flex items-center justify-center gap-2 bg-toast px-4 pt-[calc(6px+var(--tg-top))] pb-1.5 text-14 font-semibold text-white"
    role="status"
  >
    <WifiOff v-if="offline" :size="16" :stroke-width="2.5" />
    <CloudUpload v-else :size="16" :stroke-width="2.5" />
    {{
      offline
        ? pending
          ? t('sync.offlineN', { n: pending })
          : t('sync.offline')
        : t('sync.sending', { n: pending })
    }}
  </div>
</template>
