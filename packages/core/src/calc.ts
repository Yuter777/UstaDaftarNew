import { ARCHIVE_AFTER_DAYS, WORK_DAYS_PER_MONTH } from './constants.ts';
import { daysBetween } from './dates.ts';
import { toUzs } from './money.ts';
import type { Attendance, DayStatus, ObjectWorker, PayType, Payment, Site } from './types.ts';

export function dayValue(status: DayStatus): number {
  return status === 'full' ? 1 : status === 'half' ? 0.5 : 0;
}

/** Ishlagan kunlar: full = 1, half = 0.5, absent = 0 */
export function workedDays(attendance: readonly Attendance[]): number {
  return attendance.reduce((s, a) => s + dayValue(a.status), 0);
}

export function overtimeHours(attendance: readonly Attendance[]): number {
  return attendance.reduce((s, a) => s + (a.overtimeHours || 0), 0);
}

export function overtimeTotal(
  attendance: readonly Attendance[],
  site: Pick<Site, 'overtimeRatePerHour'>,
): number {
  return Math.round(overtimeHours(attendance) * site.overtimeRatePerHour);
}

function ownAttendance(
  ow: Pick<ObjectWorker, 'workerId' | 'objectId'>,
  attendance: readonly Attendance[],
): Attendance[] {
  return attendance.filter((a) => a.workerId === ow.workerId && a.objectId === ow.objectId);
}

/**
 * Bitta odamning shu obyektdagi hisobi (UZS).
 * Foizchilar uchun `null` — ular `settleSite` da hisoblanadi.
 * Ishbay — `pieceAmount` (kiritilmagan bo‘lsa 0).
 */
export function earnedFor(
  ow: ObjectWorker,
  attendance: readonly Attendance[],
  site: Pick<Site, 'overtimeRatePerHour'>,
): number | null {
  const own = ownAttendance(ow, attendance);
  const days = workedDays(own);
  const ot = overtimeTotal(own, site);
  switch (ow.payType) {
    case 'daily':
      return Math.round(days * ow.rate + ot);
    case 'monthly':
      return Math.round((ow.rate / WORK_DAYS_PER_MONTH) * days + ot);
    case 'piece':
      return Math.round(ow.pieceAmount ?? 0);
    case 'percent':
      return null;
  }
}

export function paidTo(workerId: string, objectId: string, payments: readonly Payment[]): number {
  return payments
    .filter((p) => p.direction === 'out' && p.workerId === workerId && p.objectId === objectId)
    .reduce((s, p) => s + toUzs(p.money), 0);
}

export function clientPaid(objectId: string, payments: readonly Payment[]): number {
  return payments
    .filter((p) => p.direction === 'in' && p.objectId === objectId)
    .reduce((s, p) => s + toUzs(p.money), 0);
}

export function siteTotalUzs(site: Pick<Site, 'total'>): number | null {
  return site.total ? toUzs(site.total) : null;
}

export type SettleWarning = 'percentSumNot100' | 'poolNegative' | 'noTotal';

export interface SettleRow {
  workerId: string;
  payType: PayType;
  isHelper: boolean;
  rate: number;
  percent?: number;
  pieceAmount?: number;
  days: number;
  overtimeHours: number;
  /** null — foizchi va ish tugamagan yoki obyekt summasi yo‘q ("ish tugagach") */
  earned: number | null;
  /** Foizchining ulushi (tasdiqlashdan oldin ko‘rsatish uchun). Boshqalarda null. */
  share: number | null;
  paid: number;
  /** earned − paid; earned null bo‘lsa null. Manfiy — ortiqcha berilgan. */
  remaining: number | null;
}

export interface Settlement {
  rows: SettleRow[];
  totalUzs: number | null;
  /** Kunlik + oylik + ishbay jami ("Ayriladi") */
  fixedTotal: number;
  /** totalUzs − fixedTotal; summa yo‘q bo‘lsa null */
  pool: number | null;
  /** Foizchilarga taqsimlanmagan qism ("brigadaga qoladi") */
  unallocated: number | null;
  percentSum: number;
  clientPaid: number;
  clientDebt: number | null;
  warnings: SettleWarning[];
}

export interface SettleOptions {
  /** Ish tugadi ekrani: tasdiqlashdan oldin ham foizchilarni hisoblash */
  asFinished?: boolean;
}

