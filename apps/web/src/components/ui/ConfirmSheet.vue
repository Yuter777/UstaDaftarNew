<script setup lang="ts">
import { ref, watch } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import BottomSheet from './BottomSheet.vue';
import BigButton from './BigButton.vue';

/** Qaytarib bo‘lmaydigan amaldan oldin so‘rash (o‘chirish va h.k.) */
const props = defineProps<{
  title: string;
  /** Har bir qator alohida paragraf */
  lines: string[];
  confirmLabel: string;
  action: () => Promise<boolean>;
}>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const busy = ref(false);

watch(open, (v) => {
  if (v) busy.value = false;
});

async function confirm() {
  if (busy.value) return;
  busy.value = true;
  const ok = await props.action();
  busy.value = false;
  if (ok) open.value = false;
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="title">
    <div class="flex flex-col gap-3 pb-2">
      <div class="flex gap-3 rounded-[14px] bg-half-bg px-4 py-3 text-half-text">
        <TriangleAlert :size="22" :stroke-width="2.25" class="mt-0.5 shrink-0" />
        <div class="flex flex-col gap-1.5 text-16 font-medium">
          <p v-for="(l, i) in lines" :key="i">{{ l }}</p>
        </div>
      </div>
      <BigButton variant="danger" :disabled="busy" @click="confirm">{{ confirmLabel }}</BigButton>
      <BigButton variant="secondary" size="md" @click="open = false">
        {{ t('common.cancel') }}
      </BigButton>
    </div>
  </BottomSheet>
</template>
