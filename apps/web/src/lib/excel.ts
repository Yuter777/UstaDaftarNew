import {
  addDays,
  daysInMonth,
  earnedFor,
  formatDayMonth,
  settleSite,
  startOfMonth,
  toUzs,
  workedDays,
  type Attendance,
  type ObjectWorker,
  type Payment,
  type Site,
  type Worker,
} from '@usta/core';
import type { Workbook, Worksheet } from 'exceljs';
import { isNative, nativeShareFile } from './native';

type T = (key: string, params?: Record<string, unknown>) => string;

export interface ExcelData {
  workers: Worker[];
  sites: Site[];
  objectWorkers: ObjectWorker[];
  attendance: Attendance[];
  payments: Payment[];
}

const NUM = '#,##0';
const MARK = { full: '✓', half: '½', absent: '✕' } as const;

async function newBook(): Promise<Workbook> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Usta Daftar';
  wb.created = new Date();
  return wb;
}

/** Sarlavha qalin, ustun kengligi avtomatik */
function finish(ws: Worksheet, numCols: number[] = []): void {
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).alignment = { vertical: 'middle' };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.columns.forEach((col, i) => {
    let max = 4;
    col.eachCell?.({ includeEmpty: false }, (c) => {
      const v = c.value;
      const len = typeof v === 'number' ? v.toLocaleString('ru-RU').length : String(v ?? '').length;
      if (len > max) max = len;
    });
    col.width = Math.min(40, max + 2);
    if (numCols.includes(i + 1)) col.numFmt = NUM;
  });
}

