<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Check, ChevronDown, Plus } from 'lucide-vue-next';
import type { PayType, Worker } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDataStore, type MemberInput } from '@/stores/data';
import { useFormFeedback } from '@/composables/useFormFeedback';
import TopBar from '@/components/ui/TopBar.vue';
import Tag from '@/components/ui/Tag.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import FieldError from '@/components/ui/FieldError.vue';
import DateField from '@/components/DateField.vue';
import PayChip from '@/components/PayChip.vue';
import PayTypeSheet from '@/components/PayTypeSheet.vue';
import PersonFormSheet from '@/components/PersonFormSheet.vue';

const { t } = useI18n();
const data = useDataStore();
const router = useRouter();
const fail = useFormFeedback();

onMounted(() => data.load());

const name = ref('');
const startDate = ref(data.today);
const clientName = ref('');
const clientPhone = ref('');
const showClient = ref(false);
const tried = ref(false);
const saving = ref(false);
const nameEl = ref<HTMLInputElement | null>(null);
const peopleEl = ref<HTMLElement | null>(null);

interface Sel {
  selected: boolean;
  payType: PayType;
  value: number;
}
const sel = reactive<Record<string, Sel>>({});

function ensureSel(w: Worker): Sel {
  if (!sel[w.id]) sel[w.id] = { selected: false, payType: w.defaultPayType, value: w.defaultRate };
  return sel[w.id] as Sel;
}

watch(
  () => data.workers,
  (ws) => ws.forEach(ensureSel),
  { immediate: true, deep: false },
);

const people = computed(() =>
  [...data.workers].sort((a, b) => (a.roleTag === b.roleTag ? 0 : a.roleTag === 'usta' ? -1 : 1)),
);

const selectedCount = computed(() => Object.values(sel).filter((s) => s.selected).length);
const percentSum = computed(() =>
  Object.values(sel)
    .filter((s) => s.selected && s.payType === 'percent')
    .reduce((a, s) => a + s.value, 0),
);

// --- to‘lov turi sheet ---
const editing = ref<Worker | null>(null);
const payOpen = ref(false);
function openPay(w: Worker) {
  editing.value = w;
  payOpen.value = true;
}
function onPaySave(v: { payType: PayType; value: number }) {
  if (!editing.value) return;
  const s = ensureSel(editing.value);
  s.payType = v.payType;
  s.value = v.value;
  s.selected = true;
}

// --- yangi odam ---
const personOpen = ref(false);
function onPersonSaved(w: Worker) {
  sel[w.id] = { selected: true, payType: w.defaultPayType, value: w.defaultRate };
}

const nameError = computed(() => tried.value && !name.value.trim());
const peopleError = computed(() => tried.value && selectedCount.value === 0);

async function submit() {
  if (saving.value) return;
  tried.value = true;
  // Nimadir yetishmasa — tugma jim turmasin: xabar chiqadi va o‘sha joyga olib boradi
  if (!name.value.trim()) return fail(t('newSite.needName'), nameEl.value);
  if (selectedCount.value === 0) return fail(t('newSite.needOne'), peopleEl.value);
  saving.value = true;
  const members: MemberInput[] = people.value
    .filter((w) => sel[w.id]?.selected)
    .map((w) => {
      const s = sel[w.id] as Sel;
      return { workerId: w.id, payType: s.payType, value: s.value };
    });
  const id = await data.createSite({
    name: name.value,
    startDate: startDate.value,
    members,
    clientName: clientName.value,
    clientPhone: clientPhone.value,
  });
  saving.value = false;
  if (id) router.replace(paths.site(id));
}
</script>

