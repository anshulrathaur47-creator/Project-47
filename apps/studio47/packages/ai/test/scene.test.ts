import { describe, it, expect } from 'vitest';
import { decodeRgb, fixture, readJson, rgbSampler } from './helpers.ts';
import { detectCuts, hsvHistogram, chiSquare, HIST_BINS } from '../src/scene/histCut.ts';
import { detectBlack, cutsFromBlack, lumaStats, isBlack } from '../src/scene/fade.ts';
import { detectScenes } from '../src/scene/detect.ts';

const FRAME = 1 / 30;

describe('hsv histogram + chi-square', () => {
  it('normalises and measures identical/disjoint frames', () => {
    const mk = (r: number, g: number, b: number) => { const d = new Uint8Array(4 * 4 * 3); for (let i = 0; i < 16; i++) d.set([r, g, b], i * 3); return { data: d, width: 4, height: 4, channels: 3 as const }; };
    const red = hsvHistogram(mk(255, 0, 0)), blue = hsvHistogram(mk(0, 0, 255)), black = hsvHistogram(mk(0, 0, 0));
    expect(red.length).toBe(HIST_BINS);
    expect(red.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(chiSquare(red, red)).toBe(0);
    expect(chiSquare(red, blue)).toBeCloseTo(1, 6);
    expect(chiSquare(black, blue)).toBeCloseTo(1, 6);
  });
});

describe('scene cuts on fixtures/cuts.mp4', () => {
  const dec = decodeRgb(fixture('cuts.mp4'));
  const truth = readJson<{ cuts: number[]; duration: number }>(fixture('cuts.json'));
  it('finds 1.0 / 2.5 / 4.0 within ±1 frame and nothing else', async () => {
    const s = rgbSampler(dec);
    const r = await detectCuts(s, truth.duration, { fps: 30 });
    const ts = r.cuts.map((c) => c.t);
    expect(ts.length).toBe(truth.cuts.length);
    truth.cuts.forEach((c, i) => expect(Math.abs(ts[i] - c)).toBeLessThanOrEqual(FRAME + 1e-6));
    // analysis is ~12 fps plus a few refinement frames, not every frame
    expect(s.calls).toBeLessThan(dec.frames.length);
  });
  it('detectScenes merges hard cuts and black fades', async () => {
    const r = await detectScenes(rgbSampler(dec), { duration: truth.duration, fps: 30 });
    expect(r.cuts.length).toBe(3);
    expect(r.black.length).toBe(0);
  });
});

describe('black segment on fixtures/black1s.mp4', () => {
  const dec = decodeRgb(fixture('black1s.mp4'));
  const truth = readJson<{ black: [number, number][]; cuts: number[]; duration: number }>(fixture('black1s.json'));
  it('finds black [2.0, 3.0] ±1 frame as hard cut in/out and the two cuts', async () => {
    const r = await detectScenes(rgbSampler(dec), { duration: truth.duration, fps: 30 });
    expect(r.black.length).toBe(1);
    expect(Math.abs(r.black[0].start - truth.black[0][0])).toBeLessThanOrEqual(FRAME + 1e-6);
    expect(Math.abs(r.black[0].end - truth.black[0][1])).toBeLessThanOrEqual(FRAME + 1e-6);
    expect(r.black[0].enter).toBe('cut');
    expect(r.black[0].exit).toBe('cut');
    expect(r.cuts.length).toBe(truth.cuts.length);
    truth.cuts.forEach((c, i) => expect(Math.abs(r.cuts[i] - c)).toBeLessThanOrEqual(FRAME + 1e-6));
  });
  it('classifies a synthetic fade-out → fade-in and puts one cut mid-black', async () => {
    // 30 fps, 4 s: bright grey fading to black over 1 s, black 1 s, fading up to a different colour.
    const fps = 30, n = 120;
    const frames: Uint8Array[] = [];
    for (let f = 0; f < n; f++) {
      const t = f / fps;
      let level = 0, col: [number, number, number] = [200, 200, 200];
      if (t < 1) level = 1; else if (t < 2) level = 2 - t; else if (t < 3) level = 0; else { level = Math.min(1, t - 3); col = [40, 120, 220]; }
      // textured frame (horizontal gradient + a seeded speckle) so the histogram is spread like real footage
      const d = new Uint8Array(32 * 18 * 3);
      for (let p = 0; p < 32 * 18; p++) {
        const g = 0.45 + 0.55 * ((p % 32) / 31) * (0.85 + 0.15 * (((p * 2654435761) >>> 0) % 97) / 96);
        d.set(col.map((c) => Math.round(c * level * g)), p * 3);
      }
      frames.push(d);
    }
    const r = await detectScenes(rgbSampler({ frames, w: 32, h: 18 }), { duration: 4, fps });
    expect(r.black.length).toBe(1);
    expect(r.black[0].enter).toBe('fade');
    expect(r.black[0].exit).toBe('fade');
    expect(r.cuts, JSON.stringify({ cuts: r.cuts, black: r.black, hard: r.hardCuts })).toHaveLength(1);
    expect(r.cuts[0]).toBeGreaterThan(r.black[0].start);
    expect(r.cuts[0]).toBeLessThan(r.black[0].end);
  });
  it('isBlack / lumaStats basics', () => {
    const d = new Uint8Array(10 * 10 * 4);
    expect(isBlack(lumaStats({ data: d, width: 10, height: 10, channels: 4 }))).toBe(true);
    d.fill(128);
    expect(isBlack(lumaStats({ data: d, width: 10, height: 10, channels: 4 }))).toBe(false);
    expect(cutsFromBlack([{ start: 2, end: 3, enter: 'cut', exit: 'cut' }], [2])).toEqual([3]);
  });
});