function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function safeName(s: string): string {
  return s
    .replace(/[\\/:*?"<>|,]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

async function download(wb: Workbook, filename: string): Promise<void> {
  const buf = await wb.xlsx.writeBuffer();
  if (isNative) return nativeShareFile(filename, buf as ArrayBuffer);
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function workerName(d: ExcelData, id?: string): string {
  return d.workers.find((w) => w.id === id)?.name ?? '';
}

function typeLabel(t: T, ow: ObjectWorker): string {
  return t(`payType.${ow.payType}`);
}

function rateLabel(ow: ObjectWorker): number | string {
  if (ow.payType === 'percent') return `${ow.percent ?? 0}%`;
  if (ow.payType === 'piece') return ow.pieceAmount ?? '';
  return ow.rate;
}

function attendanceSheet(
  wb: Workbook,
  t: T,
  d: ExcelData,
  sites: Site[],
  dates: string[],
  withSiteCol: boolean,
) {
  const ws = wb.addWorksheet(t('excel.attendance'));
  const head = [
    ...(withSiteCol ? [t('excel.site')] : []),
    t('excel.name'),
    ...dates.map((x) => formatDayMonth(x)),
    t('excel.days'),
  ];
  ws.addRow(head);
  for (const site of sites) {
    for (const ow of d.objectWorkers.filter((o) => o.objectId === site.id)) {
      const own = d.attendance.filter(
        (a) => a.objectId === site.id && a.workerId === ow.workerId && dates.includes(a.date),
      );
      if (withSiteCol && own.length === 0) continue;
      const byDate = new Map(own.map((a) => [a.date, a]));
      ws.addRow([
        ...(withSiteCol ? [site.name] : []),
        workerName(d, ow.workerId),
        ...dates.map((x) => {
          const a = byDate.get(x);
          return a ? MARK[a.status] : '';
        }),
        workedDays(own),
      ]);
    }
  }
  finish(ws);
  ws.columns.forEach((c, i) => {
    if (i >= (withSiteCol ? 2 : 1) && i < head.length - 1) {
      c.width = 6;
      c.alignment = { horizontal: 'center' };
    }
  });
}

function paymentsSheet(wb: Workbook, t: T, d: ExcelData, payments: Payment[], withSite: boolean) {
  const ws = wb.addWorksheet(t('excel.payments'));
  ws.addRow([
    t('excel.date'),
    ...(withSite ? [t('excel.site')] : []),
    t('excel.who'),
    t('excel.amount'),
    t('excel.currency'),
    t('excel.fxRate'),
    t('excel.inUzs'),
  ]);
  const sorted = [...payments].sort((a, b) => (a.paidAt < b.paidAt ? -1 : 1));
  for (const p of sorted) {
    ws.addRow([
      formatDayMonth(p.paidAt, true),
      ...(withSite ? [d.sites.find((s) => s.id === p.objectId)?.name ?? ''] : []),
      p.direction === 'in' ? t('excel.fromClient') : workerName(d, p.workerId),
      p.money.amount,
      p.money.currency === 'USD' ? '$' : t('common.som'),
      p.money.currency === 'USD' ? p.money.rateToUzs : '',
      toUzs(p.money),
    ]);
  }
  const off = withSite ? 1 : 0;
  finish(ws, [4 + off, 6 + off, 7 + off]);
}

/** Obyekt smetasi: Davomat, Hisob, To‘lovlar, Mijoz */
export async function exportSiteEstimate(
  t: T,
  d: ExcelData,
  siteId: string,
  today: string,
): Promise<void> {
  const site = d.sites.find((s) => s.id === siteId);
  if (!site) return;
  const wb = await newBook();
  const end = site.endDate ?? today;
  attendanceSheet(wb, t, d, [site], datesBetween(site.startDate, end), false);

  const s = settleSite(site, d.objectWorkers, d.attendance, d.payments);
  const calc = wb.addWorksheet(t('excel.calc'));
  calc.addRow([
    t('excel.name'),
    t('excel.tag'),
    t('excel.type'),
    t('excel.rate'),
    t('excel.days'),
    t('excel.earned'),
    t('excel.paid'),
    t('excel.remains'),
  ]);
  for (const r of s.rows) {
    const ow = d.objectWorkers.find((o) => o.objectId === site.id && o.workerId === r.workerId);
    const w = d.workers.find((x) => x.id === r.workerId);
    if (!ow || !w) continue;
    calc.addRow([
      w.name,
      t(`role.${w.roleTag}`),
      typeLabel(t, ow),
      rateLabel(ow),
      r.days,
      r.earned ?? t('excel.afterFinish'),
      r.paid,
      r.remaining ?? '',
    ]);
  }
  finish(calc, [4, 6, 7, 8]);

  paymentsSheet(
    wb,
    t,
    d,
    d.payments.filter((p) => p.objectId === site.id),
    false,
  );

  const cl = wb.addWorksheet(t('excel.client'));
  cl.addRow([t('excel.total'), t('excel.received'), t('excel.debt')]);
  cl.addRow([s.totalUzs ?? '', s.clientPaid, s.clientDebt ?? '']);
  finish(cl, [1, 2, 3]);

  await download(wb, `UstaDaftar_${safeName(site.name)}_${formatDayMonth(today, true)}.xlsx`);
}

function monthRange(month: string): { from: string; to: string } {
  const from = startOfMonth(month);
  return { from, to: addDays(from, daysInMonth(month) - 1) };
}

/** Shu oyda ishlagan obyektlar (oylik hisobotga kiradiganlari) */
export function sitesInMonth(sites: readonly Site[], month: string): Site[] {
  const { from, to } = monthRange(month);
  return sites.filter((s) => s.startDate <= to && (s.endDate ?? '9999') >= from);
}

/** Oylik hisobot: tanlangan oy bo‘yicha hamma obyektlar */
export async function exportMonthlyReport(
  t: T,
  d: ExcelData,
  month: string,
  monthLabel: string,
): Promise<void> {
  const { from, to } = monthRange(month);
  const dates = datesBetween(from, to);
  const sites = sitesInMonth(d.sites, month);
  const wb = await newBook();

  attendanceSheet(wb, t, d, sites, dates, true);

  const calc = wb.addWorksheet(t('excel.calc'));
  calc.addRow([
    t('excel.site'),
    t('excel.name'),
    t('excel.tag'),
    t('excel.type'),
    t('excel.rate'),
    t('excel.days'),
    t('excel.earned'),
    t('excel.paid'),
  ]);
  const inMonth = (x: string) => x >= from && x <= to;
  for (const site of sites) {
    for (const ow of d.objectWorkers.filter((o) => o.objectId === site.id)) {
      const att = d.attendance.filter((a) => inMonth(a.date));
      const own = att.filter((a) => a.objectId === site.id && a.workerId === ow.workerId);
      const paid = d.payments
        .filter(
          (p) =>
            p.objectId === site.id &&
            p.workerId === ow.workerId &&
            p.direction === 'out' &&
            inMonth(p.paidAt),
        )
        .reduce((s, p) => s + toUzs(p.money), 0);
      if (own.length === 0 && paid === 0) continue;
      const w = d.workers.find((x) => x.id === ow.workerId);
      let earned: number | string = earnedFor(ow, att) ?? t('excel.afterFinish');
      if (ow.payType === 'piece') earned = ow.pieceAmount ?? t('excel.afterFinish');
      calc.addRow([
        site.name,
        w?.name ?? '',
        w ? t(`role.${w.roleTag}`) : '',
        typeLabel(t, ow),
        rateLabel(ow),
        workedDays(own),
        earned,
        paid,
      ]);
    }
  }
  finish(calc, [5, 7, 8]);

  paymentsSheet(
    wb,
    t,
    d,
    d.payments.filter((p) => inMonth(p.paidAt)),
    true,
  );

  await download(wb, `UstaDaftar_${safeName(monthLabel)}.xlsx`);
}
