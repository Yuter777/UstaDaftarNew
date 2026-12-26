import { assertEquals } from '@std/assert';
import { buildMessages, forStage, parseStage } from './logic.ts';

Deno.test('davomat: bitta obyekt → obyekt sahifasi', () => {
  const msgs = buildMessages('attendance', [
    {
      user_id: 'u1',
      telegram_id: '1',
      team_id: 't1',
      site_id: 's1',
      site_name: 'Yunusobod, 4-kvartal',
    },
  ]);
  assertEquals(msgs, [
    {
      userId: 'u1',
      telegramId: 1,
      text: 'Bugun Yunusobod, 4-kvartal davomati belgilanmagan',
      button: 'Ochish',
      path: '/sites/s1',
    },
  ]);
});

Deno.test('davomat: bir egaga bir nechta obyekt → bitta xabar', () => {
  const msgs = buildMessages('attendance', [
    {
      user_id: 'u1',
      telegram_id: 1,
      team_id: 't1',
      site_id: 's1',
      site_name: 'A',
    },
    {
      user_id: 'u1',
      telegram_id: 1,
      team_id: 't1',
      site_id: 's2',
      site_name: 'B',
    },
    {
      user_id: 'u2',
      telegram_id: 2,
      team_id: 't2',
      site_id: 's3',
      site_name: 'C',
    },
  ]);
  assertEquals(msgs.length, 2);
  assertEquals(msgs[0]?.text, 'Bugun A, B davomati belgilanmagan');
  assertEquals(msgs[0]?.path, '/');
});

Deno.test('va’da: qarz bilan va qarzsiz', () => {
  const msgs = buildMessages('promise', [
    {
      user_id: 'u1',
      telegram_id: 1,
      team_id: 't1',
      site_id: 's1',
      site_name: 'Yunusobod',
      debt: '9000000',
    },
    {
      user_id: 'u1',
      telegram_id: 1,
      team_id: 't1',
      site_id: 's2',
      site_name: 'Chilonzor',
      debt: null,
    },
  ]);
  assertEquals(
    msgs[0]?.text,
    'Bugun mijoz pul berishga va’da qilgan: Yunusobod — qarz 9 000 000; Chilonzor',
  );
});

Deno.test('til: krill va rus, noma’lum til → o‘zbek lotin', () => {
  const row = {
    telegram_id: 1,
    team_id: 't1',
    site_id: 's1',
    site_name: 'Yunusobod',
    debt: 500000,
  };
  const msgs = buildMessages('promise', [
    { ...row, user_id: 'u1', lang: 'uz-Cyrl' },
    { ...row, user_id: 'u2', lang: 'ru' },
    { ...row, user_id: 'u3', lang: 'en' },
  ]);
  assertEquals(
    msgs.map((m) => [m.text, m.button]),
    [
      ['Бугун мижоз пул беришга ваъда қилган: Yunusobod — қарз 500 000', 'Очиш'],
      ['Сегодня клиент обещал заплатить: Yunusobod — долг 500 000', 'Открыть'],
      ['Bugun mijoz pul berishga va’da qilgan: Yunusobod — qarz 500 000', 'Ochish'],
    ],
  );
  const att = buildMessages('attendance', [
    {
      ...row,
      user_id: 'u2',
      lang: 'ru',
    },
  ]);
  assertEquals(att[0]?.text, 'Сегодня не отмечен табель: Yunusobod');
});

Deno.test('aqlli eslatma: 18:00 — ochmaganlar, 22:00 — ochgan, lekin belgilamaganlar', () => {
  const rows = [
    {
      user_id: 'u1',
      telegram_id: 1,
      team_id: 't1',
      site_id: 's1',
      site_name: 'A',
      opened_today: false,
    },
    {
      user_id: 'u2',
      telegram_id: 2,
      team_id: 't2',
      site_id: 's2',
      site_name: 'B',
      opened_today: true,
    },
    {
      user_id: 'u3',
      telegram_id: 3,
      team_id: 't3',
      site_id: 's3',
      site_name: 'C',
    },
  ];
  assertEquals(
    forStage(rows, 'evening').map((r) => r.user_id),
    ['u1', 'u3'],
  );
  assertEquals(
    forStage(rows, 'late').map((r) => r.user_id),
    ['u2'],
  );
  const late = buildMessages('attendance', forStage(rows, 'late'), 'late');
  assertEquals(
    late[0]?.text,
    'Bugungi davomat hali belgilanmadi: B. Kun tugashidan oldin belgilab qo‘ying',
  );
});

Deno.test('bosqich: noma’lum qiymat — evening (eski cron chaqiruvi bilan mos)', () => {
  assertEquals(parseStage(undefined), 'evening');
  assertEquals(parseStage('late'), 'late');
  assertEquals(parseStage('x'), 'evening');
});
