import { assert, assertEquals, assertMatch, assertNotEquals } from '@std/assert';
import {
  adminTelegramId,
  DEFAULT_ADMIN_TELEGRAM_ID,
  DEFAULT_WEB_APP_URL,
  safeEqual,
  webAppUrl,
  webhookSecret,
} from './config.ts';
import { buildAllowedOrigins, isAllowedOrigin } from './cors.ts';

Deno.test('webAppUrl: standart qiymat, oxiridagi "/" olib tashlanadi', () => {
  assertEquals(webAppUrl(''), DEFAULT_WEB_APP_URL);
  assertEquals(webAppUrl(' https://ustadaftar.uz/ '), 'https://ustadaftar.uz');
});

Deno.test('webhookSecret: tokendan hosil qilinadi, Telegram formatiga mos', async () => {
  const a = await webhookSecret('123:AAA', '');
  assertMatch(a, /^[a-f0-9]{64}$/);
  assertEquals(await webhookSecret('123:AAA', ''), a);
  assertNotEquals(await webhookSecret('123:BBB', ''), a);
  assertEquals(await webhookSecret('123:AAA', ' qolda-berilgan '), 'qolda-berilgan');
});

Deno.test('safeEqual', () => {
  assert(safeEqual('abc', 'abc'));
  assert(!safeEqual('abc', 'abd'));
  assert(!safeEqual('abc', 'abcd'));
});

Deno.test('CORS: sayt origin’i doim ruxsat, ALLOWED_ORIGINS qo‘shiladi', () => {
  const list = buildAllowedOrigins(' https://a.uz/ , ', 'https://ustadaftar.uz/app');
  assertEquals(list, ['https://a.uz', 'https://ustadaftar.uz']);
  assert(isAllowedOrigin('https://ustadaftar.uz', list));
  assert(!isAllowedOrigin('https://evil.uz', list));
  assertEquals(buildAllowedOrigins(undefined, 'noto‘g‘ri'), []);
});

Deno.test('adminTelegramId: standart qiymat, noto‘g‘ri qiymat e’tiborsiz', () => {
  assertEquals(adminTelegramId(''), DEFAULT_ADMIN_TELEGRAM_ID);
  assertEquals(adminTelegramId(' 12345 '), 12345);
  assertEquals(adminTelegramId('abc'), DEFAULT_ADMIN_TELEGRAM_ID);
  assertEquals(adminTelegramId('-5'), DEFAULT_ADMIN_TELEGRAM_ID);
});