<template>
  <main class="page page-narrow pb-[110px]">
    <TopBar :title="t('newSite.title')" back="/" />

    <form class="flex flex-col gap-5" @submit.prevent="submit">
      <div>
        <label class="label" for="ns-name">{{ t('newSite.name') }}</label>
        <input
          id="ns-name"
          ref="nameEl"
          v-model="name"
          class="field"
          :class="nameError ? '!border-accent' : ''"
          :aria-invalid="nameError"
          :placeholder="t('newSite.namePh')"
          autocomplete="off"
          enterkeyhint="done"
        />
        <FieldError v-if="nameError" :text="t('newSite.needName')" />
      </div>

      <div>
        <span class="label">{{ t('newSite.start') }}</span>
        <DateField v-model="startDate" :label="t('newSite.start')" />
      </div>

      <section ref="peopleEl">
        <div class="mb-2 flex items-baseline justify-between">
          <h2 class="text-21 font-extrabold">{{ t('newSite.who') }}</h2>
          <span class="text-16 font-semibold text-muted">
            {{ t('common.people', { n: selectedCount }) }}
          </span>
        </div>

        <Skeleton v-if="data.status !== 'ready'" :h="68" :rows="4" />
        <div v-else class="flex flex-col gap-2">
          <div
            v-for="w in people"
            :key="w.id"
            class="card flex min-h-[68px] items-center gap-3 py-2 pr-2.5 pl-3"
            @click="sel[w.id]!.selected = !sel[w.id]!.selected"
          >
            <button
              type="button"
              role="checkbox"
              :aria-checked="sel[w.id]?.selected"
              :aria-label="w.name"
              class="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] border-2"
              :class="
                sel[w.id]?.selected
                  ? 'border-accent bg-accent text-white'
                  : 'border-line-strong bg-surface'
              "
              @click.stop="sel[w.id]!.selected = !sel[w.id]!.selected"
            >
              <Check v-if="sel[w.id]?.selected" :size="22" :stroke-width="3" />
            </button>
            <div class="min-w-0 flex-1">
              <p class="line-clamp-2 text-19 leading-tight font-bold wrap-anywhere">
                {{ w.name }}
              </p>
              <Tag :role="w.roleTag" class="mt-1" />
            </div>
            <PayChip
              v-if="sel[w.id]"
              :pay-type="sel[w.id]!.payType"
              :value="sel[w.id]!.value"
              @click="openPay(w)"
            />
          </div>
          <p v-if="data.workers.length === 0" class="py-3 text-center text-16 text-muted">
            {{ t('newSite.noPeople') }}
          </p>
          <BigButton variant="dashed" size="md" @click="personOpen = true">
            <Plus :size="22" :stroke-width="2.5" />{{ t('newSite.newPerson') }}
          </BigButton>
        </div>
        <FieldError v-if="peopleError" class="!mt-2" :text="t('newSite.needOne')" />
        <p
          v-if="percentSum > 100"
          class="mt-2 rounded-[12px] bg-half-bg px-3 py-2 text-15 font-semibold text-half-text"
        >
          {{ t('newSite.percentOver', { n: percentSum }) }}
        </p>
      </section>

      <section class="card overflow-hidden">
        <button
          type="button"
          class="flex h-[56px] w-full items-center justify-between px-4 text-18 font-bold"
          :aria-expanded="showClient"
          @click="showClient = !showClient"
        >
          {{ t('newSite.client') }}
          <ChevronDown
            :size="22"
            class="text-muted transition-transform"
            :class="showClient ? 'rotate-180' : ''"
          />
        </button>
        <div v-if="showClient" class="flex flex-col gap-3 px-4 pb-4">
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
      </section>

      <div
        class="safe-bottom fixed-x fixed bottom-0 z-20 border-t border-line bg-bg/95 pt-3 backdrop-blur"
      >
        <div class="bar page-narrow">
          <BigButton type="submit" :disabled="saving">{{ t('newSite.open') }}</BigButton>
        </div>
      </div>
    </form>

    <PayTypeSheet
      v-if="editing"
      v-model:open="payOpen"
      :name="editing.name"
      :pay-type="sel[editing.id]?.payType ?? 'daily'"
      :value="sel[editing.id]?.value ?? 0"
      @save="onPaySave"
    />
    <PersonFormSheet v-model:open="personOpen" @saved="onPersonSaved" />
  </main>
</template>
