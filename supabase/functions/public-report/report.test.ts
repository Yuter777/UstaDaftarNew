import { assertEquals } from '@std/assert';
import { assembleView, TOKEN_RE } from './report.ts';
import type { Attendance, ObjectWorker, Payment, Site } from '../../../packages/core/src/index.ts';

const site: Site = {
  id: 's1',
  teamId: 't',
  name: 'Yunusobod',
  startDate: '2026-11-01',
  status: 'active',
  totalMode: 'sum',
  overtimeRatePerHour: 25_000,
};
const ows: ObjectWorker[] = [
  { objectId: 's1', workerId: 'w1', payType: 'daily', rate: 200_000, isHelper: false },
  { objectId: 's1', workerId: 'w2', payType: 'daily', rate: 300_000, isHelper: false },
];
const att: Attendance[] = [
  { objectId: 's1', workerId: 'w1', date: '2026-11-01', status: 'full', overtimeHours: 0 },
  { objectId: 's1', workerId: 'w2', date: '2026-11-01', status: 'full', overtimeHours: 0 },
];
const money = (amount: number) => ({
  amount,
  currency: 'UZS' as const,
  rateToUzs: 1,
  rateSource: 'cbu' as const,
});
const pays: Payment[] = [
  {
    id: 'p1',
    objectId: 's1',
    workerId: 'w1',
    direction: 'out',
    money: money(50_000),
    paidAt: '2026-11-02',
  },
  {
    id: 'p2',
    objectId: 's1',
    workerId: 'w2',
    direction: 'out',
    money: money(70_000),
    paidAt: '2026-11-02',
  },
  { id: 'p3', objectId: 's1', direction: 'in', money: money(1_000_000), paidAt: '2026-11-02' },
];

Deno.test('public-report: faqat shu odamning ma’lumoti', () => {
  const v = assembleView({ id: 'w1', name: 'Ahmad', role_tag: 'shogird' }, [site], ows, att, pays);
  assertEquals(v.worker, { id: 'w1', name: 'Ahmad', roleTag: 'shogird' });
  assertEquals(v.sites.length, 1);
  const s = v.sites[0]!;
  assertEquals(s.row.workerId, 'w1');
  assertEquals(s.row.earned, 200_000);
  assertEquals(s.row.remaining, 150_000);
  assertEquals(
    s.attendance.map((a) => a.workerId),
    ['w1'],
  );
  assertEquals(
    s.payments.map((p) => p.id),
    ['p1'],
  );
  // boshqa odam yoki mijoz puli javobda yo‘q
  const text = JSON.stringify(v);
  assertEquals(text.includes('w2'), false);
  assertEquals(text.includes('1000000'), false);
});

Deno.test('token formati', () => {
  assertEquals(TOKEN_RE.test('abcdefghijklmnopqrstuv'), true);
  assertEquals(TOKEN_RE.test('short'), false);
  assertEquals(TOKEN_RE.test("abcdefghijklmnopqrstuv' or 1=1"), false);
});
