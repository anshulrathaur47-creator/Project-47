import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Word } from '@s47/core';
import { mulberry32 } from '@s47/core';
import { alignLyrics, devanagariToUrdu, urduToDevanagari, skeleton, skeletonSimilarity, devanagariToRoman, hasArabic } from '../src/index.ts';

const fx = (f: string) => fileURLToPath(new URL(`../../../fixtures/${f}`, import.meta.url));
const lyrics = readFileSync(fx('lyrics_toba.txt'), 'utf8');
const gold: Word[] = JSON.parse(readFileSync(fx('toba_vo_20s.words.json'), 'utf8'));

/** ASR-like word list: 30% of tokens in Urdu script, a few deletions, one split token, small jitter. */
function degradedAsr(seed: number): { asr: Word[]; urdu: number; deleted: number } {
  const rnd = mulberry32(seed);
  const order = gold.map((_, i) => i).sort((a, b) => (Math.sin(a * 12.9898 + seed) * 43758.5453 % 1) - (Math.sin(b * 12.9898 + seed) * 43758.5453 % 1));
  const urduSet = new Set(order.slice(0, Math.round(gold.length * 0.3)));
  const delSet = new Set(order.slice(-6).filter((i) => i > 0 && i < gold.length - 1 && i !== 6).slice(0, 3));
  const asr: Word[] = [];
  let urdu = 0, deleted = 0;
  gold.forEach((w, i) => {
    if (delSet.has(i)) { deleted++; return; }
    let text = w.w;
    if (urduSet.has(i)) { text = devanagariToUrdu(text); urdu++; }
    const j = (rnd() - 0.5) * 0.04;
    if (i === 6) { // ASR splits "बच्पन" into two tokens
      const mid = (w.t + w.e) / 2;
      asr.push({ w: 'बच', t: w.t + j, e: mid }, { w: 'पन', t: mid, e: w.e + j });
      return;
    }
    asr.push({ w: text, t: Math.max(0, w.t + j), e: w.e + j });
  });
  return { asr, urdu, deleted };
}

describe('lyric aligner', () => {
  for (const seed of [1, 7, 42, 2024]) {
    it(`times >= 95% of words within ±0.15 s with 30% Urdu-script ASR (seed ${seed})`, () => {
      const { asr, urdu, deleted } = degradedAsr(seed);
      expect(urdu / gold.length).toBeGreaterThanOrEqual(0.25);
      expect(deleted).toBeGreaterThan(0);
      const res = alignLyrics(lyrics, asr);
      expect(res.total).toBe(gold.length);
      const within = res.words.filter((w, i) => Math.abs(w.t - gold[i].t) <= 0.15 && Math.abs(w.e - gold[i].e) <= 0.15).length;
      expect(within / gold.length).toBeGreaterThanOrEqual(0.95);
      expect(res.coverage).toBeGreaterThanOrEqual(0.9);
      for (let i = 1; i < res.words.length; i++) {
        expect(res.words[i].t).toBeGreaterThanOrEqual(res.words[i - 1].t);
        expect(res.words[i - 1].e).toBeLessThanOrEqual(res.words[i].t + 1e-9);
      }
      for (const w of res.words) expect(w.e).toBeGreaterThanOrEqual(w.t);
      // display text is the user's lyric text, never the ASR's Urdu
      for (const l of res.lines) for (const w of l.words) expect(hasArabic(w.w)).toBe(false);
    });
  }

  it('aligns the Roman-script version of the same VO to Devanagari ASR', () => {
    const script = lyrics.split('# script')[1].split('\n').filter((l: string) => l.trim()).slice(0, 4);
    const res = alignLyrics(script, gold);
    expect(res.coverage).toBeGreaterThan(0.75);
    const find = (w: string) => res.words.find((x) => x.w.toLowerCase().startsWith(w));
    expect(Math.abs(find('waqt')!.t - 0.14)).toBeLessThan(0.2);
    expect(Math.abs(find('dard')!.t - gold.find((g) => g.w.startsWith('दर'))!.t)).toBeLessThan(0.3);
  });

  it('interpolates lyric words the ASR dropped, and handles empty input', () => {
    const asr = gold.filter((_, i) => i !== 10 && i !== 11);
    const res = alignLyrics(lyrics, asr);
    expect(res.words[10].matched).toBe(false);
    expect(res.words[10].t).toBeGreaterThanOrEqual(res.words[9].e - 1e-9);
    expect(res.words[11].e).toBeLessThanOrEqual(res.words[12].t + 1e-9);
    expect(alignLyrics('', gold).total).toBe(0);
    const none = alignLyrics('एक दो तीन', []);
    expect(none.total).toBe(3);
    expect(none.words[2].t).toBeGreaterThan(none.words[0].t);
  });

  it('honours forced "start|end|text" line timings', () => {
    const res = alignLyrics('10|12|दिल तो पागल है', []);
    expect(res.lines[0].start).toBe(10);
    expect(res.words[0].t).toBe(10);
    expect(res.words[3].e).toBeLessThanOrEqual(12);
  });
});

