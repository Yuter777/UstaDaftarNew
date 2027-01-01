<script setup lang="ts">
import { paths } from '@/router/paths';
import { computed, onMounted, ref, watch } from 'vue';
import { Link2Off, Send, Trash2 } from 'lucide-vue-next';
import {
  formatName,
  settleSite,
  toUzs,
  type ObjectWorker,
  type PayType,
  type RoleTag,
} from '@usta/core';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useFmt } from '@/composables/useFmt';
import { useShareWorker } from '@/composables/useShareWorker';
import { useSiteAttendance } from '@/composables/useSiteAttendance';
import { memberToObjectWorker, useDataStore } from '@/stores/data';
import { useUiStore } from '@/stores/ui';
import TopBar from '@/components/ui/TopBar.vue';
import BigButton from '@/components/ui/BigButton.vue';
import Skeleton from '@/components/ui/Skeleton.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import SwipeRow from '@/components/SwipeRow.vue';
import PayChip from '@/components/PayChip.vue';
import PayTypeSheet from '@/components/PayTypeSheet.vue';
import ConfirmSheet from '@/components/ui/ConfirmSheet.vue';
import LoadError from '@/components/LoadError.vue';

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const f = useFmt();
const data = useDataStore();
const ui = useUiStore();
const { share, busy } = useShareWorker();
const router = useRouter();

onMounted(() => data.load());

const worker = computed(() => data.workerById.get(props.id));
const name = ref('');
const role = ref<RoleTag>('shogird');
const phone = ref('');

// Odam yangilansa (masalan, to‘lov turi saqlansa) saqlanmagan tahrir yo‘qolmasin:
// faqat foydalanuvchi o‘zgartirmagan maydonlar yangilanadi
watch(
  worker,
  (w, prev) => {
    if (!w) return;
    const fresh = !prev || prev.id !== w.id;
    if (fresh || name.value === prev.name) name.value = w.name;
    if (fresh || role.value === prev.roleTag) role.value = w.roleTag;
    if (fresh || phone.value === (prev.phone ?? '')) phone.value = w.phone ?? '';
  },
  { immediate: true },
);

function syncForm() {
  const w = worker.value;
  if (!w) return;
  name.value = w.name;
  role.value = w.roleTag;
  phone.value = w.phone ?? '';
}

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
  if (ok) {
    syncForm(); // bosh harf bilan yozilgan ism maydonga qaytadi
    ui.toast(t('person.saved'), 'ok');
  }
}

/** Eski tugagan obyektlar ham ko‘rsatiladi — ularning davomati shu yerda yuklanadi */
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

// --- to‘lov (qanday ishlaydi, qancha) ---
/** null — umumiy (yangi obyektlar uchun taklif), aks holda shu obyektdagi to‘lov */
const payFor = ref<ObjectWorker | null>(null);
const payOpen = ref(false);
const payCur = computed<{ payType: PayType; value: number }>(() => {
  const ow = payFor.value;
  if (ow)
    return { payType: ow.payType, value: ow.payType === 'percent' ? (ow.percent ?? 0) : ow.rate };
  return {
    payType: worker.value?.defaultPayType ?? 'daily',
    value: worker.value?.defaultRate ?? 0,
  };
});

function memberOf(siteId: string): ObjectWorker | undefined {
  return data.objectWorkers.find((o) => o.objectId === siteId && o.workerId === props.id);
}

function openPay(ow: ObjectWorker | null) {
  payFor.value = ow;
  payOpen.value = true;
}

async function savePay(v: { payType: PayType; value: number }) {
  const w = worker.value;
  if (!w) return;
  let ok = true;
  const ow = payFor.value;
  if (ow) {
    const next = memberToObjectWorker(ow.objectId, { workerId: w.id, ...v }, ow.isHelper);
    ok = await data.saveObjectWorker({ ...next, pieceAmount: ow.pieceAmount });
  }
  // Oxirgi tanlangani — keyingi obyektlarda ham shu taklif qilinadi
  if (ok && (w.defaultPayType !== v.payType || w.defaultRate !== v.value)) {
    ok = await data.saveWorker({ ...w, defaultPayType: v.payType, defaultRate: v.value });
  }
  if (ok) ui.toast(t('person.saved'), 'ok');
}

