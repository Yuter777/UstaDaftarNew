<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import { formatName, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useFmt } from '@/composables/useFmt';
import { useFormFeedback } from '@/composables/useFormFeedback';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import ConfirmSheet from '@/components/ui/ConfirmSheet.vue';
import FieldError from '@/components/ui/FieldError.vue';
import DateField from '@/components/DateField.vue';

/** Obyektni tahrirlash: nomi, boshlangan kuni, mijoz; pastda — o‘chirish */
const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const router = useRouter();
const fail = useFormFeedback();

const name = ref('');
const startDate = ref('');
const clientName = ref('');
const clientPhone = ref('');
const tried = ref(false);
const saving = ref(false);
const nameEl = ref<HTMLInputElement | null>(null);

watch(open, (v) => {
  if (!v) return;
  tried.value = false;
  name.value = props.site.name;
  startDate.value = props.site.startDate;
  clientName.value = props.site.clientName ?? '';
  clientPhone.value = props.site.clientPhone ?? '';
});

/**
 * Boshlangan kunni belgilangan birinchi kundan keyinga surib bo‘lmaydi —
 * aks holda o‘sha kunlar hisobdan chiqib qoladi.
 */
const firstMarked = computed(() =>
  data
    .attendanceOf(props.site.id)
    .reduce<string | null>((m, a) => (m === null || a.date < m ? a.date : m), null),
);
const maxStart = computed(() => {
  const fm = firstMarked.value;
  return fm && fm < data.today ? fm : data.today;
});

const nameMissing = computed(() => !name.value.trim());
const startTooLate = computed(() => startDate.value > maxStart.value);

async function save() {
  if (saving.value) return;
  tried.value = true;
  if (nameMissing.value) return fail(t('newSite.needName'), nameEl.value);
  if (startTooLate.value) {
    return fail(t('siteEdit.startTooLate', { date: f.dmy(maxStart.value) }));
  }
  saving.value = true;
  const ok = await data.updateSite(props.site.id, {
    name: name.value.trim(),
    startDate: startDate.value,
    clientName: formatName(clientName.value) || undefined,
    clientPhone: clientPhone.value.trim() || undefined,
  });
  saving.value = false;
  if (ok) {
    ui.toast(t('person.saved'), 'ok');
    open.value = false;
  }
}

// --- o‘chirish ---
const delOpen = ref(false);
const delLines = computed(() => {
  const att = data.attendanceOf(props.site.id).length;
  const pays = data.paymentsOf(props.site.id).length;
  const lines = [t('siteEdit.deleteWarn', { name: props.site.name })];
  if (att > 0 && pays > 0) lines.push(t('siteEdit.deleteData', { att, n: pays }));
  else if (att > 0) lines.push(t('siteEdit.deleteAtt', { att }));
  else if (pays > 0) lines.push(t('siteEdit.deletePays', { n: pays }));
  lines.push(t('common.noUndo'));
  return lines;
});

function askDelete() {
  open.value = false;
  // Tahrirlash oynasi yopilgach so‘raladi (ikki oyna ustma-ust bo‘lmasin)
  setTimeout(() => (delOpen.value = true), 220);
}

async function deleteSite(): Promise<boolean> {
  const ok = await data.deleteSite(props.site.id);
  if (ok) {
    ui.toast(t('siteEdit.deleted'));
    void router.replace('/');
  }
  return ok;
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('siteEdit.title')">
    <form class="flex flex-col gap-4 pb-2" @submit.prevent="save">
      <div>
        <label class="label" for="se-name">{{ t('newSite.name') }}</label>
        <input
          id="se-name"
          ref="nameEl"
          v-model="name"
          class="field"
          :class="tried && nameMissing ? '!border-accent' : ''"
          :aria-invalid="tried && nameMissing"
          autocomplete="off"
          enterkeyhint="done"
        />
        <FieldError v-if="tried && nameMissing" :text="t('newSite.needName')" />
      </div>

      <div>
        <span class="label">{{ t('newSite.start') }}</span>
        <DateField v-model="startDate" :max="maxStart" :label="t('newSite.start')" />
        <FieldError
          v-if="startTooLate"
          :text="t('siteEdit.startTooLate', { date: f.dmy(maxStart) })"
        />
      </div>

      <div>
        <span class="label">{{ t('newSite.client') }}</span>
        <div class="flex flex-col gap-3">
          <input
            v-model="clientName"
            class="field"
            :placeholder="t('newSite.clientName')"
            :aria-label="t('newSite.clientName')"
            autocapitalize="words"
          />
          <input
            v-model="clientPhone"
            class="field"
            type="tel"
            inputmode="tel"
            placeholder="+998"
            :aria-label="t('newSite.clientPhone')"
          />
        </div>
      </div>

      <BigButton type="submit" :disabled="saving">{{ t('common.save') }}</BigButton>
      <BigButton variant="danger-soft" size="md" @click="askDelete">
        <Trash2 :size="20" :stroke-width="2.25" />{{ t('siteEdit.delete') }}
      </BigButton>
    </form>
  </BottomSheet>

  <ConfirmSheet
    v-model:open="delOpen"
    :title="t('siteEdit.deleteTitle')"
    :lines="delLines"
    :confirm-label="t('siteEdit.deleteYes')"
    :action="deleteSite"
  />
</template>
