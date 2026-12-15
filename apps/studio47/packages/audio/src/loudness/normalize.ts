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

/** Normalise in place. Silent input is left unchanged. */
export function normalizeInPlace(pcm: PcmAudio, opts: NormalizeOptions = {}): NormalizeReport {
  const target = opts.targetLufs ?? -14;
  const before = measureLoudness(pcm, undefined, { skipTruePeak: true }).integrated;
  if (!Number.isFinite(before)) return { beforeLufs: before, afterLufs: before, gainDb: 0 };
  const gainDb = Math.min(opts.maxGainDb ?? 20, target - before);
  const g = dbToGain(gainDb);
  for (const ch of pcm.channels) for (let i = 0; i < ch.length; i++) ch[i] *= g;
  const limiter = opts.noLimiter ? undefined : limitInPlace(pcm, opts);
  const afterLufs = measureLoudness(pcm, undefined, { skipTruePeak: true }).integrated;
  return { beforeLufs: before, afterLufs, gainDb, limiter };
}
