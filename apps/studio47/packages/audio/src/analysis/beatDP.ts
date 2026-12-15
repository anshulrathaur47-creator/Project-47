// Dynamic-programming beat tracker (D. P. W. Ellis, "Beat Tracking by Dynamic Programming",
// JNMR 2007): maximise Σ onset(beat) − α Σ log²(interval / period).
import type { Sec } from '@s47/core';
import { median } from '../dsp/util.ts';

export interface BeatTrackOptions {
  /** Tightness α of the tempo transition cost. Default 100 (Ellis / librosa). */
  tightness?: number;
  /** Drop weak leading/trailing beats whose envelope is below this fraction of the median beat strength. Default 0.1. */
  trim?: number;
}

/**
 * Track beats on a normalised onset envelope given the beat period (in envelope frames).
 * Returns beat times (s), monotonic. Snaps each beat to the strongest envelope frame within ±1.
 */
export function trackBeats(envelope: Float32Array, frameTime: Sec, periodFrames: number, opts: BeatTrackOptions = {}): Sec[] {
  const n = envelope.length;
  if (n === 0 || !(periodFrames > 1)) return [];
  const alpha = opts.tightness ?? 100;
  // Normalise the envelope by its standard deviation (as in Ellis) so α is scale-free.
  let mean = 0;
  for (let i = 0; i < n; i++) mean += envelope[i];
  mean /= n;
  let sd = 0;
  for (let i = 0; i < n; i++) sd += (envelope[i] - mean) ** 2;
  sd = Math.sqrt(sd / n) || 1;
  // Local score: envelope smoothed with a Gaussian of width period/32 (Ellis).
  const g = Math.max(1, Math.round(periodFrames / 32));
  const local = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let k = -2 * g; k <= 2 * g; k++) {
      const j = i + k;
      if (j < 0 || j >= n) continue;
      const kw = Math.exp(-0.5 * (k / g) ** 2);
      s += kw * envelope[j]; w += kw;
    }
    local[i] = s / w / sd;
  }
  const cum = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  const lo = Math.round(periodFrames / 2), hi = Math.round(periodFrames * 2);
  for (let i = 0; i < n; i++) {
    let best = -Infinity, arg = -1;
    for (let tau = i - hi; tau <= i - lo; tau++) {
      if (tau < 0) continue;
      const pen = Math.log((i - tau) / periodFrames);
      const s = cum[tau] - alpha * pen * pen;
      if (s > best) { best = s; arg = tau; }
    }
    // starting a new chain is allowed (no predecessor) when it scores better
    if (arg >= 0 && best > 0) { cum[i] = local[i] + best; back[i] = arg; }
    else cum[i] = local[i];
  }
  // Last beat: the last local maximum of the cumulative score above half the median of maxima.
  const maxima: number[] = [];
  for (let i = 1; i < n - 1; i++) if (cum[i] > cum[i - 1] && cum[i] >= cum[i + 1]) maxima.push(i);
  if (cum[n - 1] > cum[n - 2]) maxima.push(n - 1);
  if (!maxima.length) return [];
  const medMax = median(maxima.map((i) => cum[i]));
  let last = maxima[maxima.length - 1];
  for (let k = maxima.length - 1; k >= 0; k--) if (cum[maxima[k]] >= 0.5 * medMax) { last = maxima[k]; break; }
  const frames: number[] = [];
  for (let i = last; i >= 0; i = back[i]) frames.push(i);
  frames.reverse();
  // Trim weak beats at the edges (silence before/after the music).
  const strengths = frames.map((f) => local[f]);
  const medStrength = median(strengths);
  const thr = (opts.trim ?? 0.1) * medStrength;
  let a = 0, b = frames.length - 1;
  while (a <= b && strengths[a] < thr) a++;
  while (b >= a && strengths[b] < thr) b--;
  const out: Sec[] = [];
  for (let k = a; k <= b; k++) {
    let f = frames[k];
    if (f > 0 && envelope[f - 1] > envelope[f] && (f + 1 >= n || envelope[f - 1] >= envelope[f + 1])) f -= 1;
    else if (f + 1 < n && envelope[f + 1] > envelope[f]) f += 1;
    const t = f * frameTime;
    if (!out.length || t > out[out.length - 1]) out.push(t);
  }
  return out;
}

/** Tempo (BPM) from beat times by least-squares fit of time vs beat index (robust to drift-free jitter). */
export function bpmFromBeats(beats: Sec[]): number | undefined {
  const n = beats.length;
  if (n < 3) return undefined;
  // reject outlier intervals (missed/extra beats) by using the median interval as a unit
  const iv = beats.slice(1).map((t, i) => t - beats[i]);
  const unit = median(iv);
  if (!(unit > 0)) return undefined;
  const idx: number[] = [0];
  for (let i = 1; i < n; i++) idx.push(idx[i - 1] + Math.max(1, Math.round((beats[i] - beats[i - 1]) / unit)));
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += idx[i]; my += beats[i]; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (idx[i] - mx) * (beats[i] - my); sxx += (idx[i] - mx) ** 2; }
  const slope = sxy / sxx;
  return slope > 0 ? 60 / slope : undefined;
}
