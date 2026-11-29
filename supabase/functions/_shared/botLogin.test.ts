import { assert, assertEquals, assertMatch } from '@std/assert';
import {
  describeDevice,
  isExpired,
  LOGIN_TOKEN_RE,
  newLoginToken,
  tokenFromStart,
} from './botLogin.ts';

Deno.test('newLoginToken: 43 belgi, Telegram start parametriga mos, har safar boshqa', () => {
  const a = newLoginToken();
  assertMatch(a, LOGIN_TOKEN_RE);
  assert(`login_${a}`.length <= 64);
  assert(a !== newLoginToken());
});

Deno.test('tokenFromStart', () => {
  const t = newLoginToken();
  assertEquals(tokenFromStart(`login_${t}`), t);
  assertEquals(tokenFromStart(` login_${t} `), t);
  assertEquals(tokenFromStart(''), null);
  assertEquals(tokenFromStart(undefined), null);
  assertEquals(tokenFromStart('login_qisqa'), null);
  assertEquals(tokenFromStart(t), null);
  assertEquals(tokenFromStart(`login_${t.slice(1)}!`), null);
});

Deno.test('isExpired', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  assert(isExpired('2026-11-29T11:59:59Z', now));
  assert(!isExpired('2026-11-29T12:04:00Z', now));
  assert(isExpired('noto‘g‘ri', now));
});

Deno.test('describeDevice', () => {
  assertEquals(
    describeDevice(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    ),
    'Chrome · Windows',
  );
  assertEquals(
    describeDevice(
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 YaBrowser/24.10 Mobile Safari/537.36',
    ),
    'Yandex · Android',
  );
  assertEquals(
    describeDevice(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    ),
    'Safari · iPhone',
  );
  assertEquals(describeDevice(null), '');
});
