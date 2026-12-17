import { describe, expect, it } from 'vitest';
import { measureLoudness, integratedLoudness, kWeightingFilters, normalizeInPlace, limitInPlace, truePeak, masterInPlace } from '../src/index.ts';
import { sine } from './helpers.ts';

describe('BS.1770-4 / R128', () => {
  it('K-weighting matches the BS.1770-4 48 kHz coefficients', () => {
    const [s, h] = kWeightingFilters(48000);
    expect(s.b0).toBeCloseTo(1.53512485958697, 7);
    expect(s.b1).toBeCloseTo(-2.69169618940638, 7);
    expect(s.b2).toBeCloseTo(1.19839281085285, 7);
    expect(s.a1).toBeCloseTo(-1.69065929318241, 7);
    expect(s.a2).toBeCloseTo(0.73248077421585, 7);
    expect(h.a1).toBeCloseTo(-1.99004745483398, 7);
    expect(h.a2).toBeCloseTo(0.99007225036621, 7);
  });
  it('−20 dBFS 1 kHz sine reads −23.0 ±0.5 LUFS (full scale = −3.01)', () => {
    const amp = Math.pow(10, -20 / 20);
    for (const sr of [48000, 44100]) {
      const l = measureLoudness(sine(1000, 10, sr, amp), sr);
      expect(l.integrated).toBeGreaterThan(-23.5);
      expect(l.integrated).toBeLessThan(-22.5);
      expect(l.integrated).toBeCloseTo(-23.01, 1);
      expect(l.momentaryMax).toBeCloseTo(-23.01, 1);
      expect(l.shortTermMax).toBeCloseTo(-23.01, 1);
      expect(l.range).toBeLessThan(0.1);
    }
    expect(integratedLoudness(sine(1000, 5, 48000, 1), 48000)).toBeCloseTo(-3.01, 1);
  });
  it('stereo sums channel power (identical channels = +3 dB)', () => {
    const x = sine(1000, 5, 48000, 0.1);
    expect(integratedLoudness([x, x], 48000)).toBeCloseTo(integratedLoudness(x, 48000) + 3.01, 1);
  });
  it('gates silence and quiet parts (EBU Tech 3341 style: −20 and −40 dB segments)', () => {
    const sr = 48000;
    const loud = sine(1000, 5, sr, Math.pow(10, -20 / 20)), quiet = sine(1000, 5, sr, Math.pow(10, -40 / 20));
    const x = new Float32Array(loud.length * 2 + sr * 5);
    x.set(loud, 0); x.set(quiet, loud.length);
    // −40 dBFS segment falls under the −10 LU relative gate, silence under the absolute gate
    expect(integratedLoudness(x, sr)).toBeCloseTo(-23.0, 0);
  });
  it('true peak finds inter-sample peaks (fs/4 sine at 45° phase)', () => {
    const sr = 48000, n = 4800, x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = Math.sin((Math.PI / 2) * i + Math.PI / 4);
    // sample peak 0.707, true peak 1.0
    expect(20 * Math.log10(truePeak(x))).toBeGreaterThan(-0.6);
    expect(measureLoudness(x, sr).samplePeakDb).toBeCloseTo(-3.01, 1);
  });
});

describe('normalise + limiter', () => {
  it('normalises to −14 LUFS and keeps true peak ≤ −1 dBTP', () => {
    const sr = 48000;
    const x = sine(220, 6, sr, 0.05);
    for (let i = sr; i < sr + 2400; i++) x[i] += 0.5 * Math.sin(i * 0.9); // a transient that must be limited
    const r = normalizeInPlace({ sampleRate: sr, channels: [x] }, { targetLufs: -14 });
    expect(r.afterLufs).toBeGreaterThan(-14.6);
    expect(r.afterLufs).toBeLessThan(-13.6);
    expect(r.limiter!.truePeakDb).toBeLessThanOrEqual(-1 + 0.05);
    expect(r.limiter!.engaged).toBe(true);
  });
  it('limiter leaves quiet audio untouched', () => {
    const x = sine(440, 1, 48000, 0.3), y = x.slice();
    const r = limitInPlace({ sampleRate: 48000, channels: [y] });
    expect(r.engaged).toBe(false);
    expect(y).toEqual(x);
  });
  it('master skips silent mixes', () => {
    const z = new Float32Array(48000);
    const r = masterInPlace({ sampleRate: 48000, channels: [z, z.slice()] }, { targetLufs: -14 });
    expect(r.normalize?.gainDb).toBe(0);
  });
});
