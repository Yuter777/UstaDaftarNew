/**
 * Offline navbat: yozish amallari ketma-ket (FIFO) yuboriladi.
 * - Internet yo‘q / server vaqtincha ishlamayapti → amal localStorage’da qoladi, keyin qayta yuboriladi.
 *   Bu holda `enqueue` muvaffaqiyatli tugaydi (UI optimistic holatda qoladi).
 * - Doimiy xato (RLS, constraint) → amal tashlanadi, `enqueue` xato beradi (UI orqaga qaytaradi).
 * - Bir xil kalitli kutilayotgan amal yangisi bilan almashtiriladi (masalan katakni 3 marta bosish = 1 so‘rov).
 * - Odam/obyekt o‘chirilsa, unga tegishli kutilayotgan amallar tashlanadi (`discard`).
 */
import type {
  Attendance,
  AttendanceChange,
  ObjectWorker,
  Payment,
  Site,
  Team,
  Worker,
} from '@usta/core';
import type { TeamData } from './repo';

export type Op =
  | { kind: 'team'; team: Team }
  | { kind: 'worker'; worker: Worker }
  | { kind: 'workerDel'; id: string }
  | { kind: 'site'; site: Site }
  | { kind: 'siteDel'; id: string }
  | { kind: 'ow'; ow: ObjectWorker }
  | { kind: 'owDel'; objectId: string; workerId: string }
  | { kind: 'att'; att: Attendance }
  | { kind: 'attDel'; objectId: string; workerId: string; date: string }
  | { kind: 'pay'; payment: Payment; teamId: string }
  | { kind: 'payDel'; id: string }
  | { kind: 'revoke'; workerId: string }
  | { kind: 'attChange'; change: AttendanceChange; teamId: string };

export function opKey(op: Op): string {
  switch (op.kind) {
    case 'team':
      return `team:${op.team.id}`;
    case 'worker':
      return `worker:${op.worker.id}`;
    case 'workerDel':
      return `worker:${op.id}`;
    case 'site':
      return `site:${op.site.id}`;
    case 'siteDel':
      return `site:${op.id}`;
    case 'ow':
      return `ow:${op.ow.objectId}|${op.ow.workerId}`;
    case 'owDel':
      return `ow:${op.objectId}|${op.workerId}`;
    case 'att':
      return `att:${op.att.objectId}|${op.att.workerId}|${op.att.date}`;
    case 'attDel':
      return `att:${op.objectId}|${op.workerId}|${op.date}`;
    case 'pay':
      return `pay:${op.payment.id}`;
    case 'payDel':
      return `pay:${op.id}`;
    case 'revoke':
      return `revoke:${op.workerId}`;
    case 'attChange':
      return `attChange:${op.change.id}`;
  }
}

/** Amal qaysi odam / obyektga tegishli (o‘chirilganda kutilayotgan amallarni tashlash uchun) */
export function opRefs(op: Op): { workerId?: string; siteId?: string } {
  switch (op.kind) {
    case 'worker':
      return { workerId: op.worker.id };
    case 'workerDel':
      return { workerId: op.id };
    case 'site':
      return { siteId: op.site.id };
    case 'siteDel':
      return { siteId: op.id };
    case 'ow':
      return { workerId: op.ow.workerId, siteId: op.ow.objectId };
    case 'owDel':
    case 'attDel':
      return { workerId: op.workerId, siteId: op.objectId };
    case 'att':
      return { workerId: op.att.workerId, siteId: op.att.objectId };
    case 'pay':
      return { workerId: op.payment.workerId, siteId: op.payment.objectId };
    case 'revoke':
      return { workerId: op.workerId };
    case 'attChange':
      return { workerId: op.change.workerId, siteId: op.change.objectId };
    case 'team':
    case 'payDel':
      return {};
  }
}

function upsert<T>(list: T[], item: T, match: (x: T) => boolean): void {
  const i = list.findIndex(match);
  if (i >= 0) list[i] = item;
  else list.push(item);
}

/** Davomat ro‘yxatiga kutilayotgan amalni qo‘llash; davomatga oid bo‘lmagan amal o‘zgartirmaydi */
export function applyAttendanceOp(list: Attendance[], op: Op): Attendance[] {
  if (op.kind === 'att') {
    const { objectId, workerId, date } = op.att;
    upsert(
      list,
      op.att,
      (x) => x.objectId === objectId && x.workerId === workerId && x.date === date,
    );
    return list;
  }
  if (op.kind === 'attDel') {
    return list.filter(
      (x) => !(x.objectId === op.objectId && x.workerId === op.workerId && x.date === op.date),
    );
  }
  return list;
}

/** Kutilayotgan amalni serverdan kelgan ma’lumot ustiga qo‘llash (offline o‘zgarishlar ko‘rinib tursin) */
export function applyOp(d: TeamData, op: Op): void {
  switch (op.kind) {
    case 'team':
      if (d.team.id === op.team.id) d.team = op.team;
      return;
    case 'worker':
      return upsert(d.workers, op.worker, (x) => x.id === op.worker.id);
    case 'workerDel':
      return removeWorker(d, op.id);
    case 'site':
      return upsert(d.sites, op.site, (x) => x.id === op.site.id);
    case 'siteDel':
      return removeSite(d, op.id);
    case 'ow':
      return upsert(
        d.objectWorkers,
        op.ow,
        (x) => x.objectId === op.ow.objectId && x.workerId === op.ow.workerId,
      );
    case 'owDel':
      d.objectWorkers = d.objectWorkers.filter(
        (x) => !(x.objectId === op.objectId && x.workerId === op.workerId),
      );
      return;
    case 'att':
    case 'attDel':
      d.attendance = applyAttendanceOp(d.attendance, op);
      return;
    case 'pay':
      return upsert(d.payments, op.payment, (x) => x.id === op.payment.id);
    case 'payDel':
      d.payments = d.payments.filter((x) => x.id !== op.id);
      return;
    case 'revoke':
      for (const l of d.links) if (l.workerId === op.workerId) l.revoked = true;
      return;
    case 'attChange':
      return; // tarix alohida o‘qiladi
  }
}