// --- o‘chirish ---
const delOpen = ref(false);
const delLines = computed(() => {
  const w = worker.value;
  if (!w) return [];
  const days = data.attendance
    .filter((a) => a.workerId === w.id)
    .reduce((n, a) => n + (a.status === 'full' ? 1 : a.status === 'half' ? 0.5 : 0), 0);
  const pays = data.payments.filter((p) => p.workerId === w.id).length;
  const lines = [t('person.deleteWarn', { name: w.name })];
  if (days > 0 && pays > 0) lines.push(t('person.deleteData', { days: f.days(days), n: pays }));
  else if (days > 0) lines.push(t('person.deleteDays', { days: f.days(days) }));
  else if (pays > 0) lines.push(t('person.deletePays', { n: pays }));
  lines.push(t('common.noUndo'));
  return lines;
});

async function deletePerson(): Promise<boolean> {
  const ok = await data.deleteWorker(props.id);
  if (ok) {
    ui.toast(t('person.deleted'));
    void router.replace(paths.people);
  }
  return ok;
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
        <div>
          <span class="label">{{ t('person.pay') }}</span>
          <div class="flex items-center gap-3">
            <PayChip
              :pay-type="worker.defaultPayType"
              :value="worker.defaultRate"
              @click="openPay(null)"
            />
            <span class="min-w-0 flex-1 text-14 text-muted">{{ t('person.payHint') }}</span>
          </div>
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
        <div v-for="{ site, row } in bySite" :key="site.id" class="card overflow-hidden">
          <RouterLink :to="paths.site(site.id, 'money')" class="flex items-center gap-3 p-4 pb-3">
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
                <p
                  class="text-13"
                  :class="row.remaining < 0 ? 'font-semibold text-bad' : 'text-muted'"
                >
                  {{ row.remaining < 0 ? t('money.overpaid') : t('money.remains') }}
                </p>
                <p
                  class="text-20 font-extrabold tabular-nums"
                  :class="
                    row.remaining < 0
                      ? 'text-bad'
                      : row.remaining > 0
                        ? 'text-accent'
                        : 'text-muted'
                  "
                >
                  {{ f.money(Math.abs(row.remaining)) }}
                </p>
              </template>
            </div>
          </RouterLink>
          <div
            v-if="memberOf(site.id)"
            class="flex items-center justify-between gap-3 border-t border-line px-4 py-2"
          >
            <span class="text-14 font-semibold text-muted">{{ t('person.payHere') }}</span>
            <PayChip
              :pay-type="memberOf(site.id)!.payType"
              :value="
                memberOf(site.id)!.payType === 'percent'
                  ? (memberOf(site.id)!.percent ?? 0)
                  : memberOf(site.id)!.rate
              "
              @click="openPay(memberOf(site.id)!)"
            />
          </div>
        </div>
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

      <BigButton variant="danger-soft" size="md" class="mt-8" @click="delOpen = true">
        <Trash2 :size="20" :stroke-width="2.25" />{{ t('person.delete') }}
      </BigButton>

      <PayTypeSheet
        v-model:open="payOpen"
        :name="worker.name"
        :pay-type="payCur.payType"
        :value="payCur.value"
        @save="savePay"
      />
      <ConfirmSheet
        v-model:open="delOpen"
        :title="t('person.deleteTitle', { name: worker.name })"
        :lines="delLines"
        :confirm-label="t('person.deleteYes')"
        :action="deletePerson"
      />
    </template>

    <div v-else class="pt-6">
      <Skeleton v-if="data.status !== 'ready'" :h="100" :rows="4" />
      <EmptyState v-else :title="t('person.notFound')" />
    </div>
  </main>
</template>
