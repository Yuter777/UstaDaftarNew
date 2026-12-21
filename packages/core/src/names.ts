/** Odam ismlari: har bir so‘z bosh harf bilan. */

/**
 * Ismdan keyin keladigan murojaat so‘zlari kichik harfda qoladi:
 * «Rustam aka», «Dilnoza opa», «Anvar usta».
 */
const HONORIFICS = new Set([
  'aka',
  'uka',
  'opa',
  'singil',
  'ota',
  'ona',
  'buva',
  'buvi',
  'xola',
  'amaki',
  "tog'a",
  'domla',
  'usta',
  'hoji',
  'ака',
  'ука',
  'опа',
  'сингил',
  'ота',
  'она',
  'бува',
  'буви',
  'хола',
  'амаки',
  'тоға',
  'домла',
  'уста',
  'ҳожи',
]);

/** o‘ / o' / oʻ — hammasi bitta ko‘rinishga keltiriladi (taqqoslash uchun) */
const APOSTROPHES = /[‘’`ʻʼ]/g;

function capitalize(word: string): string {
  const [first = '', ...rest] = [...word];
  // toUpperCase — qurilma tiliga bog‘liq emas (turk «i → İ» muammosi bo‘lmaydi)
  return first.toUpperCase() + rest.join('');
}

/**
 * «ali valiyev» → «Ali Valiyev», «rustam aka» → «Rustam aka».
 * Ortiqcha bo‘shliqlar olib tashlanadi; so‘zning qolgan harflari o‘zgarmaydi.
 */
export function formatName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, i) => {
      const plain = word.toLowerCase().replace(APOSTROPHES, "'");
      if (i > 0 && HONORIFICS.has(plain)) return word.toLowerCase();
      return capitalize(word);
    })
    .join(' ');
}
