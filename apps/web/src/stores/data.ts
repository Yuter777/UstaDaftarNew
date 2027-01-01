import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  balanceForWorker,
  formatName,
  isOldFinished,
  nextDayStatus,
  settleSite,
  toIsoDate,
  type Attendance,
  type AttendanceChange,
  type DayStatus,
  type Money,
  type ObjectWorker,
  type PayType,
  type Payment,
  type RoleTag,
  type SettleOptions,
  type ShareLink,
  type Site,
  type Team,
  type Worker,
} from '@usta/core';
import { getRepo } from '@/data';
import { replaceSiteAttendance } from '@/data/attendanceScope';
import type { TeamData } from '@/data';
import { i18n } from '@/i18n';
import { newId } from '@/lib/id';
import { isNative } from '@/lib/native';
import { useUiStore } from './ui';

export interface MemberInput {
  workerId: string;
  payType: PayType;
  /** daily/monthly: so‘m; percent: %; piece: 0 */
  value: number;
}

export interface NewSiteInput {
  name: string;
  startDate: string;
  members: MemberInput[];
  clientName?: string;
  clientPhone?: string;
}

export interface NewPaymentInput {
  objectId: string;
  workerId?: string;
  direction: Payment['direction'];
  money: Money;
  paidAt: string;
}

export interface FinishInput {
  endDate: string;
  /** Obyekt summasi — faqat umumiy summa (m² × narx olib tashlangan) */
  total: Money;
  pieceAmounts: Record<string, number>;
}

export function memberToObjectWorker(
  objectId: string,
  m: MemberInput,
  isHelper = false,
): ObjectWorker {
  if (m.payType === 'percent') {
    return {
      objectId,
      workerId: m.workerId,
      payType: 'percent',
      rate: 0,
      percent: m.value,
      isHelper,
    };
  }
  if (m.payType === 'piece') {
    return { objectId, workerId: m.workerId, payType: 'piece', rate: 0, isHelper };
  }
  return { objectId, workerId: m.workerId, payType: m.payType, rate: m.value, isHelper };
}

/** Ilovaga qaytilganda shundan eski ma’lumot serverdan yangilanadi */
const REFRESH_AFTER_MS = 5 * 60_000;

const attKey = (siteId: string, workerId: string, date: string) => `${siteId}|${workerId}|${date}`;

