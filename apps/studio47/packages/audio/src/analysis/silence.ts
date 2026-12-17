// Silence detection (BRIEF §1.7): 20 ms RMS frames (10 ms hop), hysteresis — enter below
// max(−45 dBFS, min(−35, noiseFloor + 6 dB)), leave above −40 dBFS (kept ≥ 5 dB above the entry level) —
// minimum length 350 ms, 80 ms padding kept next to speech, edges snapped to zero crossings.
import type { Sec } from '@s47/core';
import { nearestZeroCrossing, percentile } from '../dsp/util.ts';

export interface SilenceOptions {
  /** RMS window (s). Default 0.02. */
  frame?: Sec;
  /** Hop between RMS frames (s). Default 0.01. */
  hop?: Sec;
  /** Base entry threshold in dBFS. Default −45. */
  enterDb?: number;
  /** Base exit threshold in dBFS. Default −40. */
  exitDb?: number;
  /** Margin above the adaptive noise floor for entering silence (dB). Default 6. */
  floorMarginDb?: number;
  /**
   * Upper bound of the adapted entry threshold (dBFS). Default −35. Audio with no real pauses
   * (continuous music, dense speech) has a "noise floor" that is really programme level; without
   * this cap quiet but audible passages would be cut as silence.
   */
  maxEnterDb?: number;
  /** Minimum silence length (s). Default 0.35. */
  minDuration?: Sec;
  /** Audio kept on each side next to speech (s). Default 0.08. */
  pad?: Sec;
  /** Zero-crossing snap radius (s). Default 0.005. */
  snapRadius?: Sec;
}

export interface SilenceRange {
  /** Raw detected silence (s). */
  start: Sec; end: Sec;
  /** The part to cut: raw range shrunk by `pad` next to speech, snapped to zero crossings. */
  cutStart: Sec; cutEnd: Sec;
  /** Mean level of the range in dBFS (−Infinity for digital silence). */
  levelDb: number;
  /** 'start' / 'end' when the silence touches the file edge (no padding on that side). */
  edge?: 'start' | 'end';
}

export interface SilenceResult {
  silences: SilenceRange[];
  /** Estimated noise floor (dBFS, 10th percentile of frame levels, clamped at −100). */
  noiseFloorDb: number;
  enterDb: number; exitDb: number;
  /** Frame RMS levels in dBFS (one per hop), useful for VAD and UI. */
  levels: Float32Array;
  hop: Sec;
}

const toDb = (r: number) => (r > 0 ? 20 * Math.log10(r) : -120);

/** Frame RMS levels (dBFS) of a mono signal: window `frame`, step `hop` (both in samples). Frame i covers [i·hop, i·hop+frame). */
export function rmsLevels(x: Float32Array, frame: number, hop: number): Float32Array {
  const frames = Math.max(1, Math.ceil(x.length / hop));
  const out = new Float32Array(frames);
  // prefix sums of squares for O(1) windows
  const pre = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) pre[i + 1] = pre[i] + x[i] * x[i];
  for (let f = 0; f < frames; f++) {
    const a = f * hop, b = Math.min(x.length, a + frame);
    out[f] = b > a ? toDb(Math.sqrt((pre[b] - pre[a]) / (b - a))) : -120;
  }
  return out;
}

