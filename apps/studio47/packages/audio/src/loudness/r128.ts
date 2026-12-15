// ITU-R BS.1770-4 / EBU R128 loudness: K-weighting, momentary (400 ms), short-term (3 s),
// gated integrated loudness, loudness range (EBU Tech 3342) and true peak (4× oversampling).
import type { AudioInput } from '../types.ts';
import { toPcm } from '../dsp/util.ts';
import { truePeak } from './truepeak.ts';

/** Biquad coefficients, a0 normalised to 1. */
export interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

/**
 * The two K-weighting stages for any sample rate (BS.1770 pre-filter + RLB high-pass), derived
 * from the analogue prototypes with the bilinear transform (same derivation as libebur128).
 * At 48 kHz they match the coefficients tabulated in BS.1770-4 to ~1e-8.
 */
export function kWeightingFilters(sampleRate: number): [Biquad, Biquad] {
  // Stage 1: high shelf (+4 dB above ~1.5 kHz, head acoustics)
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sampleRate);
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0,
  };
  // Stage 2: RLB high-pass (~38 Hz)
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sampleRate);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [shelf, hp];
}

/** Run a cascade of biquads (direct form I, double precision) over x. */
export function filterCascade(x: Float32Array, stages: Biquad[]): Float64Array {
  let cur = Float64Array.from(x);
  for (const f of stages) {
    const out = new Float64Array(cur.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < cur.length; i++) {
      const xi = cur[i];
      const y = f.b0 * xi + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = y;
      out[i] = y;
    }
    cur = out;
  }
  return cur;
}

/** Channel weights G_i (BS.1770): 1.0 for L/R/C, 1.41 for surrounds (channels 4, 5 of 5.1), 0 for LFE (3). */
export function channelWeight(index: number, count: number): number {
  if (count === 6) return index === 3 ? 0 : index >= 4 ? 1.41 : 1;
  return 1;
}

const ABS_GATE = -70;
const lufs = (meanSquareSum: number) => (meanSquareSum > 0 ? -0.691 + 10 * Math.log10(meanSquareSum) : -Infinity);

export interface LoudnessResult {
  /** Gated integrated loudness (LUFS). −Infinity for silence. */
  integrated: number;
  /** Momentary loudness (400 ms blocks, 100 ms step), LUFS per block. */
  momentary: Float32Array;
  /** Short-term loudness (3 s windows, 100 ms step), LUFS per window. */
  shortTerm: Float32Array;
  /** Max momentary / short-term loudness. */
  momentaryMax: number; shortTermMax: number;
  /** Loudness range (LU), EBU Tech 3342. */
  range: number;
  /** True peak (dBTP) over all channels, 4× oversampled. */
  truePeakDb: number;
  /** Sample peak (dBFS). */
  samplePeakDb: number;
  /** Seconds per momentary/short-term step (0.1). */
  step: number;
}

export interface LoudnessOptions {
  /** Skip the (slower) true-peak measurement. */
  skipTruePeak?: boolean;
}

/**
 * Measure loudness per BS.1770-4. Mono input is measured as a single channel (so a full-scale
 * 1 kHz sine reads −3.01 LUFS and a −20 dBFS one −23.0 LUFS).
 */
export function measureLoudness(input: AudioInput, sampleRate?: number, opts: LoudnessOptions = {}): LoudnessResult {
  const pcm = toPcm(input, sampleRate);
  const sr = pcm.sampleRate, nch = pcm.channels.length, n = pcm.channels[0].length;
  const stages = kWeightingFilters(sr);
  const step = Math.round(0.1 * sr);
  const steps = Math.floor(n / step);
  // Sum of squares of K-weighted signal per 100 ms sub-block and channel, weighted by G_i.
  const sub = new Float64Array(steps);
  let samplePeak = 0;
  pcm.channels.forEach((ch, c) => {
    const g = channelWeight(c, nch);
    const y = filterCascade(ch, stages);
    for (let s = 0; s < steps; s++) {
      let acc = 0;
      for (let i = s * step, e = i + step; i < e; i++) acc += y[i] * y[i];
      sub[s] += g * acc;
    }
    for (let i = 0; i < n; i++) { const a = Math.abs(ch[i]); if (a > samplePeak) samplePeak = a; }
  });
  const windowLufs = (len: number): Float32Array => {
    const count = Math.max(0, steps - len + 1);
    const out = new Float32Array(count);
    let acc = 0;
    for (let s = 0; s < steps; s++) {
      acc += sub[s];
      if (s >= len) acc -= sub[s - len];
      if (s >= len - 1) out[s - len + 1] = lufs(Math.max(0, acc) / (len * step));
    }
    return out;
  };
  const momentary = windowLufs(4);
  const shortTerm = windowLufs(30);
  // Integrated: gating blocks are the 400 ms momentary blocks (75 % overlap).
  const blockPower = (l: number) => Math.pow(10, (l + 0.691) / 10);
  const gated = (blocks: Float32Array, rel: number): number => {
    let sum = 0, cnt = 0;
    for (const l of blocks) if (l > ABS_GATE) { sum += blockPower(l); cnt++; }
    if (!cnt) return -Infinity;
    const relGate = lufs(sum / cnt) + rel;
    sum = 0; cnt = 0;
    for (const l of blocks) if (l > ABS_GATE && l > relGate) { sum += blockPower(l); cnt++; }
    return cnt ? lufs(sum / cnt) : -Infinity;
  };
  const integrated = gated(momentary, -10);
  // LRA (EBU Tech 3342): short-term values, abs gate −70, relative gate −20 LU, 10th–95th percentile.
  let range = 0;
  {
    const abs = [...shortTerm].filter((l) => l > ABS_GATE);
    if (abs.length) {
      const mean = lufs(abs.reduce((s, l) => s + blockPower(l), 0) / abs.length);
      const rel = abs.filter((l) => l > mean - 20).sort((a, b) => a - b);
      if (rel.length) {
        const pct = (p: number) => rel[Math.min(rel.length - 1, Math.max(0, Math.round((p / 100) * (rel.length - 1))))];
        range = pct(95) - pct(10);
      }
    }
  }
  const max = (a: Float32Array) => a.reduce((m, v) => Math.max(m, v), -Infinity);
  const tp = opts.skipTruePeak ? samplePeak : Math.max(...pcm.channels.map((c) => truePeak(c)));
  return {
    integrated, momentary, shortTerm, momentaryMax: max(momentary), shortTermMax: max(shortTerm), range,
    truePeakDb: tp > 0 ? 20 * Math.log10(tp) : -Infinity, samplePeakDb: samplePeak > 0 ? 20 * Math.log10(samplePeak) : -Infinity, step: 0.1,
  };
}

/** Integrated loudness only (LUFS). */
export function integratedLoudness(input: AudioInput, sampleRate?: number): number {
  return measureLoudness(input, sampleRate, { skipTruePeak: true }).integrated;
}

/** Loudness targets from BRIEF §1.7. */
export const LOUDNESS_TARGETS = { reels: -14, youtube: -14, podcast: -16, asmr: -24 } as const;
