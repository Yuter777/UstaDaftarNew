<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { PayType, RoleTag, Worker } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useDataStore } from '@/stores/data';
import BottomSheet from './ui/BottomSheet.vue';
import BigButton from './ui/BigButton.vue';
import NumberInput from './NumberInput.vue';

const props = withDefaults(defineProps<{ withPhone?: boolean }>(), { withPhone: false });
const emit = defineEmits<{ saved: [Worker] }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const data = useDataStore();

const name = ref('');
const role = ref<RoleTag>('shogird');
const payType = ref<PayType>('daily');
const value = ref<number | null>(null);
const phone = ref('');
const saving = ref(false);

watch(open, (v) => {
  if (v) {
    name.value = '';
    role.value = 'shogird';
    payType.value = 'daily';
    value.value = null;
    phone.value = '';
  }
});

const types: PayType[] = ['daily', 'percent', 'monthly', 'piece'];
const valid = computed(
  () => name.value.trim().length > 0 && (payType.value === 'piece' || (value.value ?? 0) > 0),
);

async function save() {
  if (!valid.value || saving.value) return;
  saving.value = true;
  const w = await data.addWorker({
    name: name.value,
    roleTag: role.value,
    payType: payType.value,
    rate: payType.value === 'piece' ? 0 : (value.value ?? 0),
    phone: props.withPhone && phone.value.trim() ? phone.value.trim() : undefined,
  });
  saving.value = false;
  if (w) {
    emit('saved', w);
    open.value = false;
  }
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('personForm.title')">
    <form class="flex flex-col gap-4 pb-2" @submit.prevent="save">
      <div>
        <label class="label" for="pf-name">{{ t('personForm.name') }}</label>
        <input
          id="pf-name"
          v-model="name"
          class="field"
          autocomplete="off"
          autocapitalize="words"
          enterkeyhint="next"
        />
      </div>

      <div>
        <span class="label">{{ t('personForm.role') }}</span>
        <div class="grid grid-cols-2 gap-3">
          <button
            v-for="r in ['usta', 'shogird'] as const"
            :key="r"
            type="button"
            class="h-[54px] rounded-[14px] border-2 text-[18px] font-bold"
            :class="role === r ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface'"
            :aria-pressed="role === r"
            @click="role = r"
          >
            {{ t(`role.${r}`) }}
          </button>
        </div>
      </div>

      <div>
        <span class="label">{{ t('personForm.payType') }}</span>
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="p in types"
            :key="p"
            type="button"
            class="h-[48px] rounded-[12px] border-2 text-[15px] font-bold"
            :class="
              payType === p ? 'border-accent bg-accent-soft text-accent-text' : 'border-line-strong'
            "
            :aria-pressed="payType === p"
            @click="
              payType = p;
              value = null;
            "
          >
            {{ t(`payType.${p}`) }}
          </button>
        </div>
        <div v-if="payType !== 'piece'" class="relative mt-3">
          <NumberInput
            v-model="value"
            :decimals="payType === 'percent'"
            :label="t(`payType.${payType}Label`)"
            :placeholder="t(`payType.${payType}Label`)"
          />
          <span
            class="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[17px] text-muted"
          >
            {{ payType === 'percent' ? '%' : t('common.som') }}
          </span>
        </div>
      </div>

      <div v-if="withPhone">
        <label class="label" for="pf-phone">{{ t('personForm.phone') }}</label>
        <input
          id="pf-phone"
          v-model="phone"
          class="field"
          type="tel"
          inputmode="tel"
          placeholder="+998"
        />
      </div>

      <BigButton type="submit" :disabled="!valid || saving">{{ t('personForm.add') }}</BigButton>
    </form>
  </BottomSheet>
</template>
