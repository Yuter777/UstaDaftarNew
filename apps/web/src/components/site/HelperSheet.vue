<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { RoleTag, Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useDataStore } from '@/stores/data';
import { useFormFeedback } from '@/composables/useFormFeedback';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Chip from '@/components/ui/Chip.vue';
import FieldError from '@/components/ui/FieldError.vue';
import Segmented from '@/components/ui/Segmented.vue';
import DateField from '@/components/DateField.vue';
import NumberInput from '@/components/NumberInput.vue';

const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const data = useDataStore();
const fail = useFormFeedback();

const mode = ref<'team' | 'new'>('team');
const workerId = ref<string | null>(null);
const name = ref('');
const role = ref<RoleTag>('usta');
const rate = ref<number | null>(null);
const date = ref(data.today);
const saving = ref(false);
const tried = ref(false);
const pickEl = ref<HTMLElement | null>(null);
const nameEl = ref<HTMLInputElement | null>(null);

/** Shu obyektning asosiy a'zolaridan boshqa hamma */
const candidates = computed(() => {
  const main = new Set(
    data.objectWorkers
      .filter((o) => o.objectId === props.site.id && !o.isHelper)
      .map((o) => o.workerId),
  );
  return data.workers.filter((w) => !main.has(w.id));
});

watch(open, (v) => {
  if (!v) return;
  tried.value = false;
  mode.value = candidates.value.length ? 'team' : 'new';
  workerId.value = null;
  name.value = '';
  role.value = 'usta';
  rate.value = null;
  date.value = data.today < props.site.startDate ? props.site.startDate : data.today;
});

function pick(id: string) {
  workerId.value = id;
  const w = data.workerById.get(id);
  const existing = data.objectWorkers.find(
    (o) => o.objectId === props.site.id && o.workerId === id,
  );
  rate.value =
    existing?.rate || (w?.defaultPayType === 'daily' ? w.defaultRate : null) || rate.value;
  if (w) role.value = w.roleTag;
}

const pickMissing = computed(() => mode.value === 'team' && !workerId.value);
const nameMissing = computed(() => mode.value === 'new' && !name.value.trim());
const rateMissing = computed(() => !((rate.value ?? 0) > 0));

async function add() {
  if (saving.value) return;
  tried.value = true;
  if (pickMissing.value) return fail(t('helper.pick'), pickEl.value);
  if (nameMissing.value) return fail(t('helper.needName'), nameEl.value);
  if (rateMissing.value) return fail(t('helper.needRate'), document.getElementById('hs-rate'));
  saving.value = true;
  let id = workerId.value;
  if (mode.value === 'new') {
    const w = await data.addWorker({
      name: name.value,
      roleTag: role.value,
      payType: 'daily',
      rate: rate.value ?? 0,
    });
    id = w?.id ?? null;
  }
  if (id) {
    await data.saveObjectWorker({
      objectId: props.site.id,
      workerId: id,
      payType: 'daily',
      rate: rate.value ?? 0,
      isHelper: true,
    });
    await data.setAttendance(props.site.id, id, date.value, 'full');
    open.value = false;
  }
  saving.value = false;
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('helper.title')">
    <div class="flex flex-col gap-4 pb-2">
      <Segmented
        v-model="mode"
        size="sm"
        :options="[
          { value: 'team', label: t('helper.fromTeam') },
          { value: 'new', label: t('helper.newOne') },
        ]"
      />

      <div v-if="mode === 'team'" ref="pickEl">
        <div class="flex flex-wrap gap-2">
          <Chip
            v-for="w in candidates"
            :key="w.id"
            :selected="workerId === w.id"
            @click="pick(w.id)"
          >
            {{ w.name }}
          </Chip>
          <p v-if="candidates.length === 0" class="text-16 text-muted">
            {{ t('people.empty') }}
          </p>
        </div>
        <FieldError v-if="tried && pickMissing" :text="t('helper.pick')" />
      </div>

      <template v-else>
        <div>
          <label class="label" for="hs-name">{{ t('helper.name') }}</label>
          <input
            id="hs-name"
            ref="nameEl"
            v-model="name"
            class="field"
            :class="tried && nameMissing ? '!border-accent' : ''"
            :aria-invalid="tried && nameMissing"
            autocomplete="off"
            autocapitalize="words"
          />
          <FieldError v-if="tried && nameMissing" :text="t('helper.needName')" />
        </div>
        <div>
          <span class="label">{{ t('helper.role') }}</span>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="r in ['usta', 'shogird'] as const"
              :key="r"
              type="button"
              class="h-[54px] rounded-[14px] border-2 text-18 font-bold"
              :class="
                role === r ? 'border-ink bg-ink text-on-ink' : 'border-line-strong bg-surface'
              "
              :aria-pressed="role === r"
              @click="role = r"
            >
              {{ t(`role.${r}`) }}
            </button>
          </div>
        </div>
      </template>

      <div class="grid grid-cols-[1fr_auto] gap-3">
        <div>
          <span class="label">{{ t('helper.daily') }}</span>
          <NumberInput
            id="hs-rate"
            v-model="rate"
            :label="t('helper.daily')"
            :input-class="tried && rateMissing ? 'field !border-accent' : 'field'"
          />
        </div>
        <div>
          <span class="label">{{ t('helper.date') }}</span>
          <DateField
            v-model="date"
            :min="site.startDate"
            :max="data.today"
            :label="t('helper.date')"
            class="!w-[150px]"
          />
        </div>
      </div>
      <FieldError v-if="tried && rateMissing" class="!-mt-2" :text="t('helper.needRate')" />

      <BigButton :disabled="saving" @click="add">{{ t('helper.add') }}</BigButton>
    </div>
  </BottomSheet>
</template>
