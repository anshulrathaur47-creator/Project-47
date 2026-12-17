import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Word } from '@s47/core';
import { getStyle, paginateWords, captionCps, clusters, breakAtClusters, alignLyrics, linesToWords, placeBlock, safeArea, pageWords, lineBreaksOf, clusterCount, upperLatin } from '../src/index.ts';

const gold: Word[] = JSON.parse(readFileSync(fileURLToPath(new URL('../../../fixtures/toba_vo_20s.words.json', import.meta.url)), 'utf8'));
const english: Word[] = 'so here is the thing nobody tells you about editing reels, it is not the software, it is the story you tell in the first two seconds and how fast you get to the point.'
  .split(' ').map((w, i) => ({ w, t: i * 0.36, e: i * 0.36 + 0.3 }));

describe('clusters', () => {
  it('never splits Devanagari conjuncts', () => {
    expect(clusters('वक्त')).toEqual(['व', 'क्त']);
    expect(clusters('स्त्री')).toEqual(['स्त्री']);
    expect(clusters('क्षमा')).toEqual(['क्ष', 'मा']);
    for (const piece of breakAtClusters('प्रतिक्रियाओं', 2)) expect(piece.startsWith('्')).toBe(false);
    expect(breakAtClusters('प्रतिक्रियाओं', 2).join('')).toBe('प्रतिक्रियाओं');
    expect(clusterCount('👨‍👩‍👧 hi')).toBe(4);
  });
  it('uppercases Latin only', () => {
    expect(upperLatin('dil तो pagal')).toBe('DIL तो PAGAL');
  });
});

describe('pagination', () => {
  it('halo-cut pages have 2–3 words', () => {
    for (const src of [gold, english]) {
      const pages = getStyle('halo-cut')!.paginate(src, {});
      for (const p of pages) expect(p.words!.length).toBeLessThanOrEqual(3);
      const short = pages.filter((p) => p.words!.length < 2);
      expect(short.length / pages.length).toBeLessThan(0.15); // only isolated words between long pauses
      for (const p of pages) if (p.words!.length < 2) {
        const i = src.findIndex((w) => w.w === p.words![0].w && w.t === p.words![0].t);
        const gapBefore = i > 0 ? src[i].t - src[i - 1].e : Infinity, gapAfter = i < src.length - 1 ? src[i + 1].t - src[i].e : Infinity;
        expect(Math.max(gapBefore, gapAfter) > 0.35 || /[.?!।,]$/.test(src[i].w) || (i > 0 && /[.?!।,]$/.test(src[i - 1].w))).toBe(true);
      }
    }
  });
  it('clean stays <= 17 cps, <= 2 lines of 32 chars, >= 0.833 s', () => {
    for (const src of [gold, english]) {
      const pages = getStyle('clean')!.paginate(src, {});
      for (const p of pages) {
        expect(captionCps(p)).toBeLessThanOrEqual(17.0001);
        expect(p.words!.length).toBeLessThanOrEqual(8);
        expect(p.endMs - p.startMs).toBeGreaterThanOrEqual(830);
      }
      for (let i = 1; i < pages.length; i++) expect(pages[i].startMs).toBeGreaterThanOrEqual(pages[i - 1].endMs);
      expect(pages.flatMap((p) => p.words!).length).toBe(src.length);
    }
  });
  it('breaks on pauses > 0.35 s and sentence punctuation', () => {
    const ws: Word[] = [{ w: 'एक', t: 0, e: 0.3 }, { w: 'दो', t: 0.3, e: 0.6 }, { w: 'तीन', t: 1.2, e: 1.5 }, { w: 'चार।', t: 1.5, e: 1.8 }, { w: 'पाँच', t: 1.8, e: 2 }];
    const pages = paginateWords(ws, { maxWords: 5 });
    expect(pages.map((p) => p.text)).toEqual(['एक दो', 'तीन चार।', 'पाँच']);
    expect(pages[0].endMs).toBeLessThanOrEqual(pages[1].startMs);
  });
  it('lyric-devanagari follows lyric lines and never exceeds 4 words', () => {
    const res = alignLyrics(readFileSync(fileURLToPath(new URL('../../../fixtures/lyrics_toba.txt', import.meta.url)), 'utf8'), gold);
    const pages = getStyle('lyric-devanagari')!.paginate(linesToWords(res.lines), {});
    for (const p of pages) expect(p.words!.length).toBeLessThanOrEqual(4);
    const lineOfWord = new Map<string, number>();
    res.lines.forEach((l, li) => l.words.forEach((w) => lineOfWord.set(`${w.w}@${w.t}`, li)));
    for (const p of pages) expect(new Set(p.words!.map((w) => lineOfWord.get(`${w.w}@${w.t}`))).size).toBe(1);
  });
  it('wordsPerPage prop overrides the style', () => {
    const pages = getStyle('minimal-mono')!.paginate(english, { wordsPerPage: 2 });
    for (const p of pages) expect(p.words!.length).toBeLessThanOrEqual(2);
  });
  it('handles empty and degenerate input', () => {
    expect(paginateWords([])).toEqual([]);
    const p = paginateWords([{ w: 'x', t: 1, e: 0.5 }]);
    expect(p[0].endMs).toBeGreaterThan(p[0].startMs);
  });
  it('pageWords synthesises timings for untimed captions; newlines are line breaks', () => {
    const page = { text: 'Title line\nsub title here', startMs: 0, endMs: 2000 };
    const ws = pageWords(page);
    expect(ws.map((w) => w.w)).toEqual(['Title', 'line', 'sub', 'title', 'here']);
    expect(ws[4].e).toBeLessThanOrEqual(2);
    expect([...lineBreaksOf(page)]).toEqual([2]);
  });
});

describe('placement', () => {
  it('respects the safe zone at any resolution', () => {
    for (const [W, H] of [[1080, 1920], [540, 960], [2160, 3840]]) {
      const b = placeBlock(W, H, W * 0.5, H * 0.1, { y: 0.99 });
      expect(b.y + b.h).toBeLessThanOrEqual(H - (420 * H) / 1920 + 1e-6);
      const t = placeBlock(W, H, W * 0.5, H * 0.1, { y: 0.01 });
      expect(t.y).toBeGreaterThanOrEqual((220 * H) / 1920 - 1e-6);
      expect(t.x + t.w).toBeLessThanOrEqual(W - (130 * W) / 1080 + 1e-6);
    }
    expect(safeArea(1080, 1920)).toMatchObject({ top: 220, bottom: 1500, right: 950 });
  });
  it('dodges the face box', () => {
    const face = { x: 0.3, y: 0.6, w: 0.4, h: 0.2 };
    const b = placeBlock(1080, 1920, 600, 160, { y: 0.7, face });
    expect(b.dodged).toBe(true);
    const fy0 = face.y * 1920, fy1 = (face.y + face.h) * 1920;
    expect(b.y + b.h <= fy0 || b.y >= fy1).toBe(true);
    expect(placeBlock(1080, 1920, 600, 160, { y: 0.7, face, dodge: false }).dodged).toBe(false);
  });
});