export function settleSite(
  site: Site,
  objectWorkers: readonly ObjectWorker[],
  attendance: readonly Attendance[],
  payments: readonly Payment[],
  opts: SettleOptions = {},
): Settlement {
  const ows = objectWorkers.filter((o) => o.objectId === site.id);
  const finished = opts.asFinished === true || site.status === 'finished';
  // Obyekt muddatidan tashqaridagi davomat hisobga kirmaydi
  attendance = attendance.filter(
    (a) =>
      a.objectId === site.id &&
      a.date >= site.startDate &&
      (!site.endDate || a.date <= site.endDate),
  );
  const totalUzs = siteTotalUzs(site);
  const warnings: SettleWarning[] = [];

  const base = ows.map((ow) => {
    const own = ownAttendance(ow, attendance);
    return {
      ow,
      days: workedDays(own),
      overtimeHours: overtimeHours(own),
      fixed: earnedFor(ow, attendance, site),
      paid: paidTo(ow.workerId, site.id, payments),
    };
  });

  const fixedTotal = base.reduce((s, b) => s + (b.fixed ?? 0), 0);
  const pool = totalUzs === null ? null : totalUzs - fixedTotal;
  const percentWorkers = base.filter((b) => b.ow.payType === 'percent');
  const percentSum = percentWorkers.reduce((s, b) => s + (b.ow.percent ?? 0), 0);

  if (totalUzs === null) warnings.push('noTotal');
  if (pool !== null && pool < 0) warnings.push('poolNegative');
  if (percentWorkers.length > 0 && Math.abs(percentSum - 100) > 1e-9) {
    warnings.push('percentSumNot100');
  }

  const rows: SettleRow[] = base.map((b) => {
    let share: number | null = null;
    if (b.ow.payType === 'percent' && pool !== null) {
      share = Math.round((Math.max(pool, 0) * (b.ow.percent ?? 0)) / 100);
    }
    const earned = b.ow.payType === 'percent' ? (finished ? share : null) : b.fixed;
    return {
      workerId: b.ow.workerId,
      payType: b.ow.payType,
      isHelper: b.ow.isHelper,
      rate: b.ow.rate,
      percent: b.ow.percent,
      pieceAmount: b.ow.pieceAmount,
      days: b.days,
      overtimeHours: b.overtimeHours,
      earned,
      share,
      paid: b.paid,
      remaining: earned === null ? null : earned - b.paid,
    };
  });

  const allocated = rows.reduce((s, r) => s + (r.share ?? 0), 0);
  const unallocated = pool === null ? null : Math.max(pool, 0) - allocated;
  const cPaid = clientPaid(site.id, payments);

  return {
    rows,
    totalUzs,
    fixedTotal,
    pool,
    unallocated,
    percentSum,
    clientPaid: cPaid,
    clientDebt: totalUzs === null ? null : totalUzs - cPaid,
    warnings,
  };
}

export interface SiteBundle {
  site: Site;
  objectWorkers: readonly ObjectWorker[];
  attendance: readonly Attendance[];
  payments: readonly Payment[];
}

export interface WorkerBalance {
  earned: number;
  paid: number;
  /** Faqat hisobi ma'lum obyektlar bo‘yicha: earned − paid */
  remaining: number;
  /** Hisobi hali noma'lum (foiz, ish tugamagan) obyektlar bor */
  pending: boolean;
  perSite: { siteId: string; row: SettleRow }[];
}

/** Bir odamning berilgan obyektlar bo‘yicha jami hisobi */
export function balanceForWorker(workerId: string, bundles: readonly SiteBundle[]): WorkerBalance {
  const res: WorkerBalance = { earned: 0, paid: 0, remaining: 0, pending: false, perSite: [] };
  for (const b of bundles) {
    const s = settleSite(b.site, b.objectWorkers, b.attendance, b.payments);
    const row = s.rows.find((r) => r.workerId === workerId);
    if (!row) continue;
    res.perSite.push({ siteId: b.site.id, row });
    res.paid += row.paid;
    if (row.earned === null) {
      res.pending = true;
    } else {
      res.earned += row.earned;
      res.remaining += row.earned - row.paid;
    }
  }
  return res;
}

/** Tugash sanasi (default): eng oxirgi full|half davomat sanasi */
export function defaultEndDate(
  attendance: readonly Attendance[],
  objectId?: string,
): string | undefined {
  let last: string | undefined;
  for (const a of attendance) {
    if (objectId && a.objectId !== objectId) continue;
    if (a.status === 'absent') continue;
    if (!last || a.date > last) last = a.date;
  }
  return last;
}

/** Arxiv: finished va finishedAt dan 2 kun o‘tgan */
export function isArchived(site: Pick<Site, 'status' | 'finishedAt'>, today: string): boolean {
  if (site.status !== 'finished' || !site.finishedAt) return false;
  return daysBetween(site.finishedAt.slice(0, 10), today) >= ARCHIVE_AFTER_DAYS;
}

/** Kech qolish soat narxi uchun default: eng ko‘p uchraydigan kunlik stavka / 8 */
export function defaultOvertimeRate(
  objectWorkers: readonly Pick<ObjectWorker, 'payType' | 'rate'>[],
): number {
  const counts = new Map<number, number>();
  for (const o of objectWorkers) {
    if (o.payType !== 'daily' || !o.rate) continue;
    counts.set(o.rate, (counts.get(o.rate) ?? 0) + 1);
  }
  let best = 0;
  let bestCount = 0;
  for (const [rate, c] of counts) {
    if (c > bestCount || (c === bestCount && rate > best)) {
      best = rate;
      bestCount = c;
    }
  }
  return Math.round(best / 8);
}

/** Davomat katagi bosilganda: bo‘sh → full → half → absent → bo‘sh */
export function nextDayStatus(s: DayStatus | null): DayStatus | null {
  switch (s) {
    case null:
      return 'full';
    case 'full':
      return 'half';
    case 'half':
      return 'absent';
    case 'absent':
      return null;
  }
}

/** Kech qolish chipi: 0 → 1 → 2 → 3 → 0 */
export function nextOvertime(h: number): number {
  return h >= 3 ? 0 : h + 1;
}