/** Odam va unga tegishli hamma narsa (bazadagi `on delete cascade` bilan bir xil) */
export function removeWorker(d: TeamData, id: string): void {
  d.workers = d.workers.filter((x) => x.id !== id);
  d.objectWorkers = d.objectWorkers.filter((x) => x.workerId !== id);
  d.attendance = d.attendance.filter((x) => x.workerId !== id);
  d.payments = d.payments.filter((x) => x.workerId !== id);
  d.links = d.links.filter((x) => x.workerId !== id);
}

/** Obyekt va unga tegishli hamma narsa */
export function removeSite(d: TeamData, id: string): void {
  d.sites = d.sites.filter((x) => x.id !== id);
  d.objectWorkers = d.objectWorkers.filter((x) => x.objectId !== id);
  d.attendance = d.attendance.filter((x) => x.objectId !== id);
  d.payments = d.payments.filter((x) => x.objectId !== id);
  if (d.deferredSiteIds) d.deferredSiteIds = d.deferredSiteIds.filter((x) => x !== id);
}

interface Item {
  id: number;
  op: Op;
}

export interface QueueDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  key: string;
  exec: (op: Op) => Promise<void>;
  isTransient: (e: unknown) => boolean;
  /** Oldin "keyin yuboriladi" deb qabul qilingan amal doimiy xato bilan tashlandi */
  onDropped?: (op: Op, e: unknown) => void;
  /** Kutilayotgan amallar soni o‘zgardi */
  onChange?: (pending: number) => void;
  /** Sekin tarmoqda shuncha ms dan keyin amal «qabul qilindi» deyiladi (fonda yuboriladi) */
  maxWaitMs?: number;
}

export interface OfflineQueue {
  enqueue(op: Op): Promise<void>;
  flush(): Promise<void>;
  pending(): Op[];
  /** Hali yuborilmagan (va hozir yuborilayotgan emas) mos amallarni olib tashlash */
  discard(match: (op: Op) => boolean): void;
}

export function createQueue(deps: QueueDeps): OfflineQueue {
  let items: Item[] = [];
  try {
    const raw = deps.storage.getItem(deps.key);
    if (raw) items = JSON.parse(raw) as Item[];
  } catch {
    items = [];
  }
  if (items.length) deps.onChange?.(items.length);
  let seq = items.reduce((m, i) => Math.max(m, i.id), 0);
  let inFlight: number | null = null;
  let running: Promise<void> | null = null;
  const waiters = new Map<number, { resolve: () => void; reject: (e: unknown) => void }>();

  function save(): void {
    deps.onChange?.(items.length);
    try {
      deps.storage.setItem(deps.key, JSON.stringify(items));
    } catch {
      // localStorage to‘la — navbat xotirada qoladi
    }
  }

  function settle(id: number, err?: unknown): boolean {
    const w = waiters.get(id);
    if (!w) return false;
    waiters.delete(id);
    if (err === undefined) w.resolve();
    else w.reject(err);
    return true;
  }

  async function run(): Promise<void> {
    while (items.length) {
      const it = items[0] as Item;
      inFlight = it.id;
      try {
        await deps.exec(it.op);
        items.shift();
        save();
        settle(it.id);
      } catch (e) {
        if (deps.isTransient(e)) {
          // Keyinroq qayta urinamiz — kutayotganlarning hammasi "qabul qilindi"
          for (const id of [...waiters.keys()]) settle(id);
          return;
        }
        items.shift();
        save();
        if (!settle(it.id, e)) deps.onDropped?.(it.op, e);
      } finally {
        inFlight = null;
      }
    }
  }

  function start(): Promise<void> {
    if (!running) {
      running = run().finally(() => {
        running = null;
      });
    }
    return running;
  }

  /** Hozirgi aylanish tugagach yana bir marta urinadi (navbat bo‘sh bo‘lmasa) */
  function flush(): Promise<void> {
    if (running) return running.then(() => (items.length ? start() : undefined));
    return start();
  }

  return {
    enqueue(op) {
      const key = opKey(op);
      const same = items.find((i) => i.id !== inFlight && opKey(i.op) === key);
      const id = ++seq;
      if (same) {
        // eski amal endi kerak emas — uning kutuvchisi ham muvaffaqiyatli tugaydi
        settle(same.id);
        same.id = id;
        same.op = op;
      } else {
        items.push({ id, op });
      }
      save();
      const p = new Promise<void>((resolve, reject) => waiters.set(id, { resolve, reject }));
      if (deps.maxWaitMs) setTimeout(() => settle(id), deps.maxWaitMs);
      void flush();
      return p;
    },
    flush,
    pending: () => items.map((i) => i.op),
    discard(match) {
      const keep: Item[] = [];
      for (const it of items) {
        if (it.id !== inFlight && match(it.op)) settle(it.id);
        else keep.push(it);
      }
      if (keep.length === items.length) return;
      items = keep;
      save();
    },
  };
}
