import { describe, expect, it } from 'vitest';
import {
  addDays,
  balanceForWorker,
  defaultEndDate,
  defaultOvertimeRate,
  earnedFor,
  isArchived,
  nextDayStatus,
  nextOvertime,
  overtimeTotal,
  settleSite,
  usd,
  uzs,
  workedDays,
  type Attendance,
  type ObjectWorker,
  type Payment,
  type Site,
} from './index.ts';

// ---- 4-bo‘limdagi namunaviy holat: "Yunusobod, 4-kvartal" ----
const SITE_ID = 'yunusobod';
const START = '2026-01-02';
const END = '2026-01-18';

const site: Site = {
  id: SITE_ID,
  teamId: 't1',
  name: 'Yunusobod, 4-kvartal',
  startDate: START,
  status: 'active',
  totalMode: 'm2',
  areaM2: 200,
  pricePerM2: 120_000,
  total: uzs(200 * 120_000),
  overtimeRatePerHour: 25_000,
};

const ows: ObjectWorker[] = [
  {
    objectId: SITE_ID,
    workerId: 'ahmad',
    payType: 'percent',
    rate: 0,
    percent: 50,
    isHelper: false,
  },
  {
    objectId: SITE_ID,
    workerId: 'sobit',
    payType: 'percent',
    rate: 0,
    percent: 50,
    isHelper: false,
  },
  { objectId: SITE_ID, workerId: 'temur', payType: 'daily', rate: 150_000, isHelper: false },
  { objectId: SITE_ID, workerId: 'jasur', payType: 'daily', rate: 120_000, isHelper: false },
  { objectId: SITE_ID, workerId: 'bekzod', payType: 'daily', rate: 200_000, isHelper: true },
];

function days(workerId: string, n: number, from = START): Attendance[] {
  return Array.from({ length: n }, (_, i) => ({
    objectId: SITE_ID,
    workerId,
    date: addDays(from, i),
    status: 'full' as const,
    overtimeHours: 0,
  }));
}

const temur = days('temur', 14);
temur[9]!.overtimeHours = 2;
const jasur = days('jasur', 13);
const bekzod = days('bekzod', 1, '2026-01-13');
// Oxirgi davomat kuni 18.01 bo‘lishi uchun ustalar
const ahmad = days('ahmad', 17);
const sobit = [...days('sobit', 16), { ...days('sobit', 1, END)[0]!, status: 'absent' as const }];

const attendance: Attendance[] = [...temur, ...jasur, ...bekzod, ...ahmad, ...sobit];

let pid = 0;
const out = (workerId: string, money: Payment['money']): Payment => ({
  id: `p${++pid}`,
  objectId: SITE_ID,
  workerId,
  direction: 'out',
  money,
  paidAt: '2026-01-10',
});

const payments: Payment[] = [
  out('ahmad', usd(200, 11_980)),
  out('ahmad', uzs(604_000)),
  out('sobit', uzs(2_000_000)),
  out('temur', uzs(1_000_000)),
  out('jasur', uzs(800_000)),
  out('bekzod', uzs(200_000)),
  {
    id: 'c1',
    objectId: SITE_ID,
    direction: 'in',
    money: uzs(15_000_000),
    paidAt: '2026-01-05',
  },
];

const row = (s: ReturnType<typeof settleSite>, id: string) => {
  const r = s.rows.find((x) => x.workerId === id);
  if (!r) throw new Error(id);
  return r;
};

describe('namunaviy holat (Yunusobod, 4-kvartal)', () => {
  const finished = settleSite({ ...site, status: 'finished' }, ows, attendance, payments);

  it('obyekt summasi 24 000 000', () => {
    expect(finished.totalUzs).toBe(24_000_000);
  });

  it('kunlik ishlaganlar hisobi', () => {
    expect(row(finished, 'temur').earned).toBe(2_150_000);
    expect(row(finished, 'jasur').earned).toBe(1_560_000);
    expect(row(finished, 'bekzod').earned).toBe(200_000);
  });

  it('ayriladi 3 910 000, pool 20 090 000', () => {
    expect(finished.fixedTotal).toBe(3_910_000);
    expect(finished.pool).toBe(20_090_000);
  });

  it('foizchilar 10 045 000 dan', () => {
    expect(row(finished, 'ahmad').earned).toBe(10_045_000);
    expect(row(finished, 'sobit').earned).toBe(10_045_000);
    expect(finished.unallocated).toBe(0);
    expect(finished.warnings).toEqual([]);
  });

  it('olganlar (dollar o‘z kursi bilan)', () => {
    expect(row(finished, 'ahmad').paid).toBe(3_000_000);
    expect(row(finished, 'sobit').paid).toBe(2_000_000);
    expect(row(finished, 'temur').paid).toBe(1_000_000);
    expect(row(finished, 'jasur').paid).toBe(800_000);
    expect(row(finished, 'bekzod').paid).toBe(200_000);
  });

  it('qoladi', () => {
    expect(row(finished, 'ahmad').remaining).toBe(7_045_000);
    expect(row(finished, 'sobit').remaining).toBe(8_045_000);
    expect(row(finished, 'temur').remaining).toBe(1_150_000);
    expect(row(finished, 'jasur').remaining).toBe(760_000);
    expect(row(finished, 'bekzod').remaining).toBe(0);
  });

  it('mijoz: olindi 15 000 000, qarz 9 000 000', () => {
    expect(finished.clientPaid).toBe(15_000_000);
    expect(finished.clientDebt).toBe(9_000_000);
  });

  it('tugash sanasi default — oxirgi ishlagan kun 18.01', () => {
    expect(defaultEndDate(attendance, SITE_ID)).toBe(END);
  });

  it('ish tugamaguncha foizchilar earned = null, share ko‘rinadi', () => {
    const active = settleSite(site, ows, attendance, payments);
    expect(row(active, 'ahmad').earned).toBeNull();
    expect(row(active, 'ahmad').remaining).toBeNull();
    expect(row(active, 'ahmad').share).toBe(10_045_000);
    expect(row(active, 'temur').remaining).toBe(1_150_000);
    const preview = settleSite(site, ows, attendance, payments, { asFinished: true });
    expect(row(preview, 'ahmad').earned).toBe(10_045_000);
  });

  it('balanceForWorker', () => {
    const b = balanceForWorker('temur', [{ site, objectWorkers: ows, attendance, payments }]);
    expect(b).toMatchObject({
      earned: 2_150_000,
      paid: 1_000_000,
      remaining: 1_150_000,
      pending: false,
    });
    const a = balanceForWorker('ahmad', [{ site, objectWorkers: ows, attendance, payments }]);
    expect(a.pending).toBe(true);
    expect(a.paid).toBe(3_000_000);
  });
});

