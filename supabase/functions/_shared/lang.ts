// Tillar: profiles.lang bilan bir xil. `uz` — o‘zbek (lotin), `uz-Cyrl` — ўзбек (кирилл), `ru` — rus.
export type Lang = 'uz' | 'uz-Cyrl' | 'ru';

export function isLang(v: unknown): v is Lang {
  return v === 'uz' || v === 'uz-Cyrl' || v === 'ru';
}

/** profiles.lang yoki Telegram `language_code` → bizning til (noma’lum bo‘lsa o‘zbek lotin) */
export function toLang(v: unknown): Lang {
  if (isLang(v)) return v;
  if (typeof v === 'string' && v.toLowerCase().startsWith('ru')) return 'ru';
  return 'uz';
}
