import {
  addDays,
  toIsoDate,
  usd,
  uzs,
  weekdayIndex,
  type Attendance,
  type DayStatus,
  type ObjectWorker,
  type Payment,
  type Worker,
} from '@usta/core';
import type { TeamData } from './repo';

/**
 * Namuna ma'lumot. Sanalar bugungi kunga nisbatan siljitiladi
 * (dizayndagi "bugun" = 14 yanvar, "Yunusobod" 02.01 dan → bugun − 12).
 */
export function buildSeed(today: string = toIsoDate(new Date())): TeamData {
  const teamId = 'team-1';
  const d = (n: number) => addDays(today, n);

  const w = (
    id: string,
    name: string,
    roleTag: Worker['roleTag'],
    defaultPayType: Worker['defaultPayType'],
    defaultRate: number,
    phone?: string,
  ): Worker => ({ id, teamId, name, roleTag, defaultPayType, defaultRate, phone });

  const workers: Worker[] = [
    w('w-ahmad', 'Ahmad', 'usta', 'percent', 50, '+998901112233'),
    w('w-sobit', 'Sobit', 'usta', 'percent', 50),
    w('w-dilshod', 'Dilshod', 'usta', 'daily', 200_000),
    w('w-bekzod', 'Bekzod', 'usta', 'daily', 200_000),
    w('w-temur', 'Temur', 'shogird', 'daily', 150_000, '+998935554411'),
    w('w-jasur', 'Jasur', 'shogird', 'daily', 120_000),
    w('w-odil', 'Odil', 'shogird', 'daily', 120_000),
  ];

  // --- Obyektlar ---
  const yun = 'site-yunusobod';
  const chil = 'site-chilonzor';
  const serg = 'site-sergeli';
  const mir = 'site-mirobod';
  const old = 'site-olmazor';

  const sites: TeamData['sites'] = [
    {
      id: yun,
      teamId,
      name: 'Yunusobod, 4-kvartal',
      startDate: d(-12),
      status: 'active',
      totalMode: 'm2',
      areaM2: 200,
      pricePerM2: 120_000,
      total: uzs(24_000_000),
      overtimeRatePerHour: 25_000,
      clientName: 'Rustam aka',
      clientPhone: '+998901234567',
      clientPromiseDate: d(6),
    },
    {
      id: chil,
      teamId,
      name: 'Chilonzor, hovli uy',
      startDate: d(-4),
      status: 'active',
      totalMode: 'sum',
      overtimeRatePerHour: 20_000,
    },
    {
      id: serg,
      teamId,
      name: 'Sergeli, ofis',
      startDate: d(-1),
      status: 'active',
      totalMode: 'sum',
      overtimeRatePerHour: 25_000,
    },
    {
      id: mir,
      teamId,
      name: 'Mirobod, kvartira',
      startDate: d(-30),
      endDate: d(-16),
      status: 'finished',
      finishedAt: new Date(`${d(-1)}T12:00:00`).toISOString(),
      totalMode: 'sum',
      total: uzs(9_000_000),
      overtimeRatePerHour: 25_000,
    },
    {
      id: old,
      teamId,
      name: 'Olmazor, dacha',
      startDate: d(-70),
      endDate: d(-45),
      status: 'finished',
      finishedAt: new Date(`${d(-44)}T12:00:00`).toISOString(),
      totalMode: 'sum',
      total: uzs(12_000_000),
      overtimeRatePerHour: 25_000,
    },
  ];

  const ow = (
    objectId: string,
    workerId: string,
    payType: ObjectWorker['payType'],
    rateOrPercent: number,
    isHelper = false,
  ): ObjectWorker =>
    payType === 'percent'
      ? { objectId, workerId, payType, rate: 0, percent: rateOrPercent, isHelper }
      : { objectId, workerId, payType, rate: rateOrPercent, isHelper };

  const objectWorkers: ObjectWorker[] = [
    ow(yun, 'w-ahmad', 'percent', 50),
    ow(yun, 'w-sobit', 'percent', 50),
    ow(yun, 'w-temur', 'daily', 150_000),
    ow(yun, 'w-jasur', 'daily', 120_000),
    ow(yun, 'w-bekzod', 'daily', 200_000, true),
    ow(chil, 'w-dilshod', 'daily', 200_000),
    ow(chil, 'w-odil', 'daily', 120_000),
    ow(serg, 'w-dilshod', 'percent', 100),
    ow(serg, 'w-odil', 'daily', 120_000),
    ow(mir, 'w-dilshod', 'percent', 100),
    ow(mir, 'w-jasur', 'daily', 120_000),
    ow(old, 'w-ahmad', 'percent', 100),
    ow(old, 'w-temur', 'daily', 140_000),
  ];

  // --- Davomat ---
  const attendance: Attendance[] = [];
  const mark = (
    objectId: string,
    workerId: string,
    date: string,
    status: DayStatus,
    overtimeHours = 0,
  ) => attendance.push({ objectId, workerId, date, status, overtimeHours });

  /** start..end oralig‘ida yakshanbadan boshqa kunlar — keldi */
  const fill = (
    objectId: string,
    workerId: string,
    from: number,
    to: number,
    tweak?: (date: string, i: number) => DayStatus | null,
  ) => {
    for (let i = from; i <= to; i++) {
      const date = d(i);
      const sunday = weekdayIndex(date) === 6;
      const st = tweak ? tweak(date, i) : null;
      if (st) mark(objectId, workerId, date, st);
      else mark(objectId, workerId, date, sunday ? 'absent' : 'full');
    }
  };

  // Yunusobod: bugun Ahmad, Sobit, Jasur keldi; Temur hali belgilanmagan
  fill(yun, 'w-ahmad', -12, 0);
  fill(yun, 'w-sobit', -12, 0, (_, i) => (i === -1 ? 'half' : null));
  fill(yun, 'w-temur', -12, -1);
  fill(yun, 'w-jasur', -12, 0, (date, i) =>
    i === -1 && weekdayIndex(date) !== 6 ? 'absent' : null,
  );
  // Temur ikki kun oldin 2 soat kech qolgan
  const t2 = attendance.find((a) => a.workerId === 'w-temur' && a.date === d(-2));
  if (t2) {
    t2.status = 'full';
    t2.overtimeHours = 2;
  }
  // Bekzod — kecha yordamga keldi
  mark(yun, 'w-bekzod', d(-1), 'full');

  // Chilonzor: bugun belgilanmagan
  fill(chil, 'w-dilshod', -4, -1);
  fill(chil, 'w-odil', -4, -1);

  // Sergeli: bugun 2/2 (Odil Chilonzordan o‘tdi)
  mark(serg, 'w-dilshod', d(-1), 'full');
  mark(serg, 'w-dilshod', d(0), 'full');
  mark(serg, 'w-odil', d(0), 'full');

  // Mirobod (tugagan)
  fill(mir, 'w-dilshod', -30, -16);
  fill(mir, 'w-jasur', -30, -16);
  // Olmazor (arxiv)
  fill(old, 'w-ahmad', -70, -45);
  fill(old, 'w-temur', -70, -45);

  // --- To‘lovlar ---
  let n = 0;
  const pay = (
    objectId: string,
    workerId: string | undefined,
    direction: Payment['direction'],
    money: Payment['money'],
    paidAt: string,
  ): Payment => ({ id: `p-${++n}`, objectId, workerId, direction, money, paidAt });

  const payments: Payment[] = [
    pay(yun, 'w-ahmad', 'out', usd(200, 11_980), d(-9)),
    pay(yun, 'w-ahmad', 'out', uzs(604_000), d(-5)),
    pay(yun, 'w-sobit', 'out', uzs(2_000_000), d(-6)),
    pay(yun, 'w-temur', 'out', uzs(500_000), d(-9)),
    pay(yun, 'w-temur', 'out', uzs(500_000), d(-4)),
    pay(yun, 'w-jasur', 'out', uzs(800_000), d(-3)),
    pay(yun, 'w-bekzod', 'out', uzs(200_000), d(-1)),
    pay(yun, undefined, 'in', uzs(10_000_000), d(-12)),
    pay(yun, undefined, 'in', uzs(5_000_000), d(-3)),
    pay(chil, 'w-dilshod', 'out', uzs(400_000), d(-2)),
    pay(mir, 'w-dilshod', 'out', uzs(5_000_000), d(-2)),
    pay(mir, 'w-jasur', 'out', uzs(1_440_000), d(-2)),
    pay(mir, undefined, 'in', uzs(9_000_000), d(-1)),
    pay(old, 'w-ahmad', 'out', uzs(8_000_000), d(-44)),
    pay(old, 'w-temur', 'out', uzs(3_080_000), d(-44)),
    pay(old, undefined, 'in', uzs(12_000_000), d(-44)),
  ];

  return {
    team: { id: teamId, name: 'Mening brigadam' },
    workers,
    sites,
    objectWorkers,
    attendance,
    payments,
    links: [{ token: 'demo-temur', workerId: 'w-temur', revoked: false, createdAt: d(-1) }],
  };
}
