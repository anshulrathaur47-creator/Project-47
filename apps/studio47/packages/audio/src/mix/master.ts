// Master bus processing for export: loudness normalisation (BS.1770 integrated, gated) to the
// project target, then the look-ahead true-peak limiter at −1 dBTP.
import type { PcmAudio } from '../types.ts';
import { limitInPlace, type LimiterReport } from '../loudness/limiter.ts';
import { normalizeInPlace, type NormalizeReport } from '../loudness/normalize.ts';

export interface MasterOptions {
  /** Target integrated loudness (LUFS), or false to skip normalisation. Default: project target (−14). */
  targetLufs?: number | false;
  /** True-peak limiter. Default true. */
  limiter?: boolean;
  /** Limiter ceiling (dBTP). Default −1. */
  ceilingDb?: number;
  /** Largest normalisation boost (dB). Default 15. */
  maxGainDb?: number;
}

export interface MasterReport {
  normalize?: NormalizeReport;
  limiter?: LimiterReport;
}

/** Process a mix in place. Silent mixes are left untouched. */
export function masterInPlace(pcm: PcmAudio, opts: MasterOptions = {}): MasterReport {
  const limiter = opts.limiter !== false;
  if (opts.targetLufs !== false && opts.targetLufs !== undefined) {
    const normalize = normalizeInPlace(pcm, { targetLufs: opts.targetLufs, maxGainDb: opts.maxGainDb ?? 15, noLimiter: !limiter, ceilingDb: opts.ceilingDb ?? -1 });
    return { normalize, limiter: normalize.limiter };
  }
  return limiter ? { limiter: limitInPlace(pcm, { ceilingDb: opts.ceilingDb ?? -1 }) } : {};
}
