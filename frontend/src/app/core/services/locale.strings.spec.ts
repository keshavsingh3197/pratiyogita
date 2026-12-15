import { describe, expect, it } from 'vitest';
import { BUILTIN_EN, BUILTIN_HI } from './locale.strings';

const DEVANAGARI = /[ऀ-ॿ]/;

describe('built-in strings', () => {
  it('has every key in both English and Hindi', () => {
    expect(Object.keys(BUILTIN_HI).sort()).toEqual(Object.keys(BUILTIN_EN).sort());
  });

  it('has no empty values', () => {
    for (const map of [BUILTIN_EN, BUILTIN_HI]) {
      for (const [key, value] of Object.entries(map)) {
        expect(value.trim().length > 0 || key.endsWith('accountNoteAfter'), key).toBe(true);
      }
    }
  });

  it('keeps English free of Devanagari and Hindi in Devanagari (language names excepted)', () => {
    const exempt = new Set(['ecosystem.language.en', 'ecosystem.language.hi', 'pratiyogita.contribute.upiVpa',
      'pratiyogita.admin.ads.sponsorUrl']);
    for (const [key, value] of Object.entries(BUILTIN_EN)) {
      if (exempt.has(key)) continue;
      expect(DEVANAGARI.test(value), `en ${key}`).toBe(false);
    }
    for (const [key, value] of Object.entries(BUILTIN_HI)) {
      if (exempt.has(key)) continue;
      expect(DEVANAGARI.test(value), `hi ${key}`).toBe(true);
    }
  });

  it('uses the same placeholders in both languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(BUILTIN_EN)) {
      expect(ph(BUILTIN_HI[key]), key).toEqual(ph(BUILTIN_EN[key]));
    }
  });
});
