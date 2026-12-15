// Offline look-ahead brick-wall limiter with a true-peak ceiling (default −1 dBTP).
// Gain computer: required gain from the 4×-oversampled peak envelope (linked across channels)
// → forward minimum over the look-ahead → exponential release → backward moving average over
// the look-ahead (smooth attack that still reaches the required gain at every peak).
import type { PcmAudio } from '../types.ts';
import { truePeakEnvelope, truePeak } from './truepeak.ts';
import { dbToGain, gainToDb } from '../dsp/util.ts';

export interface LimiterOptions {
  /** Ceiling in dBTP. Default −1. */
  ceilingDb?: number;
  /** Look-ahead / attack time (s). Default 0.005. */
  lookahead?: number;
  /** Release time constant (s). Default 0.08. */
  release?: number;
}

export interface LimiterReport {
  /** Largest gain reduction applied (dB, ≤ 0). */
  maxReductionDb: number;
  /** True peak after limiting (dBTP). */
  truePeakDb: number;
  /** Whether any gain reduction happened. */
  engaged: boolean;
}

/** Limit `pcm` in place. Channels are linked (same gain) so the stereo image is kept. */
export function limitInPlace(pcm: PcmAudio, opts: LimiterOptions = {}): LimiterReport {
  const sr = pcm.sampleRate, n = pcm.channels[0]?.length ?? 0;
  let ceiling = dbToGain(opts.ceilingDb ?? -1);
  const L = Math.max(1, Math.round((opts.lookahead ?? 0.005) * sr));
  const relCoef = 1 - Math.exp(-1 / Math.max(1, (opts.release ?? 0.08) * sr));
  let maxRed = 1, engaged = false;
  for (let pass = 0; pass < 3; pass++) {
    // linked peak envelope
    const peak = new Float32Array(n);
    for (const ch of pcm.channels) {
      const e = truePeakEnvelope(ch);
      for (let i = 0; i < n; i++) if (e[i] > peak[i]) peak[i] = e[i];
    }
    // peaks in [i, i+1) need the gain at both i and i+1
    const req = new Float32Array(n);
    let any = false;
    for (let i = 0; i < n; i++) {
      const p = Math.max(peak[i], i > 0 ? peak[i - 1] : 0);
      req[i] = p > ceiling ? ceiling / p : 1;
      if (req[i] < 1) any = true;
    }
    if (!any) break;
    engaged = true;
    // forward-looking minimum over [i, i+L] (monotonic deque)
    const fmin = new Float32Array(n);
    const dq = new Int32Array(n + L + 1);
    let h = 0, t = 0, j = 0;
    for (let i = 0; i < n; i++) {
      while (j < n && j <= i + L) { while (t > h && req[dq[t - 1]] >= req[j]) t--; dq[t++] = j; j++; }
      while (dq[h] < i) h++;
      fmin[i] = req[dq[h]];
    }
    // release smoothing (instant attack because fmin already looks ahead)
    const rel = new Float32Array(n);
    let g = 1;
    for (let i = 0; i < n; i++) { g = fmin[i] < g ? fmin[i] : g + (1 - g) * relCoef; if (g > fmin[i]) g = fmin[i]; rel[i] = g; }
    // backward moving average over L+1 samples → smooth ramp. rel[k] ≤ req[p] for every
    // k in [p−L, p], so the average at a peak p never exceeds the gain the peak requires.
    let acc = 0;
    const win = L + 1;
    for (let i = 0; i < n; i++) {
      acc += rel[i];
      if (i >= win) acc -= rel[i - win];
      const cnt = Math.min(i + 1, win);
      const gi = (acc + (win - cnt) * rel[0]) / win; // pad before the start with rel[0]
      if (gi < maxRed) maxRed = gi;
      for (const ch of pcm.channels) ch[i] *= gi;
    }
    // inter-sample overshoot after gain changes is tiny; loop again with the measured residue
    const tp = Math.max(...pcm.channels.map((c) => truePeak(c)));
    if (tp <= ceiling * 1.0005) break;
    ceiling *= ceiling / tp;
  }
  const tp = Math.max(0, ...pcm.channels.map((c) => truePeak(c)));
  return { maxReductionDb: gainToDb(maxRed), truePeakDb: gainToDb(tp), engaged };
}
