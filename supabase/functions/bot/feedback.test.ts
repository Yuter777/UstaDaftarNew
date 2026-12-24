import { assert, assertEquals } from '@std/assert';
import {
  CAPTION_LIMIT,
  feedbackHeader,
  feedbackKind,
  replyTarget,
  tashkentDay,
  withHeader,
} from './feedback.ts';

const sender = {
  id: 123456789,
  firstName: 'Ali',
  lastName: 'Valiyev',
  username: 'ali_usta',
  lang: 'uz',
  hasProfile: true,
  sites: 3,
  workers: 12,
};

Deno.test('fikr turi: matn va ovozli xabar qabul qilinadi, buyruq yo‘q', () => {
  assertEquals(feedbackKind({ text: 'Davomat tushunarsiz' }), 'text');
  assertEquals(feedbackKind({ voice: { file_id: 'x' } }), 'voice');
  assertEquals(feedbackKind({ video_note: {} }), 'video_note');
  assertEquals(feedbackKind({ photo: [{}] }), 'photo');
  assertEquals(feedbackKind({ text: '/start' }), null);
  assertEquals(feedbackKind({ text: '   ' }), null);
  assertEquals(feedbackKind({}), null);
});

Deno.test('sarlavha: kim, daftar va javob belgisi', () => {
  const h = feedbackHeader(sender);
  assert(h.includes('Ali Valiyev (@ali_usta)'));
  assert(h.includes('3 obyekt · 12 odam'));
  assertEquals(replyTarget(h), 123456789);
  const noProfile = feedbackHeader({ ...sender, username: undefined, hasProfile: false });
  assert(noProfile.includes('Daftar hali ochilmagan'));
  assert(!noProfile.includes('@'));
});

Deno.test('javob belgisi: birinchisi olinadi, matndagi soxtasi emas', () => {
  const msg = withHeader(feedbackHeader(sender), 'menga yozing #u999999999', 4096);
  assertEquals(replyTarget(msg), 123456789);
  assertEquals(replyTarget(withHeader(feedbackHeader(sender), '#u999999999', 4096)), 123456789);
  const spoofName = feedbackHeader({ ...sender, firstName: '#u999999999', lastName: undefined });
  assertEquals(replyTarget(spoofName), 123456789);
  assertEquals(replyTarget('oddiy matn'), null);
  assertEquals(replyTarget(undefined), null);
});

Deno.test('uzun matn Telegram chegarasiga sig‘adi', () => {
  const h = feedbackHeader(sender);
  const long = 'a'.repeat(5000);
  const caption = withHeader(h, long, CAPTION_LIMIT);
  assertEquals(caption.length, CAPTION_LIMIT);
  assert(caption.endsWith('…'));
  // emoji o‘rtasidan kesilmaydi
  const emoji = withHeader(h, '🎤'.repeat(2000), CAPTION_LIMIT);
  assert(emoji.length <= CAPTION_LIMIT);
  assert(!/[\uD800-\uDBFF]…$/.test(emoji));
  assertEquals(withHeader(h, undefined, CAPTION_LIMIT), h);
  assertEquals(withHeader(h, 'qisqa', 4096), `${h}\n\nqisqa`);
});

Deno.test('Toshkent kuni: UTC 20:00 dan keyin ertangi kun', () => {
  assertEquals(tashkentDay(Date.UTC(2026, 11, 24, 18, 59)), '2026-12-24');
  assertEquals(tashkentDay(Date.UTC(2026, 11, 24, 19, 0)), '2026-12-25');
});
