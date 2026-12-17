import { describe, expect, it } from 'vitest';
import type { Word } from '@s47/core';
import { SIGNS, findSign, annotateSigns, devanagariToUrdu, VECTOR_STICKERS } from '../src/index.ts';

describe('sign dictionary', () => {
  it('has 60+ entries with unique ids', () => {
    expect(SIGNS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(SIGNS.map((s) => s.id)).size).toBe(SIGNS.length);
    for (const v of VECTOR_STICKERS) if (v !== 'sparkle') expect(SIGNS.some((s) => s.id === v) || v === 'clock').toBe(true);
  });
  const cases: [string, string][] = [
    ['दिल', 'heart'], ['दिलों', 'heart'], ['दर्द', 'heart-break'], ['देखकर', 'eye'], ['ख्वाब', 'dream-bubble'], ['ख़्वाब', 'dream-bubble'],
    ['आँसू', 'tear'], ['आंसू', 'tear'], ['चाँद', 'moon'], ['सूरज', 'sun'], ['बारिश', 'rain'], ['आग', 'fire'], ['पैसा', 'money'], ['घर', 'house'],
    ['माँ', 'mother'], ['दोस्त', 'friends'], ['प्यार', 'heart'], ['गुस्सा', 'anger'], ['हँसी', 'laugh'], ['रोना', 'cry'], ['सपना', 'dream-bubble'],
    ['रास्ता', 'road'], ['dil', 'heart'], ['dekh', 'eye'], ['khwaab', 'dream-bubble'], ['baarish', 'rain'], ['Dosti,', 'friends'], ['love', 'heart'],
    ['वक़्त', 'clock'], ['waqt', 'clock'],
  ];
  it.each(cases)('%s → %s', (w, id) => { expect(findSign(w)?.id).toBe(id); });
  it('matches Urdu-script tokens through transliteration', () => {
    expect(findSign(devanagariToUrdu('दर्द'))?.id).toBe('heart-break');
  });
  it('does not fire on unrelated words', () => {
    for (const w of ['आगे', 'और', 'the', 'है', 'तो', 'range', 'darling']) expect(findSign(w)).toBeUndefined();
  });
  it('annotates words', () => {
    const out = annotateSigns<Word>([{ w: 'मेरा', t: 0, e: 1 }, { w: 'दिल', t: 1, e: 2 }]);
    expect(out[1].sign).toBe('heart');
    expect(out[0].sign).toBeUndefined();
  });
});
