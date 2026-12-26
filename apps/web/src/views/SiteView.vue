<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, ref } from 'vue';
import { Flag, Pencil, Plus } from 'lucide-vue-next';
import { isArchived } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useFmt } from '@/composables/useFmt';
import { useExcel } from '@/composables/useExcel';
import { useSiteAttendance } from '@/composables/useSiteAttendance';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import TopBar from '@/components/ui/TopBar.vue';
import Segmented from '@/components/ui/Segmented.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import LoadError from '@/components/LoadError.vue';
import ExcelIcon from '@/components/ExcelIcon.vue';
import AttendanceTab from '@/components/site/AttendanceTab.vue';
import MoneyTab from '@/components/site/MoneyTab.vue';
import SiteEditSheet from '@/components/site/SiteEditSheet.vue';

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const route = useRoute();
const router = useRouter();
const excel = useExcel();

onMounted(() => data.load());

const site = computed(() => data.siteById.get(props.id));
/** Arxivdagi obyekt bo‘lsa — davomati shu yerda yuklanadi */
const att = useSiteAttendance(() => [props.id]);

const tab = computed<'att' | 'money'>({
  get: () => (route.query.tab === 'money' ? 'money' : 'att'),
  set: (v) => router.replace({ query: v === 'money' ? { tab: 'money' } : {} }),
});

const canReopen = computed(
  () => site.value?.status === 'finished' && !isArchived(site.value, data.today),
);

async function reopen() {
  if (site.value && (await data.reopenSite(site.value.id))) ui.toast(t('finish.reopened'), 'ok');
}

const moneyTab = ref<InstanceType<typeof MoneyTab> | null>(null);
const editOpen = ref(false);
</script>

<template>
  <main class="page page-mid pb-[110px]">
    <template v-if="data.status === 'ready' && site && att.ready.value">
      <TopBar
        :title="site.name"
        :subtitle="t('site.since', { date: f.dmy(site.startDate) })"
        back="/"
      >
        <template #right>
          <button
            type="button"
            class="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted active:bg-chip"
            :aria-label="t('siteEdit.title')"
            @click="editOpen = true"
          >
            <Pencil :size="22" :stroke-width="2.25" />
          </button>
        </template>
      </TopBar>

      <div
        v-if="site.status === 'finished'"
        class="mb-3 flex items-center justify-between gap-3 rounded-[14px] bg-chip px-4 py-2.5"
      >
        <span class="text-16 font-bold">{{ t('site.finished') }}</span>
        <button
          v-if="canReopen"
          type="button"
          class="h-[40px] rounded-[10px] bg-surface px-3 text-15 font-bold"
          @click="reopen"
        >
          {{ t('site.reopen') }}
        </button>
      </div>

      <Segmented
        v-model="tab"
        :options="[
          { value: 'att', label: t('site.tabAttendance') },
          { value: 'money', label: t('site.tabMoney') },
        ]"
        class="mb-4"
      />

      <AttendanceTab v-if="tab === 'att'" :site="site" @edit-site="editOpen = true" />
      <MoneyTab v-else ref="moneyTab" :site="site" />

      <div
        class="safe-bottom fixed-x fixed bottom-0 z-20 border-t border-line bg-bg/95 pt-3 backdrop-blur"
      >
        <div class="bar page-mid flex gap-3">
          <template v-if="tab === 'att'">
            <BigButton variant="dark" @click="router.push(paths.siteFinish(site.id))">
              <Flag :size="22" :stroke-width="2.25" />{{ t('site.finish') }}
            </BigButton>
            <button
              type="button"
              class="flex h-[58px] w-[64px] shrink-0 items-center justify-center rounded-[16px] border border-line-strong bg-surface disabled:opacity-50"
              :aria-label="t('site.excel')"
              :disabled="excel.busy.value"
              @click="excel.site(site.id)"
            >
              <ExcelIcon />
            </button>
          </template>
          <BigButton v-else @click="moneyTab?.openPay()">
            <Plus :size="24" :stroke-width="2.5" />{{ t('money.addPayment') }}
          </BigButton>
        </div>
      </div>

      <SiteEditSheet v-model:open="editOpen" :site="site" />
    </template>

    <template v-else>
      <div class="pt-6">
        <LoadError v-if="data.status === 'error'" @retry="data.load(true)" />
        <LoadError v-else-if="att.failed.value" @retry="att.retry()" />
        <Skeleton v-else-if="data.status !== 'ready' || site" :h="60" :rows="6" />
        <EmptyState v-else :title="t('site.notFound')">
          <BigButton variant="dark" size="md" @click="router.replace('/')">
            {{ t('common.back') }}
          </BigButton>
        </EmptyState>
      </div>
    </template>
  </main>
</template>
