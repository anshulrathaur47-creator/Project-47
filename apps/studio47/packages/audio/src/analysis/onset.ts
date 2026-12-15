// Onset detection: log-compressed spectral flux with an adaptive moving-median threshold
// (BRIEF §1.7: STFT 1024/512 Hann, threshold = median(0.1 s) × 1.5 + δ, min gap 70 ms).
import type { Sec } from '@s47/core';
import { movingMedian } from '../dsp/util.ts';
import { frameToTime, type Spectrogram } from './stft.ts';

export interface OnsetOptions {
  /** Log compression γ in log(1 + γ·|X|). Default 100. */
  compression?: number;
  /** Median window length in seconds. Default 0.1. */
  medianWindow?: Sec;
  /** Multiplier on the moving median. Default 1.5. */
  multiplier?: number;
  /** Additive offset δ on the normalised envelope (0..1). Default 0.07. */
  delta?: number;
  /** Minimum time between onsets (s). Default 0.07. */
  minGap?: Sec;
  /** Ignore bins above this frequency (Hz). Default: Nyquist. */
  maxHz?: number;
}

export interface OnsetResult {
  /** Onset times (s). */
  onsets: Sec[];
  /** Onset strength per onset (normalised envelope value). */
  strengths: number[];
  /** Normalised onset detection function (max 1), one value per STFT frame. */
  envelope: Float32Array;
  /** Seconds per envelope frame. */
  frameTime: Sec;
}

/**
 * Spectral-flux onset strength envelope: Σ_k max(0, L[f,k] − L[f−1,k]) with L = log(1 + γ|X|),
 * frame −1 being silence. Normalised to a maximum of 1 (all zeros for silent input).
 */
export function spectralFlux(spec: Spectrogram, compression = 100, maxHz?: number): Float32Array {
  const { frames, bins, data, nFft } = spec;
  const kMax = maxHz ? Math.min(bins, Math.floor((maxHz * nFft) / spec.sampleRate) + 1) : bins;
  const env = new Float32Array(frames);
  const prev = new Float32Array(bins);
  const scale = 2 / nFft; // magnitude of a full-scale sine ≈ 1
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const base = f * bins;
    for (let k = 0; k < kMax; k++) {
      const l = Math.log1p(compression * data[base + k] * scale);
      const d = l - prev[k];
      if (d > 0) s += d;
      prev[k] = l;
    }
    env[f] = s;
  }
  let max = 0;
  for (let i = 0; i < frames; i++) if (env[i] > max) max = env[i];
  if (max > 0) for (let i = 0; i < frames; i++) env[i] /= max;
  return env;
}

/** Peak-pick an onset envelope with the adaptive threshold. */
export function pickOnsets(envelope: Float32Array, frameTime: Sec, opts: OnsetOptions = {}): { onsets: Sec[]; strengths: number[] } {
  const half = Math.max(1, Math.round((opts.medianWindow ?? 0.1) / frameTime / 2));
  const mult = opts.multiplier ?? 1.5, delta = opts.delta ?? 0.07, minGap = opts.minGap ?? 0.07;
  const med = movingMedian(envelope, half);
  const onsets: Sec[] = [], strengths: number[] = [];
  const n = envelope.length;
  for (let i = 0; i < n; i++) {
    const v = envelope[i];
    if (v <= med[i] * mult + delta) continue;
    // local maximum within ±2 frames (plateaus: first frame wins)
    let isMax = true;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      if (j < i ? envelope[j] >= v : envelope[j] > v) { isMax = false; break; }
    }
    if (!isMax) continue;
    const t = i * frameTime;
    const last = onsets.length - 1;
    if (last >= 0 && t - onsets[last] < minGap) {
      if (v > strengths[last]) { onsets[last] = t; strengths[last] = v; }
      continue;
    }
    onsets.push(t); strengths.push(v);
  }
  return { onsets, strengths };
}

/** Full onset detection on a spectrogram. */
export function detectOnsets(spec: Spectrogram, opts: OnsetOptions = {}): OnsetResult {
  const envelope = spectralFlux(spec, opts.compression ?? 100, opts.maxHz);
  const frameTime = frameToTime(spec, 1);
  return { ...pickOnsets(envelope, frameTime, opts), envelope, frameTime };
}
