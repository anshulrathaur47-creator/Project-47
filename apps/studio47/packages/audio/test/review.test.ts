// Regression tests from the adversarial review (each one failed before its fix).
import { describe, expect, it } from 'vitest';
import { cutFillersPlan, detectFillers, detectSilences, duckEnvelope, envelopeAt, fillerRanges, AudioDecodeCache } from '../src/index.ts';
import type { Word } from '@s47/core';
import { sine } from './helpers.ts';

describe('review: fillers at the edges of the word list', () => {
  const words: Word[] = [
    { w: 'umm', t: 0.1, e: 0.4 },
    { w: 'namaste', t: 0.6, e: 1.0 },
    { w: 'dosto', t: 1.05, e: 1.4 },
    { w: 'uh', t: 1.7, e: 1.9 },
  ];
  it('first and last word fillers give finite cut ranges', () => {
    const hits = detectFillers(words);
    expect(hits.map((h) => h.word)).toEqual(['umm', 'uh']);
    const ranges = fillerRanges(words, hits);
    for (const [a, b] of ranges) { expect(Number.isFinite(a)).toBe(true); expect(Number.isFinite(b)).toBe(true); expect(b).toBeGreaterThan(a); }
    const plan = cutFillersPlan(words);
    expect(plan.length).toBe(2);
    expect(plan[0][0]).toBeLessThanOrEqual(0.1);
    expect(plan[0][1]).toBeGreaterThanOrEqual(0.4);
    expect(plan[0][1]).toBeLessThan(0.6);
    expect(plan[1][0]).toBeGreaterThan(1.4);
    expect(plan[1][1]).toBeGreaterThanOrEqual(1.9);
  });
});

describe('review: duck envelope with a short hold', () => {
  it('stays time-monotonic and never exceeds unity / goes below the depth', () => {
    const env = duckEnvelope([[1, 1.5], [1.6, 2.2]], { hold: 0.05 });
    for (let i = 1; i < env.length; i++) expect(env[i][0]).toBeGreaterThanOrEqual(env[i - 1][0]);
    // in the 100 ms gap the music must not jump back up to full level
    const gapDb = 20 * Math.log10(envelopeAt(env, 1.55));
    expect(gapDb).toBeLessThan(-6);
    for (const [, g] of env) { expect(g).toBeLessThanOrEqual(1 + 1e-9); expect(20 * Math.log10(g)).toBeGreaterThanOrEqual(-12 - 1e-6); }
  });
});

describe('review: silence noise-floor adaptation on audio without real silence', () => {
  it('a quiet (−30 dBFS) passage inside loud speech/music is not "silence"', () => {
    const sr = 16000;
    const loud = sine(220, 1.5, sr, 0.3), quiet = sine(220, 1.0, sr, 0.0316); // −10.5 and −30 dBFS peak
    const x = new Float32Array(loud.length * 2 + quiet.length);
    x.set(loud, 0); x.set(quiet, loud.length); x.set(loud, loud.length + quiet.length);
    const r = detectSilences(x, sr);
    expect(r.silences).toEqual([]);
    expect(r.enterDb).toBeLessThanOrEqual(-30);
  });
});

describe('review: decode cache', () => {
  function fakeCtx(fail = false) {
    let decodes = 0;
    const ctx = {
      sampleRate: 48000,
      get decodes() { return decodes; },
      async decodeAudioData(_d: ArrayBuffer): Promise<AudioBuffer> {
        decodes++;
        if (fail) throw new Error('EncodingError: no audio track');
        return { length: 48000, numberOfChannels: 2, sampleRate: 48000, duration: 1 } as unknown as AudioBuffer;
      },
      createBuffer(): AudioBuffer { throw new Error('unused'); },
    };
    return ctx;
  }
  const sources = { sfxUrl: () => undefined, assetBlob: async () => new ArrayBuffer(8) };

  it('does not re-decode a file that has no decodable audio on every update', async () => {
    const cache = new AudioDecodeCache();
    const ctx = fakeCtx(true);
    await expect(cache.asset(ctx, 'v1', sources)).rejects.toThrow();
    await expect(cache.asset(ctx, 'v1', sources)).rejects.toThrow();
    expect(ctx.decodes).toBe(1);
    cache.delete('v1'); // relink → try again
    await expect(cache.asset(ctx, 'v1', sources)).rejects.toThrow();
    expect(ctx.decodes).toBe(2);
  });

  it('byte accounting stays consistent when an entry is deleted while decoding', async () => {
    const cache = new AudioDecodeCache();
    const ctx = fakeCtx();
    const p = cache.asset(ctx, 'a1', sources);
    cache.delete('a1');
    await p;
    expect(cache.size).toBe(0);
    expect(cache.usedBytes).toBe(0);
  });
});
