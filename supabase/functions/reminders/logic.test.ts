import { assertEquals } from '@std/assert';
import { buildMessages } from './logic.ts';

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
    { user_id: 'u1', telegram_id: 1, team_id: 't1', site_id: 's1', site_name: 'A' },
    { user_id: 'u1', telegram_id: 1, team_id: 't1', site_id: 's2', site_name: 'B' },
    { user_id: 'u2', telegram_id: 2, team_id: 't2', site_id: 's3', site_name: 'C' },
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
  const att = buildMessages('attendance', [{ ...row, user_id: 'u2', lang: 'ru' }]);
  assertEquals(att[0]?.text, 'Сегодня не отмечен табель: Yunusobod');
});
