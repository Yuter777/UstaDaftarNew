<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, ref, watch } from 'vue';
import { Link2Off, Send } from 'lucide-vue-next';
import { formatName, settleSite, toUzs, type RoleTag } from '@usta/core';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useSiteAttendance } from '@/composables/useSiteAttendance';
import { useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import TopBar from '@/components/ui/TopBar.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import SwipeRow from '@/components/SwipeRow.vue';
import LoadError from '@/components/LoadError.vue';

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const { share, busy } = useShareWorker();

onMounted(() => data.load());

const worker = computed(() => data.workerById.get(props.id));
const name = ref('');
const role = ref<RoleTag>('shogird');
const phone = ref('');

watch(
  worker,
  (w) => {
    if (!w) return;
    name.value = w.name;
    role.value = w.roleTag;
    phone.value = w.phone ?? '';
  },
  { immediate: true },
);

const dirty = computed(
  () =>
    worker.value &&
    (formatName(name.value) !== worker.value.name ||
      role.value !== worker.value.roleTag ||
      phone.value.trim() !== (worker.value.phone ?? '')),
);

async function save() {
  if (!worker.value || !name.value.trim()) return;
  const ok = await data.saveWorker({
    ...worker.value,
    name: name.value.trim(),
    roleTag: role.value,
    phone: phone.value.trim() || undefined,
  });
  if (ok) ui.toast(t('person.saved'), 'ok');
}

/** Arxivdagi obyektlar ham ko‘rsatiladi — ularning davomati shu yerda yuklanadi */
const att = useSiteAttendance(() => data.sitesOfWorker(props.id).map((s) => s.id));

const bySite = computed(() =>
  data
    .sitesOfWorker(props.id)
    .sort((a, b) => (a.startDate < b.startDate ? 1 : -1))
    .flatMap((site) => {
      const s = settleSite(site, data.objectWorkers, data.attendance, data.payments);
      const row = s.rows.find((r) => r.workerId === props.id);
      return row ? [{ site, row }] : [];
    }),
);

const history = computed(() =>
  data.payments
    .filter((p) => p.direction === 'out' && p.workerId === props.id)
    .sort((a, b) => (a.paidAt < b.paidAt ? 1 : -1)),
);

const hasLink = computed(() => Boolean(data.activeLink(props.id)));

async function revoke() {
  if (await data.revokeLinks(props.id)) ui.toast(t('person.revoked'));
}

async function remove(id: string) {
  if (await data.deletePayment(id)) ui.toast(t('money.deleted'));
}
</script>

<template>
  <main class="page page-narrow pb-10">
    <template v-if="data.status === 'ready' && worker">
      <TopBar :title="worker.name" :back="paths.people" />

      <section class="card flex flex-col gap-4 p-4">
        <div>
          <label class="label" for="pv-name">{{ t('person.name') }}</label>
          <input
            id="pv-name"
            v-model="name"
            class="field"
            autocomplete="off"
            autocapitalize="words"
          />
        </div>
        <div>
          <span class="label">{{ t('person.role') }}</span>
          <div class="grid grid-cols-2 gap-3">
            <button
              v-for="r in ['usta', 'shogird'] as const"
              :key="r"
              type="button"
              class="h-[52px] rounded-[14px] border-2 text-18 font-bold"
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
        <div>
          <label class="label" for="pv-phone">{{ t('person.phone') }}</label>
          <input
            id="pv-phone"
            v-model="phone"
            class="field"
            type="tel"
            inputmode="tel"
            placeholder="+998"
          />
        </div>
        <BigButton v-if="dirty" size="md" @click="save">{{ t('common.save') }}</BigButton>
      </section>

      <div class="mt-3 flex flex-col gap-2">
        <BigButton :disabled="busy" @click="share(worker.id)">
          <Send :size="22" :stroke-width="2.25" />{{ t('person.sendLink') }}
        </BigButton>
        <BigButton v-if="hasLink" variant="secondary" size="md" @click="revoke">
          <Link2Off :size="20" :stroke-width="2.25" />{{ t('person.revokeLink') }}
        </BigButton>
      </div>

      <h2 class="mt-6 mb-2 text-17 font-bold text-muted">{{ t('person.bySites') }}</h2>
      <LoadError v-if="att.failed.value" @retry="att.retry()" />
      <Skeleton v-else-if="!att.ready.value" :h="72" :rows="2" />
      <div v-else-if="bySite.length" class="flex flex-col gap-2">
        <RouterLink
          v-for="{ site, row } in bySite"
          :key="site.id"
          :to="paths.site(site.id, 'money')"
          class="card flex items-center gap-3 p-4"
        >
          <div class="min-w-0 flex-1">
            <p class="line-clamp-2 text-18 leading-tight font-bold wrap-anywhere">
              {{ site.name }}
            </p>
            <p class="text-15 text-muted">
              {{ f.days(row.days) }} ·
              <template v-if="row.earned !== null">
                {{ t('money.calc', { v: f.money(row.earned) }) }} ·
              </template>
              {{ t('money.got', { v: f.money(row.paid) }) }}
            </p>
          </div>
          <div class="shrink-0 text-right">
            <template v-if="row.remaining === null">
              <p class="text-13 text-muted">
                {{ t('people.percent', { p: row.percent ?? 0 }) }}
              </p>
              <p class="text-16 font-bold text-muted">{{ t('people.afterFinish') }}</p>
            </template>
            <template v-else>
              <p class="text-13 text-muted">{{ t('money.remains') }}</p>
              <p
                class="text-20 font-extrabold tabular-nums"
                :class="row.remaining > 0 ? 'text-accent' : 'text-muted'"
              >
                {{ f.money(row.remaining) }}
              </p>
            </template>
          </div>
        </RouterLink>
      </div>
      <p v-else class="rounded-[14px] bg-surface py-5 text-center text-16 text-muted">
        {{ t('person.noSites') }}
      </p>

      <h2 class="mt-6 mb-2 text-17 font-bold text-muted">{{ t('person.history') }}</h2>
      <div v-if="history.length" class="flex flex-col gap-2">
        <SwipeRow v-for="p in history" :key="p.id" @remove="remove(p.id)">
          <div class="flex min-h-[56px] items-center gap-3 border border-line px-4 py-2">
            <div class="min-w-0 flex-1">
              <p class="text-16 font-semibold">{{ f.dmy(p.paidAt) }}</p>
              <p class="truncate text-14 text-muted">
                {{ data.siteById.get(p.objectId)?.name }}
              </p>
            </div>
            <span class="text-18 font-bold tabular-nums">
              <template v-if="p.money.currency === 'USD'">
                {{ f.money(p.money.amount, 'USD') }}
                <span class="block text-right text-14 font-medium text-muted">
                  {{ f.money(toUzs(p.money)) }}
                </span>
              </template>
              <template v-else>{{ f.money(p.money.amount) }}</template>
            </span>
          </div>
        </SwipeRow>
        <p class="mt-1 text-center text-14 text-muted">{{ t('money.swipeHint') }}</p>
      </div>
      <p v-else class="rounded-[14px] bg-surface py-5 text-center text-16 text-muted">
        {{ t('money.noPayments') }}
      </p>
    </template>

    <div v-else class="pt-6">
      <Skeleton v-if="data.status !== 'ready'" :h="100" :rows="4" />
      <EmptyState v-else :title="t('person.notFound')" />
    </div>
  </main>
</template>
