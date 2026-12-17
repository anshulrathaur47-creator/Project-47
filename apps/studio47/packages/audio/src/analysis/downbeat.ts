// Downbeats: the beat phase (mod `beatsPerBar`) with the most low-band (< 150 Hz) energy.
import type { Sec } from '@s47/core';
import { bandEnergy, type Spectrogram } from './stft.ts';

export interface DownbeatResult {
  downbeats: Sec[];
  /** Index (0..beatsPerBar-1) of the first downbeat within `beats`. */
  phase: number;
  /** 0..1: how much the winning phase beats the runner-up. */
  confidence: number;
}

export function detectDownbeats(spec: Spectrogram, beats: Sec[], opts: { beatsPerBar?: number; maxHz?: number } = {}): DownbeatResult {
  const per = opts.beatsPerBar ?? 4;
  if (beats.length === 0) return { downbeats: [], phase: 0, confidence: 0 };
  const low = bandEnergy(spec, 20, opts.maxHz ?? 150);
  const ft = spec.hop / spec.sampleRate;
  const win = Math.max(1, Math.round(0.05 / ft));
  const energy = beats.map((t) => {
    const f = Math.round(t / ft);
    let m = 0;
    for (let j = Math.max(0, f - win); j <= Math.min(low.length - 1, f + win); j++) m = Math.max(m, low[j]);
    return Math.sqrt(m);
  });
  const sums = new Array(per).fill(0), counts = new Array(per).fill(0);
  energy.forEach((e, i) => { sums[i % per] += e; counts[i % per]++; });
  const means = sums.map((s, k) => (counts[k] ? s / counts[k] : 0));
  let phase = 0;
  for (let k = 1; k < per; k++) if (means[k] > means[phase]) phase = k;
  const sorted = [...means].sort((a, b) => b - a);
  const confidence = sorted[0] > 0 ? Math.max(0, Math.min(1, (sorted[0] - (sorted[1] ?? 0)) / sorted[0])) : 0;
  const downbeats = beats.filter((_, i) => i % per === phase);
  return { downbeats, phase, confidence };
}

/** Positive flux of log-compressed low-band (< maxHz) energy: a kick / bass onset envelope. */
export function lowBandFlux(spec: Spectrogram, maxHz = 150): Float32Array {
  const low = bandEnergy(spec, 20, maxHz);
  const out = new Float32Array(low.length);
  let ref = 0;
  for (let i = 0; i < low.length; i++) ref = Math.max(ref, low[i]);
  if (ref <= 0) return out;
  let prev = 0;
  for (let i = 0; i < low.length; i++) {
    const l = Math.log1p((1000 * low[i]) / ref);
    out[i] = Math.max(0, l - prev);
    prev = l;
  }
  return out;
}

export interface PhaseCorrection {
  beats: Sec[];
  /** True when the grid was moved by half a beat. */
  shifted: boolean;
  /** Low-band onset strength on the grid vs. half a beat later. */
  onBeat: number; offBeat: number;
}

/**
 * Fix the classic off-beat lock: a spectral-flux tracker can follow bright hi-hats on the "and"
 * instead of the kick. Kick drums / bass notes sit on the beat, so when the low-band onset
 * strength half a beat away is clearly higher (> `ratio`×), the grid is shifted by half a period
 * and each beat is re-snapped to the strongest full-band onset within ±2 frames.
 */
export function correctBeatPhase(spec: Spectrogram, beats: Sec[], envelope: Float32Array, opts: { ratio?: number; maxHz?: number } = {}): PhaseCorrection {
  if (beats.length < 4) return { beats, shifted: false, onBeat: 0, offBeat: 0 };
  const ft = spec.hop / spec.sampleRate;
  const flux = lowBandFlux(spec, opts.maxHz ?? 150);
  const at = (t: Sec) => {
    const f = Math.round(t / ft);
    let m = 0;
    for (let j = Math.max(0, f - 2); j <= Math.min(flux.length - 1, f + 2); j++) m = Math.max(m, flux[j]);
    return m;
  };
  const iv = beats.slice(1).map((t, i) => t - beats[i]).sort((a, b) => a - b);
  const half = iv[iv.length >> 1] / 2;
  let on = 0, off = 0;
  for (const b of beats) { on += at(b); off += at(b + half); }
  on /= beats.length; off /= beats.length;
  if (!(off > (opts.ratio ?? 1.5) * on && off > 1e-3)) return { beats, shifted: false, onBeat: on, offBeat: off };
  const n = envelope.length, dur = (n - 1) * ft;
  const shifted: Sec[] = [];
  // include the half-beat before the first beat when it is inside the signal
  const cands = [beats[0] - half, ...beats.map((b) => b + half)].filter((t) => t >= -1e-9 && t <= dur + 1e-9);
  for (const t of cands) {
    let f = Math.round(t / ft), best = f;
    for (let j = Math.max(0, f - 2); j <= Math.min(n - 1, f + 2); j++) if (envelope[j] > envelope[best]) best = j;
    f = best;
    const s = Math.max(0, f * ft);
    if (!shifted.length || s > shifted[shifted.length - 1] + 1e-9) shifted.push(s);
  }
  // drop a leading candidate with no onset at all (silence before the music)
  while (shifted.length && at(shifted[0]) < 0.1 * off && envelope[Math.round(shifted[0] / ft)] < 0.05) shifted.shift();
  return { beats: shifted, shifted: true, onBeat: on, offBeat: off };
}
