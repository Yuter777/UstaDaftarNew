import { assertEquals } from '@std/assert';
import { parseCbu, tashkentToday } from './cbu.ts';

Deno.test('cbu: javob o‘qiladi', () => {
  assertEquals(parseCbu([{ Ccy: 'USD', Rate: '11974.02', Date: '27.11.2026' }]), {
    rate: 11974.02,
    date: '2026-11-27',
  });
});

Deno.test('cbu: noto‘g‘ri javob → null', () => {
  assertEquals(parseCbu([]), null);
  assertEquals(parseCbu({ Rate: 'abc' }), null);
  assertEquals(parseCbu(null), null);
});

Deno.test('Toshkent sanasi: 20:00 UTC = ertasi kun', () => {
  assertEquals(tashkentToday(new Date('2026-11-27T20:00:00Z')), '2026-11-28');
  assertEquals(tashkentToday(new Date('2026-11-27T18:59:00Z')), '2026-11-27');
});
