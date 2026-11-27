import { assert, assertEquals } from '@std/assert';
import { signInitData, signWidget, verifyInitData, verifyWidget } from './telegram.ts';
import { isAllowedOrigin } from './cors.ts';

const TOKEN = '123456:TEST-token';
const now = 1_800_000_000;

Deno.test('initData: to‘g‘ri imzo qabul qilinadi', async () => {
  const initData = await signInitData(
    {
      auth_date: String(now - 60),
      query_id: 'AAE',
      user: JSON.stringify({ id: 42, first_name: 'Aziz', username: 'aziz' }),
    },
    TOKEN,
  );
  const r = await verifyInitData(initData, TOKEN, now);
  assert(r.ok);
  if (r.ok) assertEquals(r.user.id, 42);
});

Deno.test('initData: signature maydoni bilan ham ishlaydi', async () => {
  const initData = await signInitData(
    { auth_date: String(now), signature: 'abc', user: JSON.stringify({ id: 7 }) },
    TOKEN,
  );
  assert((await verifyInitData(initData, TOKEN, now)).ok);
});

Deno.test('initData: o‘zgartirilgan ma’lumot rad etiladi', async () => {
  const initData = await signInitData(
    { auth_date: String(now), user: JSON.stringify({ id: 42 }) },
    TOKEN,
  );
  const forged = initData.replace('42', '43');
  assertEquals(await verifyInitData(forged, TOKEN, now), { ok: false, reason: 'bad_hash' });
  assertEquals(await verifyInitData(initData, 'boshqa:token', now), {
    ok: false,
    reason: 'bad_hash',
  });
});

Deno.test('initData: 24 soatdan eski — rad', async () => {
  const initData = await signInitData(
    { auth_date: String(now - 25 * 3600), user: JSON.stringify({ id: 1 }) },
    TOKEN,
  );
  assertEquals(await verifyInitData(initData, TOKEN, now), { ok: false, reason: 'expired' });
});

Deno.test('initData: hash yo‘q — rad', async () => {
  assertEquals(await verifyInitData('auth_date=1', TOKEN, now), { ok: false, reason: 'no_hash' });
});

Deno.test('widget: to‘g‘ri imzo va soxta imzo', async () => {
  const data = await signWidget(
    { id: 42, first_name: 'Aziz', username: 'aziz', auth_date: now - 10 },
    TOKEN,
  );
  const r = await verifyWidget(data, TOKEN, now);
  assert(r.ok);
  if (r.ok) assertEquals(r.user.username, 'aziz');
  assertEquals(await verifyWidget({ ...data, id: 43 }, TOKEN, now), {
    ok: false,
    reason: 'bad_hash',
  });
  // Mini App kaliti widget uchun ishlamasligi kerak (boshqa algoritm)
  const asInit = await signInitData({ auth_date: String(now), id: '42' }, TOKEN);
  const p = Object.fromEntries(new URLSearchParams(asInit));
  assertEquals((await verifyWidget(p, TOKEN, now)).ok, false);
});

Deno.test('CORS: faqat ruxsat etilgan domenlar', () => {
  const list = ['https://ustadaftar.uz'];
  assert(isAllowedOrigin('https://ustadaftar.uz', list));
  assert(isAllowedOrigin('http://localhost:5173', list));
  assert(isAllowedOrigin('http://127.0.0.1:4173', list));
  assert(!isAllowedOrigin('https://evil.uz', list));
  assert(!isAllowedOrigin('https://ustadaftar.uz.evil.com', list));
  assert(!isAllowedOrigin(null, list));
});
