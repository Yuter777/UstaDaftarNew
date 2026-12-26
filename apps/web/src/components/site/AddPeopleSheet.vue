<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { Check, Plus } from 'lucide-vue-next';
import type { PayType, Site, Worker } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { memberToObjectWorker, useDataStore } from '@/stores/data';
import { useFormFeedback } from '@/composables/useFormFeedback';
import { telegram } from '@/lib/telegram';
import { useUiStore } from '@/stores/ui';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import FieldError from '@/components/ui/FieldError.vue';
import Tag from '@/components/ui/Tag.vue';
import PayChip from '@/components/PayChip.vue';
import PayTypeSheet from '@/components/PayTypeSheet.vue';
import PersonFormSheet from '@/components/PersonFormSheet.vue';

/**
 * Obyektga odam qo‘shish — obyekt ochilgandagi kabi: brigadadan belgilash yoki yangi odam.
 * Summa majburiy emas (keyin yoziladi). Qo‘shilgan odam oddiy a’zo bo‘ladi.
 */
const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const data = useDataStore();
const ui = useUiStore();
const fail = useFormFeedback();

interface Sel {
  selected: boolean;
  payType: PayType;
  value: number;
}
const sel = reactive<Record<string, Sel>>({});
const tried = ref(false);
const saving = ref(false);
const listEl = ref<HTMLElement | null>(null);

/** Obyektda hali asosiy a’zo bo‘lmagan odamlar (oldin yordamga kelganlar ham shu yerda) */
const candidates = computed(() => {
  const main = new Set(
    data.objectWorkers
      .filter((o) => o.objectId === props.site.id && !o.isHelper)
      .map((o) => o.workerId),
  );
  return data.workers
    .filter((w) => !main.has(w.id))
    .sort((a, b) => (a.roleTag === b.roleTag ? 0 : a.roleTag === 'usta' ? -1 : 1));
});

function defaults(w: Worker): Sel {
  const ow = data.objectWorkers.find((o) => o.objectId === props.site.id && o.workerId === w.id);
  if (ow) {
    const value = ow.payType === 'percent' ? (ow.percent ?? 0) : ow.rate;
    return { selected: false, payType: ow.payType, value };
  }
  return { selected: false, payType: w.defaultPayType, value: w.defaultRate };
}

watch(open, (v) => {
  if (!v) return;
  tried.value = false;
  for (const k of Object.keys(sel)) delete sel[k];
  for (const w of candidates.value) sel[w.id] = defaults(w);
});

function toggle(id: string) {
  const s = sel[id];
  if (s) s.selected = !s.selected;
}

const selectedIds = computed(() =>
  candidates.value.filter((w) => sel[w.id]?.selected).map((w) => w.id),
);

// --- to‘lov turi ---
const editing = ref<Worker | null>(null);
const payOpen = ref(false);
function openPay(w: Worker) {
  editing.value = w;
  payOpen.value = true;
}
function onPaySave(v: { payType: PayType; value: number }) {
  const s = editing.value ? sel[editing.value.id] : undefined;
  if (!s) return;
  s.payType = v.payType;
  s.value = v.value;
  s.selected = true;
}

// --- yangi odam ---
const personOpen = ref(false);
function onPersonSaved(w: Worker) {
  sel[w.id] = { selected: true, payType: w.defaultPayType, value: w.defaultRate };
}

async function add() {
  if (saving.value) return;
  tried.value = true;
  // Saqlangach odam ro‘yxatdan chiqadi — tanlanganlarni oldindan olib qo‘yamiz
  const ids = [...selectedIds.value];
  if (!ids.length) return fail(t('helper.pick'), listEl.value);
  saving.value = true;
  let ok = true;
  for (const id of ids) {
    const s = sel[id] as Sel;
    const ow = memberToObjectWorker(props.site.id, {
      workerId: id,
      payType: s.payType,
      value: s.value,
    });
    ok = (await data.saveObjectWorker(ow)) && ok;
    // Oxirgi ishlatilgan turi/summasi — keyingi safar shu taklif qilinadi
    const w = data.workerById.get(id);
    if (w && (w.defaultPayType !== s.payType || w.defaultRate !== s.value)) {
      await data.saveWorker({ ...w, defaultPayType: s.payType, defaultRate: s.value });
    }
  }
  saving.value = false;
  if (ok) {
    telegram.notify('success');
    ui.toast(t('helper.added', { n: ids.length }), 'ok');
    open.value = false;
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('helper.title')">
    <div class="flex flex-col gap-2 pb-2">
      <div ref="listEl" class="flex flex-col gap-2">
        <div
          v-for="w in candidates"
          :key="w.id"
          class="flex min-h-[64px] items-center gap-3 rounded-[14px] border border-line bg-bg py-2 pr-2 pl-3"
          @click="toggle(w.id)"
        >
          <button
            type="button"
            role="checkbox"
            :aria-checked="sel[w.id]?.selected ?? false"
            :aria-label="w.name"
            class="flex size-[32px] shrink-0 items-center justify-center rounded-[9px] border-2"
            :class="
              sel[w.id]?.selected
                ? 'border-accent bg-accent text-white'
                : 'border-line-strong bg-surface'
            "
            @click.stop="toggle(w.id)"
          >
            <Check v-if="sel[w.id]?.selected" :size="20" :stroke-width="3" />
          </button>
          <div class="min-w-0 flex-1">
            <p class="line-clamp-2 text-18 leading-tight font-bold wrap-anywhere">{{ w.name }}</p>
            <Tag :role="w.roleTag" class="mt-1" />
          </div>
          <PayChip
            v-if="sel[w.id]"
            :pay-type="sel[w.id]!.payType"
            :value="sel[w.id]!.value"
            @click="openPay(w)"
          />
        </div>
        <p
          v-if="candidates.length === 0"
          class="rounded-[14px] bg-bg py-5 text-center text-16 text-muted"
        >
          {{ data.workers.length ? t('helper.allHere') : t('newSite.noPeople') }}
        </p>
      </div>
      <FieldError v-if="tried && !selectedIds.length" :text="t('helper.pick')" />

      <BigButton variant="dashed" size="md" class="mt-1" @click="personOpen = true">
        <Plus :size="22" :stroke-width="2.5" />{{ t('newSite.newPerson') }}
      </BigButton>

      <BigButton :disabled="saving" class="mt-2" @click="add">
        {{ selectedIds.length ? t('helper.addN', { n: selectedIds.length }) : t('helper.add') }}
      </BigButton>
    </div>

    <PayTypeSheet
      v-if="editing"
      v-model:open="payOpen"
      :name="editing.name"
      :pay-type="sel[editing.id]?.payType ?? 'daily'"
      :value="sel[editing.id]?.value ?? 0"
      @save="onPaySave"
    />
    <PersonFormSheet v-model:open="personOpen" @saved="onPersonSaved" />
  </BottomSheet>
</template>
