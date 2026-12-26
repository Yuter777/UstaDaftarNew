/**
 * Kirishlarni hisoblash (analitika paneli uchun): ilova har ochilganda bitta yengil so‘rov.
 * Bazada kuniga bitta qator har qurilma uchun (`app_visits`), `track_visit` RPC orqali.
 *
 * Yuborilmaydi: aniq URL (faqat yo‘l shabloni, masalan `/sites/:id` yoki `/share/:token`),
 * to‘liq referrer (faqat domen), shaxsiy ma’lumot. Xato bo‘lsa jim — ilova ishiga ta’sir qilmaydi.
 */
import type { RouteLocationNormalized } from 'vue-router';
import { dataSource } from '@/data';
import { i18n } from '@/i18n';
import { isNative } from './native';
import { isOffline } from './net';
import { supabase } from './supabase';
import { telegram } from './telegram';

const VISITOR_KEY = 'usta-daftar:visitor';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Shu sahifa yuklanishida oxirgi yuborilgan holat: kun + foydalanuvchi */
let lastKey: string | null = null;

function uuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function visitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && UUID_RE.test(saved)) return saved;
    const id = uuidV4();
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return uuidV4();
  }
}

export function deviceOf(ua: string): 'mobile' | 'tablet' | 'desktop' {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android|Windows Phone|Opera Mini/i.test(ua)) return 'mobile';
  return 'desktop';
}

function sourceOf(): 'telegram' | 'pwa' | 'web' {
  if (telegram.isInside) return 'telegram';
  if (isNative) return 'pwa'; // bazada alohida «android» turi yo‘q
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return 'pwa';
  } catch {
    /* empty */
  }
  return 'web';
}

function referrerHost(): string | null {
  try {
    if (!document.referrer) return null;
    const host = new URL(document.referrer).hostname;
    return host && host !== location.hostname ? host : null;
  } catch {
    return null;
  }
}

/**
 * JS ishlatadigan robotlar (Vercel deploy skrinshoti, Lighthouse, qidiruv botlari, avtomatik testlar) —
 * kirish hisoblanmaydi. Ro‘yxat ataylab aniq: "bot" so‘zi telefon nomlarida ham uchraydi (Cubot).
 */
export function isBot(ua: string, webdriver = false): boolean {
  return (
    webdriver || /HeadlessChrome|Lighthouse|Googlebot|AdsBot|bingbot|YandexBot|PhantomJS/i.test(ua)
  );
}

/** Router `afterEach` dan chaqiriladi. Sahifa yuklanishida bir marta + kirgandan keyin yana bir marta. */
export async function trackVisit(to: RouteLocationNormalized): Promise<void> {
  if (dataSource !== 'supabase' || isOffline()) return;
  try {
    if (isBot(navigator.userAgent, navigator.webdriver === true)) return;
    const sb = supabase();
    const { data } = await sb.auth.getSession();
    const userId = data.session?.user.id ?? '';
    const day = new Date().toISOString().slice(0, 10);
    const key = `${day}|${userId}`;
    if (key === lastKey) return;
    lastKey = key;

    const pattern = to.matched[to.matched.length - 1]?.path ?? to.path;
    await sb.rpc('track_visit', {
      p_visitor: visitorId(),
      p_source: sourceOf(),
      p_device: deviceOf(navigator.userAgent),
      p_path: pattern,
      p_referrer: referrerHost(),
      p_lang: String(i18n.global.locale.value),
    });
  } catch {
    // analitika ixtiyoriy — jim
  }
}
