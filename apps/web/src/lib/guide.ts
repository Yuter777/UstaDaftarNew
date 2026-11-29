/**
 * Yangi foydalanuvchi uchun qo‘llanma (Guide.vue) va bir martalik maslahatlar.
 * Qurilmada eslab qolinadi (localStorage): bir marta ko‘rsatiladi, Profil → «Qo‘llanma» dan qayta.
 */
import { ref } from 'vue';

const GUIDE_KEY = 'usta-daftar:guide-seen:v1';
const TIP_PREFIX = 'usta-daftar:tip:';

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function write(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // localStorage yopiq — keyingi safar yana ko‘rsatiladi
  }
}

/** Qo‘llanma ochiqmi (App.vue ko‘rsatadi) */
export const guideOpen = ref(false);

export function openGuide(): void {
  guideOpen.value = true;
}

export function closeGuide(): void {
  guideOpen.value = false;
  write(GUIDE_KEY);
}

/** Yangi brigada (hali obyekt ham, odam ham yo‘q) va qo‘llanma ko‘rilmagan — bir marta */
export function maybeOpenGuide(isEmptyTeam: boolean): void {
  if (isEmptyTeam && !read(GUIDE_KEY)) openGuide();
}

/** Bir martalik maslahat (masalan, birinchi davomat) — yopilgach qaytib chiqmaydi */
export function useTip(name: string) {
  const key = TIP_PREFIX + name;
  const visible = ref(!read(key));
  return {
    visible,
    dismiss() {
      visible.value = false;
      write(key);
    },
  };
}