export function detectSilences(x: Float32Array, sampleRate: number, opts: SilenceOptions = {}): SilenceResult {
  const frame = Math.max(1, Math.round((opts.frame ?? 0.02) * sampleRate));
  const hop = Math.max(1, Math.round((opts.hop ?? 0.01) * sampleRate));
  const levels = rmsLevels(x, frame, hop);
  const noiseFloorDb = Math.max(-100, percentile(levels, 10));
  const baseEnter = opts.enterDb ?? -45;
  const enterDb = Math.max(baseEnter, Math.min(opts.maxEnterDb ?? -35, noiseFloorDb + (opts.floorMarginDb ?? 6)));
  const exitDb = Math.max(opts.exitDb ?? -40, enterDb + 5);
  const minDur = opts.minDuration ?? 0.35, pad = opts.pad ?? 0.08;
  const snap = Math.round((opts.snapRadius ?? 0.005) * sampleRate);
  const dur = x.length / sampleRate;

  // Hysteresis state machine over frames.
  const raw: [number, number][] = []; // frame index ranges [a, b)
  let inSil = false, startF = 0;
  for (let f = 0; f < levels.length; f++) {
    const l = levels[f];
    if (!inSil && l < enterDb) { inSil = true; startF = f; }
    else if (inSil && l > exitDb) { inSil = false; raw.push([startF, f]); }
  }
  if (inSil) raw.push([startF, levels.length]);

  // A frame covers [f·hop, f·hop + frame): the silence starts where the first quiet window
  // begins only if the previous window's loud part ended; refine at sample level using a
  // short 5 ms RMS so boundaries are not quantised to the hop.
  const fine = Math.max(1, Math.round(0.005 * sampleRate));
  const enterAmp = Math.pow(10, enterDb / 20);
  const loudAt = (i: number) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, i - fine); j < Math.min(x.length, i + fine); j++) { s += x[j] * x[j]; n++; }
    return n > 0 && Math.sqrt(s / n) >= enterAmp;
  };
  const silences: SilenceRange[] = [];
  for (const [fa, fb] of raw) {
    let a = fa === 0 ? 0 : fa * hop + (frame >> 1);
    let b = fb >= levels.length ? x.length : fb * hop + (frame >> 1);
    if (fa > 0) { // move start back while the signal is already quiet, forward while still loud
      const lim = Math.max(0, a - frame);
      while (a > lim && !loudAt(a - 1)) a--;
      while (a < b && loudAt(a)) a++;
    }
    if (fb < levels.length) {
      const lim = Math.min(x.length, b + frame);
      while (b < lim && !loudAt(b)) b++;
      while (b > a && loudAt(b - 1)) b--;
    }
    a = Math.max(0, a); b = Math.min(x.length, b);
    if ((b - a) / sampleRate < minDur) continue;
    let s2 = 0;
    for (let i = a; i < b; i++) s2 += x[i] * x[i];
    const levelDb = b > a && s2 > 0 ? 10 * Math.log10(s2 / (b - a)) : -Infinity;
    const edge = a === 0 ? 'start' : b === x.length ? 'end' : undefined;
    let ca = a === 0 ? 0 : a + Math.round(pad * sampleRate);
    let cb = b === x.length ? x.length : b - Math.round(pad * sampleRate);
    if (cb <= ca) continue;
    if (ca > 0) ca = nearestZeroCrossing(x, ca, snap);
    if (cb < x.length) cb = nearestZeroCrossing(x, cb, snap);
    const r: SilenceRange = { start: a / sampleRate, end: Math.min(dur, b / sampleRate), cutStart: ca / sampleRate, cutEnd: Math.min(dur, cb / sampleRate), levelDb };
    if (edge) r.edge = edge;
    silences.push(r);
  }
  return { silences, noiseFloorDb, enterDb, exitDb, levels, hop: hop / sampleRate };
}

/**
 * Voice/sound activity ranges (complement of silence) with a hangover: gaps shorter than
 * `bridge` seconds are merged. Used as the ducking sidechain when no ASR words exist.
 */
export function activityRanges(x: Float32Array, sampleRate: number, opts: SilenceOptions & { bridge?: Sec } = {}): [Sec, Sec][] {
  const res = detectSilences(x, sampleRate, { minDuration: 0.15, pad: 0, ...opts });
  const dur = x.length / sampleRate;
  const out: [Sec, Sec][] = [];
  let t = 0;
  for (const s of res.silences) {
    if (s.start > t + 1e-9) out.push([t, s.start]);
    t = s.end;
  }
  if (dur > t + 1e-9) out.push([t, dur]);
  return mergeClose(out, opts.bridge ?? 0.25);
}

/** Merge ranges separated by less than `gap` seconds. Input need not be sorted. */
export function mergeClose(ranges: [Sec, Sec][], gap: Sec): [Sec, Sec][] {
  const s = ranges.filter(([a, b]) => b > a).map(([a, b]) => [a, b] as [Sec, Sec]).sort((p, q) => p[0] - q[0]);
  const out: [Sec, Sec][] = [];
  for (const r of s) {
    const last = out[out.length - 1];
    if (last && r[0] - last[1] < gap) last[1] = Math.max(last[1], r[1]);
    else out.push(r);
  }
  return out;
}
