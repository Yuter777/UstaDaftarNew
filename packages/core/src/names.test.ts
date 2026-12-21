import { describe, expect, it } from 'vitest';
import { formatName } from './names.ts';

describe('formatName', () => {
  it('har bir so‘zni bosh harf bilan yozadi', () => {
    expect(formatName('ali')).toBe('Ali');
    expect(formatName('ali valiyev')).toBe('Ali Valiyev');
    expect(formatName('  sardor   karimov ')).toBe('Sardor Karimov');
  });

  it('o‘zbek harflari va kirill', () => {
    expect(formatName('o‘tkir')).toBe('O‘tkir');
    expect(formatName('g‘ayrat sh')).toBe('G‘ayrat Sh');
    expect(formatName('шерзод')).toBe('Шерзод');
    expect(formatName('иван петров')).toBe('Иван Петров');
  });

  it('qolgan harflarga tegmaydi', () => {
    expect(formatName('ALI')).toBe('ALI');
    expect(formatName('McDonald')).toBe('McDonald');
  });

  it('murojaat so‘zlari kichik harfda qoladi', () => {
    expect(formatName('rustam aka')).toBe('Rustam aka');
    expect(formatName('Rustam Aka')).toBe('Rustam aka');
    expect(formatName('dilnoza opa')).toBe('Dilnoza opa');
    expect(formatName('anvar tog‘a')).toBe('Anvar tog‘a');
    expect(formatName('рустам ака')).toBe('Рустам ака');
    // birinchi so‘z bo‘lsa — oddiy ism
    expect(formatName('usta')).toBe('Usta');
  });

  it('bo‘sh satr', () => {
    expect(formatName('')).toBe('');
    expect(formatName('   ')).toBe('');
  });

  it('turk tilidagi qurilmada ham «i» → «I»', () => {
    expect(formatName('ilhom')).toBe('Ilhom');
  });
});