describe('qoidalar', () => {
  const s = { overtimeRatePerHour: 25_000 };
  const att = (status: Attendance['status'], overtimeHours = 0): Attendance => ({
    objectId: 'o',
    workerId: 'w',
    date: '2026-01-05',
    status,
    overtimeHours,
  });

  it('workedDays: full 1, half 0.5, absent 0', () => {
    expect(workedDays([att('full'), att('half'), att('absent')])).toBe(1.5);
  });

  it('overtimeTotal', () => {
    expect(overtimeTotal([att('full', 2), att('full', 1)], s)).toBe(75_000);
  });

  it('oylik: rate / 26 × days + overtime', () => {
    const ow: ObjectWorker = {
      objectId: 'o',
      workerId: 'w',
      payType: 'monthly',
      rate: 2_600_000,
      isHelper: false,
    };
    const a = Array.from({ length: 10 }, () => att('full'));
    a[0]!.overtimeHours = 1;
    expect(earnedFor(ow, a, s)).toBe(1_025_000);
  });

  it('ishbay: pieceAmount yoki 0', () => {
    const ow: ObjectWorker = {
      objectId: 'o',
      workerId: 'w',
      payType: 'piece',
      rate: 0,
      isHelper: false,
    };
    expect(earnedFor(ow, [att('full')], s)).toBe(0);
    expect(earnedFor({ ...ow, pieceAmount: 900_000 }, [att('full')], s)).toBe(900_000);
  });

  it('foizlar 100 emas — ogohlantirish, qolgani brigadaga', () => {
    const r = settleSite(
      { ...site, status: 'finished' },
      ows.map((o) => (o.workerId === 'sobit' ? { ...o, percent: 30 } : o)),
      attendance,
      payments,
    );
    expect(r.warnings).toContain('percentSumNot100');
    expect(row(r, 'sobit').earned).toBe(6_027_000);
    expect(r.unallocated).toBe(20_090_000 - 10_045_000 - 6_027_000);
  });

  it('foizchi yo‘q — hammasi brigadaga qoladi', () => {
    const r = settleSite(
      { ...site, status: 'finished' },
      ows.filter((o) => o.payType !== 'percent'),
      attendance,
      payments,
    );
    expect(r.unallocated).toBe(20_090_000);
    expect(r.warnings).toEqual([]);
  });

  it('obyekt summasi yo‘q — pool null', () => {
    const r = settleSite({ ...site, total: undefined }, ows, attendance, payments);
    expect(r.pool).toBeNull();
    expect(r.clientDebt).toBeNull();
    expect(r.warnings).toContain('noTotal');
  });

  it('tugash sanasidan keyingi davomat hisobga kirmaydi', () => {
    const r = settleSite({ ...site, endDate: '2026-01-10' }, ows, attendance, payments);
    // Temur 02.01–10.01: 9 kun (kech qolish 11.01 da — kirmaydi)
    expect(row(r, 'temur').earned).toBe(9 * 150_000);
  });

  it('ortiqcha berilgan — manfiy qoladi', () => {
    const r = settleSite(site, ows, attendance, [...payments, out('bekzod', uzs(50_000))]);
    expect(row(r, 'bekzod').remaining).toBe(-50_000);
  });

  it('arxiv: finishedAt dan 2 kun o‘tgach', () => {
    const f = { status: 'finished' as const, finishedAt: '2026-01-18T10:00:00Z' };
    expect(isArchived(f, '2026-01-19')).toBe(false);
    expect(isArchived(f, '2026-01-20')).toBe(true);
    expect(isArchived({ status: 'active' }, '2026-02-01')).toBe(false);
  });

  it('defaultOvertimeRate: eng ko‘p kunlik stavka / 8', () => {
    expect(defaultOvertimeRate(ows)).toBe(25_000);
  });

  it('katak aylanishi va kech qolish chipi', () => {
    expect(nextDayStatus(null)).toBe('full');
    expect(nextDayStatus('full')).toBe('half');
    expect(nextDayStatus('half')).toBe('absent');
    expect(nextDayStatus('absent')).toBeNull();
    expect([0, 1, 2, 3].map(nextOvertime)).toEqual([1, 2, 3, 0]);
  });
});
