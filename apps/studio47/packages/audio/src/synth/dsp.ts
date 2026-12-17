// Building blocks ported from the user's tools/make_sfx.py (numpy) to plain Float32Array DSP.
// Every generator takes a `Synth` context carrying the sample rate and a seeded PRNG, so the
// output is a pure function of (id, seed, sampleRate): no Math.random, no WebAudio needed.
import { createRandom } from '@s47/core';

export interface Synth {
  sr: number;
  /** Uniform [0, 1). */
  rand(): number;
  /** Standard normal (Box–Muller). */
  gauss(): number;
  /** Uniform in [lo, hi). */
  range(lo: number, hi: number): number;
}

export function createSynth(seed: number | string, sampleRate: number): Synth {
  const r = createRandom(typeof seed === 'number' ? seed : String(seed));
  let spare: number | null = null;
  return {
    sr: sampleRate,
    rand: r,
    gauss() {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u = 0, v = 0, s = 0;
      do { u = r() * 2 - 1; v = r() * 2 - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * m;
      return u * m;
    },
    range(lo, hi) { return lo + (hi - lo) * r(); },
  };
}

export const samples = (s: Synth, dur: number) => Math.max(1, Math.round(s.sr * dur));

/** Time axis in seconds. */
export function tAxis(s: Synth, dur: number): Float32Array {
  const n = samples(s, dur), t = new Float32Array(n);
  for (let i = 0; i < n; i++) t[i] = i / s.sr;
  return t;
}

/** White Gaussian noise. */
export function noise(s: Synth, dur: number): Float32Array {
  const n = samples(s, dur), out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = s.gauss();
  return out;
}

/** Attack/release envelope over n samples; attack/release as fractions of n (make_sfx `env`). */
export function env(n: number, attack: number, release: number, shape = 2): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? i / (n - 1) : 0;
    const a = Math.min(1, Math.max(0, x / Math.max(attack, 1e-4)));
    const r = Math.min(1, Math.max(0, (1 - x) / Math.max(release, 1e-4)));
    out[i] = Math.pow(a * r, shape);
  }
  return out;
}

/** Time-varying two-pole "band-ish" filter whose cutoff sweeps geometrically f0 → f1. */
export function sweepFilter(s: Synth, sig: Float32Array, f0: number, f1: number, q = 0.5): Float32Array {
  const n = sig.length, out = new Float32Array(n);
  let lp = 0, lp2 = 0;
  const ratio = n > 1 ? Math.pow(f1 / f0, 1 / (n - 1)) : 1;
  let cut = f0;
  for (let i = 0; i < n; i++) {
    const alpha = 1 - Math.exp((-2 * Math.PI * Math.min(cut, s.sr * 0.49)) / s.sr);
    lp += alpha * (sig[i] - lp);
    lp2 += alpha * q * (lp - lp2);
    out[i] = lp - lp2 * 0.6;
    cut *= ratio;
  }
  return out;
}

/** One-pole low-pass. */
export function lowpass(s: Synth, sig: Float32Array, cutoff: number): Float32Array {
  const alpha = 1 - Math.exp((-2 * Math.PI * Math.min(cutoff, s.sr * 0.49)) / s.sr);
  const out = new Float32Array(sig.length);
  let y = 0;
  for (let i = 0; i < sig.length; i++) { y += alpha * (sig[i] - y); out[i] = y; }
  return out;
}

/** High-pass as signal minus its one-pole low-pass. */
export function highpass(s: Synth, sig: Float32Array, cutoff: number): Float32Array {
  const lp = lowpass(s, sig, cutoff);
  const out = new Float32Array(sig.length);
  for (let i = 0; i < sig.length; i++) out[i] = sig[i] - lp[i];
  return out;
}

