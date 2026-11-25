<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Site } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useSiteTotal } from '@/composables/useSiteTotal';
import { useDataStore } from '@/stores/data';
import BottomSheet from '@/components/ui/BottomSheet.vue';
import BigButton from '@/components/ui/BigButton.vue';
import SiteTotalForm from './SiteTotalForm.vue';

const props = defineProps<{ site: Site }>();
const open = defineModel<boolean>('open', { required: true });
const { t } = useI18n();
const data = useDataStore();
const st = useSiteTotal();
const { mode, area, price, sum, currency, rate, source } = st;
const saving = ref(false);

watch(open, (v) => {
  if (v) st.init(props.site);
});

async function save() {
  if (!st.money() || saving.value) return;
  saving.value = true;
  if (await data.updateSite(props.site.id, st.patch())) open.value = false;
  saving.value = false;
}
</script>

<template>
  <BottomSheet v-model:open="open" :title="t('money.totalTitle')">
    <div class="flex flex-col gap-4 pb-2">
      <SiteTotalForm
        v-model:mode="mode"
        v-model:area="area"
        v-model:price="price"
        v-model:sum="sum"
        v-model:currency="currency"
        v-model:rate="rate"
        v-model:source="source"
      />
      <BigButton :disabled="st.total.value <= 0 || saving" @click="save">
        {{ t('common.save') }}
      </BigButton>
    </div>
  </BottomSheet>
</template>
