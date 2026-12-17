// Small DSP helpers shared by analysis, loudness, mix and synth.
import type { AudioBufferLike, AudioInput, PcmAudio } from '../types.ts';

export const dbToGain = (db: number): number => Math.pow(10, db / 20);
export const gainToDb = (g: number): number => (g > 0 ? 20 * Math.log10(g) : -Infinity);

function isBufferLike(x: unknown): x is AudioBufferLike {
  return !!x && typeof (x as AudioBufferLike).getChannelData === 'function' && typeof (x as AudioBufferLike).numberOfChannels === 'number';
}

/**
 * Normalise any accepted audio input to planar PCM. `sampleRate` is required for bare
 * Float32Array input and ignored otherwise. Channel arrays are shared, not copied.
 */
export function toPcm(input: AudioInput, sampleRate?: number): PcmAudio {
  if (input instanceof Float32Array) {
    if (!sampleRate) throw new Error('toPcm: sampleRate is required for raw Float32Array input');
    return { sampleRate, channels: [input] };
  }
  if (Array.isArray(input)) {
    if (!sampleRate) throw new Error('toPcm: sampleRate is required for raw channel arrays');
    if (input.length === 0) throw new Error('toPcm: no channels');
    return { sampleRate, channels: input };
  }
  if (isBufferLike(input)) {
    const channels: Float32Array[] = [];
    for (let c = 0; c < input.numberOfChannels; c++) channels.push(input.getChannelData(c));
    return { sampleRate: input.sampleRate, channels };
  }
  const p = input as PcmAudio;
  if (!p.channels?.length || !(p.sampleRate > 0)) throw new Error('toPcm: invalid PcmAudio');
  return p;
}

/** Average all channels into one (returns the channel itself for mono input). */
export function mixdown(pcm: PcmAudio): Float32Array {
  const { channels } = pcm;
  if (channels.length === 1) return channels[0];
  const n = channels[0].length, out = new Float32Array(n), k = 1 / channels.length;
  for (const ch of channels) for (let i = 0; i < n; i++) out[i] += ch[i] * k;
  return out;
}

export function pcmLength(p: PcmAudio): number { return p.channels[0]?.length ?? 0; }
export function pcmDuration(p: PcmAudio): number { return pcmLength(p) / p.sampleRate; }

/** Root mean square of x[from, to). */
export function rms(x: Float32Array, from = 0, to = x.length): number {
  from = Math.max(0, from); to = Math.min(x.length, to);
  if (to <= from) return 0;
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / (to - from));
}

/** Peak absolute sample value. */
export function peakAbs(x: Float32Array): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; }
  return m;
}

/** Median of a numeric array (copy-sorted). */
export function median(values: ArrayLike<number>): number {
  const n = values.length;
  if (!n) return 0;
  const a = Float64Array.from(values as ArrayLike<number>).sort();
  return n % 2 ? a[(n - 1) >> 1] : 0.5 * (a[n / 2 - 1] + a[n / 2]);
}

/** p-th percentile (0..100) with linear interpolation. */
export function percentile(values: ArrayLike<number>, p: number): number {
  const n = values.length;
  if (!n) return 0;
  const a = Float64Array.from(values as ArrayLike<number>).sort();
  const r = (Math.min(100, Math.max(0, p)) / 100) * (n - 1);
  const i = Math.floor(r), f = r - i;
  return i + 1 < n ? a[i] * (1 - f) + a[i + 1] * f : a[i];
}

/**
 * Sliding median over a centred window of `2*half+1` samples (edges use the available part).
 * O(n·w·log w) with a sorted window; fine for analysis-rate envelopes.
 */
export function movingMedian(x: ArrayLike<number>, half: number): Float32Array {
  const n = x.length, out = new Float32Array(n);
  if (!n) return out;
  const win: number[] = [];
  const insert = (v: number) => { let lo = 0, hi = win.length; while (lo < hi) { const m = (lo + hi) >> 1; if (win[m] < v) lo = m + 1; else hi = m; } win.splice(lo, 0, v); };
  const remove = (v: number) => { let lo = 0, hi = win.length; while (lo < hi) { const m = (lo + hi) >> 1; if (win[m] < v) lo = m + 1; else hi = m; } win.splice(lo, 1); };
  let a = 0, b = -1; // current window [a, b]
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - half), hi = Math.min(n - 1, i + half);
    while (b < hi) insert(x[++b]);
    while (a < lo) remove(x[a++]);
    const m = win.length;
    out[i] = m % 2 ? win[(m - 1) >> 1] : 0.5 * (win[m / 2 - 1] + win[m / 2]);
  }
  return out;
}

/** Centred moving average over `2*half+1` samples. */
export function movingAverage(x: ArrayLike<number>, half: number): Float32Array {
  const n = x.length, out = new Float32Array(n);
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + x[i];
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - half), hi = Math.min(n, i + half + 1);
    out[i] = (pre[hi] - pre[lo]) / (hi - lo);
  }
  return out;
}

/** Hann window of length n (periodic, as used for STFT). */
export function hann(n: number, periodic = true): Float32Array {
  const w = new Float32Array(n), d = periodic ? n : n - 1;
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / d);
  return w;
}

/** FNV-1a 32-bit hash of 16-bit-quantised samples: a stable fingerprint for determinism tests. */
export function hashSamples(...arrays: Float32Array[]): string {
  let h = 0x811c9dc5;
  for (const a of arrays) {
    for (let i = 0; i < a.length; i++) {
      const v = Math.max(-32768, Math.min(32767, Math.round(a[i] * 32767))) & 0xffff;
      h ^= v & 0xff; h = Math.imul(h, 0x01000193);
      h ^= v >>> 8; h = Math.imul(h, 0x01000193);
    }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Index of the nearest zero crossing to `i` within ±`radius` samples (i itself if none). */
export function nearestZeroCrossing(x: Float32Array, i: number, radius: number): number {
  i = Math.max(0, Math.min(x.length - 1, Math.round(i)));
  for (let d = 0; d <= radius; d++) {
    for (const j of d === 0 ? [i] : [i - d, i + d]) {
      if (j <= 0 || j >= x.length) continue;
      const a = x[j - 1], b = x[j];
      if (a === 0 || b === 0 || (a < 0) !== (b < 0)) return Math.abs(a) < Math.abs(b) ? j - 1 : j;
    }
  }
  return i;
}