/** Harmonic tone with optional exponential decay (seconds). */
export function tone(s: Synth, freq: number, dur: number, harmonics: number[] = [1], decay?: number, phase = 0): Float32Array {
  const n = samples(s, dur), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / s.sr;
    let v = 0;
    for (let k = 0; k < harmonics.length; k++) {
      const f = freq * (k + 1);
      if (f < s.sr / 2) v += harmonics[k] * Math.sin(2 * Math.PI * f * t + phase);
    }
    out[i] = decay ? v * Math.exp(-t / decay) : v;
  }
  return out;
}

/** Sine chirp whose frequency moves geometrically f0 → f1 over `dur` (phase = cumsum of f). */
export function chirp(s: Synth, f0: number, f1: number, dur: number): Float32Array {
  const n = samples(s, dur), out = new Float32Array(n);
  const ratio = n > 1 ? Math.pow(f1 / f0, 1 / (n - 1)) : 1;
  let f = f0, ph = 0;
  for (let i = 0; i < n; i++) { ph += (2 * Math.PI * f) / s.sr; out[i] = Math.sin(ph); f *= ratio; }
  return out;
}

/** Exponential decay envelope exp(-t / tau) (optionally starting at `delay`). */
export function decayEnv(s: Synth, dur: number, tau: number, delay = 0): Float32Array {
  const n = samples(s, dur), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / s.sr - delay; out[i] = t < 0 ? 0 : Math.exp(-t / tau); }
  return out;
}

export function mul(a: Float32Array, b: Float32Array | number): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] * (typeof b === 'number' ? b : i < b.length ? b[i] : 0);
  return out;
}
export function add(...xs: Float32Array[]): Float32Array {
  const n = Math.max(...xs.map((x) => x.length)), out = new Float32Array(n);
  for (const x of xs) for (let i = 0; i < x.length; i++) out[i] += x[i];
  return out;
}
export function concat(...xs: Float32Array[]): Float32Array {
  const out = new Float32Array(xs.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of xs) { out.set(x, o); o += x.length; }
  return out;
}
export function reverse(x: Float32Array): Float32Array { return x.slice().reverse(); }

/** Add `sig` into `track` at time `at` (seconds). */
export function place(s: Synth, track: Float32Array, sig: Float32Array, at: number, gain = 1): void {
  const i0 = Math.round(s.sr * at);
  for (let k = 0; k < sig.length; k++) { const j = i0 + k; if (j >= 0 && j < track.length) track[j] += sig[k] * gain; }
}

/** Scale to a peak of `peak` (make_sfx `norm`). */
export function norm(sig: Float32Array, peak = 0.9): Float32Array {
  let m = 0;
  for (let i = 0; i < sig.length; i++) m = Math.max(m, Math.abs(sig[i]));
  const g = m > 0 ? peak / m : 0;
  for (let i = 0; i < sig.length; i++) sig[i] *= g;
  return sig;
}

/** Feedback-comb style reverb (make_sfx `reverb`): 4 delay lines × 5 echoes. */
export function reverb(s: Synth, sig: Float32Array, wet = 0.25, delays = [0.029, 0.037, 0.043, 0.051], fb = 0.5): Float32Array {
  const out = sig.slice();
  for (const d of delays) {
    const k = Math.round(s.sr * d);
    for (let e = 1; e <= 5; e++) {
      const g = (wet / delays.length) * Math.pow(fb, e), off = k * e;
      for (let i = off; i < sig.length; i++) out[i] += sig[i - off] * g;
    }
  }
  return out;
}

/** Stereo from mono with a 12 ms Haas offset on the right (make_sfx `write(stereo_width)`). */
export function haasStereo(s: Synth, sig: Float32Array, width: number): [Float32Array, Float32Array] {
  const d = Math.round(s.sr * 0.012);
  const right = new Float32Array(sig.length);
  for (let i = 0; i < sig.length; i++) right[i] = sig[i] * (1 - width) + (i >= d ? sig[i - d] : 0) * width;
  return [sig, right];
}

/** Multiplicative jitter around 1 for seeded variations: seed 0 → exactly 1 (canonical sound). */
export const jitter = (s: Synth, seed: number, amount: number) => (seed === 0 ? 1 : 1 + s.range(-amount, amount));
