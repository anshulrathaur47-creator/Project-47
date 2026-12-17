// Loudness normalisation to a LUFS target followed by the true-peak limiter.
import type { PcmAudio } from '../types.ts';
import { dbToGain } from '../dsp/util.ts';
import { measureLoudness } from './r128.ts';
import { limitInPlace, type LimiterOptions, type LimiterReport } from './limiter.ts';

export interface NormalizeOptions extends LimiterOptions {
  /** Target integrated loudness (LUFS). Default −14 (Reels / YouTube). */
  targetLufs?: number;
  /** Never raise the gain by more than this (dB), to avoid pumping noise up. Default 20. */
  maxGainDb?: number;
  /** Skip the limiter (only apply gain). */
  noLimiter?: boolean;
}

export interface NormalizeReport {
  beforeLufs: number;
  afterLufs: number;
  gainDb: number;
  limiter?: LimiterReport;
}

/**
 * Normalise in place. Silent input is left unchanged. Because the limiter removes energy from
 * loud peaks, the result is re-measured and the gain refined (up to 3 passes, always starting
 * from the original samples) until it lands within 0.2 LU of the target or `maxGainDb` is hit.
 */
export function normalizeInPlace(pcm: PcmAudio, opts: NormalizeOptions = {}): NormalizeReport {
  const target = opts.targetLufs ?? -14;
  const maxGain = opts.maxGainDb ?? 20;
  const before = measureLoudness(pcm, undefined, { skipTruePeak: true }).integrated;
  if (!Number.isFinite(before)) return { beforeLufs: before, afterLufs: before, gainDb: 0 };
  const original = opts.noLimiter ? null : pcm.channels.map((c) => c.slice());
  let gainDb = Math.min(maxGain, target - before);
  let limiter: LimiterReport | undefined;
  let afterLufs = before;
  for (let pass = 0; pass < 3; pass++) {
    const g = dbToGain(gainDb);
    pcm.channels.forEach((ch, c) => { const src = original ? original[c] : ch; for (let i = 0; i < ch.length; i++) ch[i] = src[i] * g; });
    limiter = opts.noLimiter ? undefined : limitInPlace(pcm, opts);
    afterLufs = measureLoudness(pcm, undefined, { skipTruePeak: true }).integrated;
    const short = target - afterLufs;
    if (!limiter?.engaged || Math.abs(short) <= 0.2 || gainDb >= maxGain) break;
    gainDb = Math.min(maxGain, gainDb + short);
  }
  return { beforeLufs: before, afterLufs, gainDb, limiter };
}