describe('skeletons and transliteration', () => {
  it('maps the same word in three scripts to the same skeleton', () => {
    expect(skeleton('वक़्त')).toBe(skeleton('وقت'));
    expect(skeleton('waqt')).toBe(skeleton('वक्त'));
    expect(skeletonSimilarity(skeleton('दर्द'), skeleton('dard'))).toBe(1);
    expect(skeletonSimilarity(skeleton('मोहब्बत'), skeleton('محبت'))).toBeGreaterThan(0.7);
  });
  it('Urdu → Devanagari reads naturally for common words', () => {
    expect(urduToDevanagari('دیکھ')).toBe('देख');
    expect(skeleton(urduToDevanagari('پیسہ'))).toBe(skeleton('पैसा'));
    expect(skeleton(urduToDevanagari('دل'))).toBe(skeleton('दिल'));
    const round = devanagariToUrdu('दिल तो पागल है');
    expect(hasArabic(round)).toBe(true);
    expect(skeleton(urduToDevanagari(round).split(' ')[2])).toBe(skeleton('पागल'));
  });
  it('romanises Devanagari to Hinglish', () => {
    expect(devanagariToRoman('दिल तो पागल है')).toBe('dil to paagal hai');
    expect(devanagariToRoman('वक़्त')).toBe('vaqt');
    expect(devanagariToRoman('प्यार')).toBe('pyaar');
  });
});

describe('aligner performance', () => {
  it('aligns a 1500-word script with Urdu drift in well under 2 s', () => {
    const vocab = ['दिल', 'वक्त', 'प्यार', 'सपना', 'रास्ता', 'घर', 'माँ', 'दोस्त', 'बारिश', 'चाँद', 'सूरज', 'आग', 'पैसा', 'हँसी', 'रोना', 'गुस्सा', 'तोबा', 'जब', 'था', 'इक',
      'कहानी', 'ज़िंदगी', 'मोहब्बत', 'नज़र', 'शहर', 'गली', 'मंज़िल', 'सफ़र', 'याद', 'बात'];
    const N = 1500;
    const words: string[] = [];
    for (let k = 0; k < N; k++) words.push(vocab[(k * 7 + (k >> 3) + ((k * k) % 11)) % vocab.length]);
    const lyr: string[] = [];
    for (let k = 0; k < N; k += 6) lyr.push(words.slice(k, k + 6).join(' '));
    const asr = words.map((w, k) => ({ w: k % 3 === 0 ? devanagariToUrdu(w) : w, t: k * 0.4, e: k * 0.4 + 0.3 })).filter((_, k) => k % 17 !== 5);
    const t0 = performance.now();
    const r = alignLyrics(lyr.join('\n'), asr);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(2000);
    const good = r.words.filter((w, k) => Math.abs(w.t - k * 0.4) <= 0.15).length;
    expect(good / N).toBeGreaterThanOrEqual(0.95);
  });
});