export const useDataStore = defineStore('data', () => {
  const repo = getRepo();

  const team = ref<Team | null>(null);
  const workers = ref<Worker[]>([]);
  const sites = ref<Site[]>([]);
  const objectWorkers = ref<ObjectWorker[]>([]);
  const attendance = ref<Attendance[]>([]);
  const payments = ref<Payment[]>([]);
  const links = ref<ShareLink[]>([]);
  /** Davomat tarixi (o‘tgan kun o‘zgarishlari) — obyekt tarixini ochganda yuklanadi */
  const changes = ref<AttendanceChange[]>([]);
  /** Davomati hali yuklanmagan (eski tugagan) obyektlar — `ensureAttendance` yuklaydi */
  const deferred = ref(new Set<string>());
  const attInflight = new Map<string, Promise<boolean>>();
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const today = ref(toIsoDate(new Date()));

  // Kun almashsa (ilova ochiq qolgan bo‘lsa) "bugun" yangilansin
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      today.value = toIsoDate(new Date());
      // Android ilova kunlab yopilmaydi — qaytilganda eskirgan ma’lumot yangilanadi
      if (isNative && Date.now() - refreshedAt > REFRESH_AFTER_MS) void refresh();
    });
  }

  // Oflayn yozilgan amal keyin server tomonidan rad etilsa — ma’lumotni qayta yuklaymiz
  if (typeof window !== 'undefined') {
    window.addEventListener('usta:sync-dropped', () => {
      useUiStore().toast(i18n.global.t('errors.syncFailed'), 'error');
      void load(true);
    });
    // Internet qaytdi: kutilayotganlar yuboriladi (loadTeamData) va hammasi yangilanadi
    window.addEventListener('online', () => void refresh());
  }

  /** Chiqish (logout) dan keyin kelgan eski javob qo‘llanmasin */
  let generation = 0;
  let refreshing = false;
  let refreshedAt = 0;

  function apply(d: Omit<TeamData, 'team'> & { team: Team | null }) {
    team.value = d.team;
    workers.value = d.workers;
    sites.value = d.sites;
    objectWorkers.value = d.objectWorkers;
    attendance.value = d.attendance;
    deferred.value = new Set(d.deferredSiteIds ?? []);
    payments.value = d.payments;
    links.value = d.links;
    // Eski obyekt qayta ochilgan, lekin telefondagi nusxada davomati yo‘q — darhol olamiz
    const reopened = d.sites.filter((s) => s.status === 'active' && deferred.value.has(s.id));
    if (reopened.length) void ensureAttendance(reopened.map((s) => s.id));
  }

  async function load(force = false): Promise<void> {
    if (status.value === 'loading') return;
    if (status.value === 'ready' && !force) return;
    // Android: telefondagi nusxa darhol ochiladi, yangisi fonda keladi
    const cached = force ? null : repo.cachedTeamData?.();
    if (cached) {
      apply(cached);
      status.value = 'ready';
      void refresh();
      return;
    }
    status.value = 'loading';
    const gen = generation;
    try {
      const d = await repo.loadTeamData();
      if (gen !== generation) return;
      apply(d);
      refreshedAt = Date.now();
      status.value = 'ready';
    } catch {
      if (gen === generation) status.value = 'error';
    }
  }

  /** Ekranni «yuklanmoqda» holatiga o‘tkazmasdan serverdan yangilash */
  async function refresh(): Promise<void> {
    if (status.value === 'error') return load(true);
    if (status.value !== 'ready' || refreshing) return;
    refreshing = true;
    const gen = generation;
    try {
      const d = await repo.loadTeamData();
      if (gen !== generation) return;
      // Ochib qo‘yilgan eski obyekt davomati ekrandan yo‘qolmasin
      const known = new Set(sites.value.map((s) => s.id));
      const keep = new Set(
        (d.deferredSiteIds ?? []).filter((id) => known.has(id) && !deferred.value.has(id)),
      );
      const kept = attendance.value.filter((a) => keep.has(a.objectId));
      apply({
        ...d,
        attendance: replaceSiteAttendance(d.attendance, keep, kept),
        deferredSiteIds: (d.deferredSiteIds ?? []).filter((id) => !keep.has(id)),
      });
      refreshedAt = Date.now();
    } catch {
      // ekrandagi ma’lumot qoladi
    } finally {
      refreshing = false;
    }
  }

  /** Akkauntdan chiqilganda: keyingi foydalanuvchi eskisining ma’lumotini ko‘rmasin */
  function reset(): void {
    generation++;
    apply({
      team: null,
      workers: [],
      sites: [],
      objectWorkers: [],
      attendance: [],
      payments: [],
      links: [],
    });
    changes.value = [];
    status.value = 'idle';
  }

  /** Shu obyektning davomati xotirada bormi (eski tugaganlarniki kerak bo‘lganda yuklanadi) */
  function hasAttendance(siteId: string): boolean {
    return !deferred.value.has(siteId);
  }

  /** Eski tugagan obyektlar davomatini yuklash (bir obyekt bir marta). false — internet yo‘q */
  async function ensureAttendance(siteIds: Iterable<string>): Promise<boolean> {
    const need = [...new Set(siteIds)].filter((id) => deferred.value.has(id));
    const fresh = need.filter((id) => !attInflight.has(id));
    if (fresh.length) {
      const p = repo
        .loadAttendance(fresh)
        .then((rows) => {
          attendance.value = replaceSiteAttendance(attendance.value, fresh, rows);
          for (const id of fresh) deferred.value.delete(id);
          return true;
        })
        .catch(() => false)
        .finally(() => {
          for (const id of fresh) attInflight.delete(id);
        });
      for (const id of fresh) attInflight.set(id, p);
    }
    const res = await Promise.all(need.map((id) => attInflight.get(id) ?? true));
    return res.every(Boolean);
  }

  // ---------- getters ----------
  const workerById = computed(() => new Map(workers.value.map((w) => [w.id, w])));
  const siteById = computed(() => new Map(sites.value.map((s) => [s.id, s])));

  const activeSites = computed(() =>
    sites.value
      .filter((s) => s.status === 'active')
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1)),
  );
  /** Tugagan obyektlar — hammasi, oxirgi tugagani tepada */
  const finishedSites = computed(() =>
    sites.value
      .filter((s) => s.status === 'finished')
      .sort((a, b) => ((a.finishedAt ?? '') < (b.finishedAt ?? '') ? 1 : -1)),
  );

  const attIndex = computed(() => {
    const m = new Map<string, Attendance>();
    for (const a of attendance.value) m.set(attKey(a.objectId, a.workerId, a.date), a);
    return m;
  });

  function getAttendance(siteId: string, workerId: string, date: string): Attendance | undefined {
    return attIndex.value.get(attKey(siteId, workerId, date));
  }

  /** Obyekt odamlari: avval asosiylar (qo‘shilgan tartibda), keyin yordamchilar */
  function membersOf(siteId: string): ObjectWorker[] {
    const list = objectWorkers.value.filter((o) => o.objectId === siteId);
    return [...list.filter((o) => !o.isHelper), ...list.filter((o) => o.isHelper)];
  }

  function attendanceOf(siteId: string): Attendance[] {
    return attendance.value.filter((a) => a.objectId === siteId);
  }

  function paymentsOf(siteId: string): Payment[] {
    return payments.value.filter((p) => p.objectId === siteId);
  }

  function settlement(siteId: string, opts?: SettleOptions) {
    const site = siteById.value.get(siteId);
    if (!site) return null;
    return settleSite(site, objectWorkers.value, attendance.value, payments.value, opts);
  }

  /** Bugungi holat: "Bugun 4/5" yoki belgilanmagan */
  function todayStatus(siteId: string): { present: number; total: number; marked: boolean } {
    const members = membersOf(siteId);
    let present = 0;
    let marked = false;
    let total = 0;
    for (const m of members) {
      const a = getAttendance(siteId, m.workerId, today.value);
      if (a) marked = true;
      if (!m.isHelper || a) total++;
      if (a && a.status !== 'absent') present++;
    }
    return { present, total, marked };
  }

  /** Odamning balansi: faol va yaqinda (2 kun ichida) tugagan obyektlar bo‘yicha */
  function balance(workerId: string) {
    const bundles = sites.value
      .filter((s) => !isOldFinished(s, today.value))
      .map((site) => ({
        site,
        objectWorkers: objectWorkers.value,
        attendance: attendance.value,
        payments: payments.value,
      }));
    return balanceForWorker(workerId, bundles);
  }

  /** Odam hozir qaysi obyektda (yoki null — "Bugun bo‘sh") */
  function currentSiteOf(workerId: string): Site | null {
    const active = activeSites.value;
    for (const s of active) {
      const a = getAttendance(s.id, workerId, today.value);
      if (a && a.status !== 'absent') return s;
    }
    const main = active.find((s) =>
      objectWorkers.value.some(
        (o) => o.objectId === s.id && o.workerId === workerId && !o.isHelper,
      ),
    );
    return main ?? null;
  }

  function sitesOfWorker(workerId: string): Site[] {
    const ids = new Set(
      objectWorkers.value.filter((o) => o.workerId === workerId).map((o) => o.objectId),
    );
    return sites.value.filter((s) => ids.has(s.id));
  }

  function activeLink(workerId: string): ShareLink | undefined {
    return links.value.find((l) => l.workerId === workerId && !l.revoked);
  }

  // ---------- optimistic yozish ----------
  async function persist(undo: () => void, op: () => Promise<void>): Promise<boolean> {
    try {
      await op();
      return true;
    } catch {
      undo();
      useUiStore().toast(i18n.global.t('errors.offline'), 'error');
      return false;
    }
  }

  function upsertLocal<T>(list: T[], item: T, match: (x: T) => boolean): () => void {
    const i = list.findIndex(match);
    if (i >= 0) {
      const prev = list[i] as T;
      list[i] = item;
      return () => {
        const j = list.findIndex(match);
        if (j >= 0) list[j] = prev;
      };
    }
    list.push(item);
    return () => {
      const j = list.findIndex(match);
      if (j >= 0) list.splice(j, 1);
    };
  }

  async function saveWorker(input: Worker): Promise<boolean> {
    const w: Worker = { ...input, name: formatName(input.name) };
    const undo = upsertLocal(workers.value, w, (x) => x.id === w.id);
    return persist(undo, () => repo.saveWorker(w));
  }

  async function addWorker(input: {
    name: string;
    roleTag: RoleTag;
    payType: PayType;
    rate: number;
    phone?: string;
  }): Promise<Worker | null> {
    if (!team.value) return null;
    const w: Worker = {
      id: newId(),
      teamId: team.value.id,
      name: formatName(input.name),
      roleTag: input.roleTag,
      phone: input.phone,
      defaultPayType: input.payType,
      defaultRate: input.rate,
    };
    return (await saveWorker(w)) ? w : null;
  }

  /** Hozirgi holat nusxasi — o‘chirish muvaffaqiyatsiz bo‘lsa qaytarish uchun */
  function snapshot() {
    return {
      workers: [...workers.value],
      sites: [...sites.value],
      objectWorkers: [...objectWorkers.value],
      attendance: [...attendance.value],
      payments: [...payments.value],
      links: [...links.value],
      changes: [...changes.value],
    };
  }

  function restore(s: ReturnType<typeof snapshot>) {
    workers.value = s.workers;
    sites.value = s.sites;
    objectWorkers.value = s.objectWorkers;
    attendance.value = s.attendance;
    payments.value = s.payments;
    links.value = s.links;
    changes.value = s.changes;
  }

  /** Odamni butunlay o‘chirish: obyektlardagi o‘rni, davomati, to‘lovlari, linklari bilan */
  async function deleteWorker(id: string): Promise<boolean> {
    const prev = snapshot();
    workers.value = workers.value.filter((x) => x.id !== id);
    objectWorkers.value = objectWorkers.value.filter((x) => x.workerId !== id);
    attendance.value = attendance.value.filter((x) => x.workerId !== id);
    payments.value = payments.value.filter((x) => x.workerId !== id);
    links.value = links.value.filter((x) => x.workerId !== id);
    changes.value = changes.value.filter((x) => x.workerId !== id);
    return persist(
      () => restore(prev),
      () => repo.deleteWorker(id),
    );
  }

  /** Obyektni butunlay o‘chirish: davomati, to‘lovlari, a’zolari bilan */
  async function deleteSite(id: string): Promise<boolean> {
    const prev = snapshot();
    sites.value = sites.value.filter((x) => x.id !== id);
    objectWorkers.value = objectWorkers.value.filter((x) => x.objectId !== id);
    attendance.value = attendance.value.filter((x) => x.objectId !== id);
    payments.value = payments.value.filter((x) => x.objectId !== id);
    changes.value = changes.value.filter((x) => x.objectId !== id);
    return persist(
      () => restore(prev),
      () => repo.deleteSite(id),
    );
  }

  async function saveSite(s: Site): Promise<boolean> {
    const undo = upsertLocal(sites.value, s, (x) => x.id === s.id);
    return persist(undo, () => repo.saveSite(s));
  }

  async function updateSite(id: string, patch: Partial<Site>): Promise<boolean> {
    const cur = siteById.value.get(id);
    if (!cur) return false;
    return saveSite({ ...cur, ...patch });
  }

  async function saveObjectWorker(ow: ObjectWorker): Promise<boolean> {
    const undo = upsertLocal(
      objectWorkers.value,
      ow,
      (x) => x.objectId === ow.objectId && x.workerId === ow.workerId,
    );
    return persist(undo, () => repo.saveObjectWorker(ow));
  }

  async function createSite(input: NewSiteInput): Promise<string | null> {
    if (!team.value) return null;
    const id = newId();
    const ows = input.members.map((m) => memberToObjectWorker(id, m));
    const site: Site = {
      id,
      teamId: team.value.id,
      name: input.name.trim(),
      startDate: input.startDate,
      status: 'active',
      totalMode: 'sum',
      clientName: formatName(input.clientName ?? '') || undefined,
      clientPhone: input.clientPhone?.trim() || undefined,
    };
    if (!(await saveSite(site))) return null;
    for (const ow of ows) await saveObjectWorker(ow);
    // Odamning oxirgi ishlatilgan turi/stavkasi — keyingi safar default
    for (const m of input.members) {
      const w = workerById.value.get(m.workerId);
      if (w && (w.defaultPayType !== m.payType || w.defaultRate !== m.value)) {
        await saveWorker({ ...w, defaultPayType: m.payType, defaultRate: m.value });
      }
    }
    return id;
  }

  async function removeFromSite(siteId: string, workerId: string): Promise<boolean> {
    const i = objectWorkers.value.findIndex(
      (o) => o.objectId === siteId && o.workerId === workerId,
    );
    if (i < 0) return false;
    const [prev] = objectWorkers.value.splice(i, 1);
    return persist(
      () => prev && objectWorkers.value.push(prev),
      () => repo.deleteObjectWorker(siteId, workerId),
    );
  }

  async function setAttendance(
    siteId: string,
    workerId: string,
    date: string,
    st: DayStatus | null,
  ): Promise<boolean> {
    const key = attKey(siteId, workerId, date);
    const prev = attIndex.value.get(key);
    const match = (x: Attendance) =>
      x.objectId === siteId && x.workerId === workerId && x.date === date;
    if (st === null) {
      if (!prev) return true;
      const i = attendance.value.findIndex(match);
      attendance.value.splice(i, 1);
      const ok = await persist(
        () => attendance.value.push(prev),
        () => repo.deleteAttendance(siteId, workerId, date),
      );
      if (ok) recordChange(siteId, workerId, date, prev.status, null);
      return ok;
    }
    const next: Attendance = { objectId: siteId, workerId, date, status: st };
    const undo = upsertLocal(attendance.value, next, match);
    const ok = await persist(undo, () => repo.saveAttendance(next));
    if (ok) recordChange(siteId, workerId, date, prev?.status ?? null, st);
    return ok;
  }

  /**
   * O‘tgan kunning belgisi o‘zgarsa — tarixga yoziladi (bugungi belgilash yozilmaydi,
   * aks holda tarix har kungi oddiy belgilar bilan to‘lib ketadi).
   */
  function recordChange(
    siteId: string,
    workerId: string,
    date: string,
    from: DayStatus | null,
    to: DayStatus | null,
  ) {
    if (date >= today.value || from === to) return;
    const c: AttendanceChange = {
      id: newId(),
      objectId: siteId,
      workerId,
      date,
      from,
      to,
      changedAt: new Date().toISOString(),
    };
    changes.value.unshift(c);
    // Tarix yordamchi ma’lumot: yozilmasa ham davomatning o‘zi saqlangan
    repo.saveAttendanceChange(c).catch(() => undefined);
  }

  function changesOf(siteId: string): AttendanceChange[] {
    return changes.value.filter((c) => c.objectId === siteId);
  }

  /** Obyekt tarixini serverdan olish (boshqa qurilmadagi o‘zgarishlar ham ko‘rinsin) */
  async function loadChanges(siteId: string): Promise<boolean> {
    try {
      const rows = await repo.loadAttendanceChanges(siteId);
      const ids = new Set(rows.map((c) => c.id));
      const local = changes.value.filter((c) => c.objectId === siteId && !ids.has(c.id));
      changes.value = [
        ...changes.value.filter((c) => c.objectId !== siteId),
        ...local,
        ...rows,
      ].sort((a, b) => (a.changedAt < b.changedAt ? 1 : a.changedAt > b.changedAt ? -1 : 0));
      return true;
    } catch {
      return false;
    }
  }

  /** Katak: bo‘sh → ✓ → ½ → ✕ → bo‘sh */
  function cycleAttendance(siteId: string, workerId: string, date: string): Promise<boolean> {
    const cur = getAttendance(siteId, workerId, date)?.status ?? null;
    return setAttendance(siteId, workerId, date, nextDayStatus(cur));
  }

  async function addPayment(input: NewPaymentInput): Promise<boolean> {
    const p: Payment = { id: newId(), ...input };
    payments.value.push(p);
    return persist(
      () => {
        payments.value = payments.value.filter((x) => x.id !== p.id);
      },
      () => repo.savePayment(p),
    );
  }

  /** Yozilgan to‘lovni o‘zgartirish (summa, valyuta, sana, kimga) — id o‘sha qoladi */
  async function updatePayment(p: Payment): Promise<boolean> {
    const undo = upsertLocal(payments.value, p, (x) => x.id === p.id);
    return persist(undo, () => repo.savePayment(p));
  }

  async function deletePayment(id: string): Promise<boolean> {
    const i = payments.value.findIndex((p) => p.id === id);
    if (i < 0) return false;
    const [prev] = payments.value.splice(i, 1);
    return persist(
      () => prev && payments.value.push(prev),
      () => repo.deletePayment(id),
    );
  }

  async function finishSite(id: string, f: FinishInput): Promise<boolean> {
    for (const [workerId, amount] of Object.entries(f.pieceAmounts)) {
      const ow = objectWorkers.value.find((o) => o.objectId === id && o.workerId === workerId);
      if (ow) await saveObjectWorker({ ...ow, pieceAmount: amount });
    }
    return updateSite(id, {
      status: 'finished',
      finishedAt: new Date().toISOString(),
      endDate: f.endDate,
      totalMode: 'sum',
      areaM2: undefined,
      pricePerM2: undefined,
      total: f.total,
    });
  }

  function reopenSite(id: string): Promise<boolean> {
    return updateSite(id, { status: 'active', finishedAt: undefined, endDate: undefined });
  }

  async function shareToken(workerId: string): Promise<string | null> {
    const existing = activeLink(workerId);
    if (existing) return existing.token;
    try {
      const link = await repo.createShareLink(workerId);
      links.value.push(link);
      return link.token;
    } catch {
      useUiStore().toast(i18n.global.t('errors.offline'), 'error');
      return null;
    }
  }

  async function revokeLinks(workerId: string): Promise<boolean> {
    const prev = links.value.map((l) => ({ ...l }));
    for (const l of links.value) if (l.workerId === workerId) l.revoked = true;
    return persist(
      () => {
        links.value = prev;
      },
      () => repo.revokeShareLinks(workerId),
    );
  }

  async function renameTeam(name: string): Promise<boolean> {
    if (!team.value) return false;
    const prev = team.value;
    team.value = { ...prev, name };
    const t = team.value;
    return persist(
      () => {
        team.value = prev;
      },
      () => repo.saveTeam(t),
    );
  }

  return {
    // state
    team,
    workers,
    sites,
    objectWorkers,
    attendance,
    payments,
    links,
    status,
    today,
    changes,
    // getters
    workerById,
    siteById,
    activeSites,
    finishedSites,
    hasAttendance,
    getAttendance,
    membersOf,
    attendanceOf,
    paymentsOf,
    settlement,
    todayStatus,
    balance,
    currentSiteOf,
    sitesOfWorker,
    activeLink,
    changesOf,
    // actions
    load,
    refresh,
    reset,
    ensureAttendance,
    addWorker,
    saveWorker,
    deleteWorker,
    deleteSite,
    loadChanges,
    createSite,
    updateSite,
    saveObjectWorker,
    removeFromSite,
    setAttendance,
    cycleAttendance,
    addPayment,
    updatePayment,
    deletePayment,
    finishSite,
    reopenSite,
    shareToken,
    revokeLinks,
    renameTeam,
  };
});
