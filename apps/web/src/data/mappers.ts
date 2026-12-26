/** DB qatorlari ↔ `@usta/core` tiplari */
import {
  formatName,
  type Attendance,
  type AttendanceChange,
  type ObjectWorker,
  type Payment,
  type ShareLink,
  type Site,
  type Team,
  type Worker,
} from '@usta/core';
import type {
  AttendanceChangeRow,
  AttendanceRow,
  PaymentRow,
  ShareLinkRow,
  SiteRow,
  SiteWorkerRow,
  TeamRow,
  WorkerRow,
} from './database.types';

const num = (v: number | string | null | undefined): number => Number(v ?? 0);
const opt = <T>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);
const optNum = (v: number | string | null | undefined): number | undefined =>
  v === null || v === undefined ? undefined : Number(v);

// ---------- o‘qish ----------
export const teamFromRow = (r: TeamRow): Team => ({ id: r.id, name: r.name });

export const workerFromRow = (r: WorkerRow): Worker => ({
  id: r.id,
  teamId: r.team_id,
  // Eski yozuvlar ham bosh harf bilan ko‘rinsin
  name: formatName(r.name),
  roleTag: r.role_tag,
  phone: opt(r.phone),
  defaultPayType: r.default_pay_type,
  defaultRate: num(r.default_rate),
});

export const siteFromRow = (r: SiteRow): Site => ({
  id: r.id,
  teamId: r.team_id,
  name: r.name,
  startDate: r.start_date,
  endDate: opt(r.end_date),
  status: r.status,
  finishedAt: opt(r.finished_at),
  totalMode: r.total_mode,
  areaM2: optNum(r.area_m2),
  pricePerM2: optNum(r.price_per_m2),
  total:
    r.total_amount === null
      ? undefined
      : {
          amount: num(r.total_amount),
          currency: r.total_currency ?? 'UZS',
          rateToUzs: num(r.total_rate_to_uzs ?? 1),
          rateSource: r.total_rate_source ?? 'cbu',
        },
  clientName: r.client_name ? formatName(r.client_name) || undefined : undefined,
  clientPhone: opt(r.client_phone),
  clientPromiseDate: opt(r.client_promise_date),
});

export const objectWorkerFromRow = (r: SiteWorkerRow): ObjectWorker => ({
  objectId: r.site_id,
  workerId: r.worker_id,
  payType: r.pay_type,
  rate: num(r.rate),
  percent: optNum(r.percent),
  pieceAmount: optNum(r.piece_amount),
  isHelper: r.is_helper,
});

export const attendanceFromRow = (
  r: Pick<AttendanceRow, 'site_id' | 'worker_id' | 'date' | 'status'>,
): Attendance => ({
  objectId: r.site_id,
  workerId: r.worker_id,
  date: r.date,
  status: r.status,
});

export const paymentFromRow = (r: PaymentRow): Payment => ({
  id: r.id,
  objectId: r.site_id,
  workerId: opt(r.worker_id),
  direction: r.direction,
  money: {
    amount: num(r.amount),
    currency: r.currency,
    rateToUzs: num(r.rate_to_uzs),
    rateSource: r.rate_source,
  },
  paidAt: r.paid_at,
});

export const attendanceChangeFromRow = (r: AttendanceChangeRow): AttendanceChange => ({
  id: r.id,
  objectId: r.site_id,
  workerId: r.worker_id,
  date: r.date,
  from: r.old_status,
  to: r.new_status,
  changedAt: r.changed_at,
});

export const linkFromRow = (r: ShareLinkRow): ShareLink => ({
  token: r.token,
  workerId: r.worker_id,
  revoked: r.revoked,
  createdAt: r.created_at,
});

// ---------- yozish ----------
export const workerToRow = (w: Worker) => ({
  id: w.id,
  team_id: w.teamId,
  name: w.name,
  phone: w.phone ?? null,
  role_tag: w.roleTag,
  default_pay_type: w.defaultPayType,
  default_rate: w.defaultRate,
});

export const siteToRow = (s: Site) => ({
  id: s.id,
  team_id: s.teamId,
  name: s.name,
  start_date: s.startDate,
  end_date: s.endDate ?? null,
  status: s.status,
  finished_at: s.finishedAt ?? null,
  total_mode: s.totalMode,
  area_m2: s.areaM2 ?? null,
  price_per_m2: s.pricePerM2 ?? null,
  total_amount: s.total?.amount ?? null,
  total_currency: s.total?.currency ?? null,
  total_rate_to_uzs: s.total?.rateToUzs ?? null,
  total_rate_source: s.total?.rateSource ?? null,
  client_name: s.clientName ?? null,
  client_phone: s.clientPhone ?? null,
  client_promise_date: s.clientPromiseDate ?? null,
});

export const objectWorkerToRow = (o: ObjectWorker) => ({
  site_id: o.objectId,
  worker_id: o.workerId,
  pay_type: o.payType,
  rate: o.rate,
  percent: o.percent ?? null,
  piece_amount: o.pieceAmount ?? null,
  is_helper: o.isHelper,
});

export const attendanceToRow = (a: Attendance) => ({
  site_id: a.objectId,
  worker_id: a.workerId,
  date: a.date,
  status: a.status,
});

export const attendanceChangeToRow = (c: AttendanceChange, teamId: string) => ({
  id: c.id,
  team_id: teamId,
  site_id: c.objectId,
  worker_id: c.workerId,
  date: c.date,
  old_status: c.from,
  new_status: c.to,
  changed_at: c.changedAt,
});

export const paymentToRow = (p: Payment, teamId: string) => ({
  id: p.id,
  team_id: teamId,
  site_id: p.objectId,
  worker_id: p.direction === 'in' ? null : (p.workerId ?? null),
  direction: p.direction,
  amount: p.money.amount,
  currency: p.money.currency,
  rate_to_uzs: p.money.rateToUzs,
  rate_source: p.money.rateSource,
  paid_at: p.paidAt,
});
