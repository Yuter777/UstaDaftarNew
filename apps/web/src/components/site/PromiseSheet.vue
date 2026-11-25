<script setup lang="ts">
import { ref, watch } from 'vue';
import { addDays, type Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useDataStore } from '@/stores/data';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import DateField from '@/components/DateField.vue';

const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const data = useDataStore();
const date = ref('');

watch(open, (v) => {
  if (v) date.value = props.site.clientPromiseDate ?? addDays(data.today, 7);
});

async function save(value: string | undefined) {
  if (await data.updateSite(props.site.id, { clientPromiseDate: value })) open.value = false;
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('money.setPromise')">
    <div class="flex flex-col gap-3 pb-2">
      <DateField v-model="date" :label="t('money.setPromise')" />
      <BigButton @click="save(date)">{{ t('common.save') }}</BigButton>
      <BigButton
        v-if="site.clientPromiseDate"
        variant="secondary"
        size="md"
        @click="save(undefined)"
      >
        {{ t('common.delete') }}
      </BigButton>
    </div>
  </BottomSheet>
</template>
