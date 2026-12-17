// Global tempo from the onset envelope: autocorrelation over 60–180 BPM with a log-normal
// tempo prior and harmonic reinforcement, parabolic lag refinement, octave check and confidence.
import { movingAverage } from '../dsp/util.ts';

export interface TempoOptions {
  minBpm?: number;          // default 60
  maxBpm?: number;          // default 180
  /** Centre of the log-normal tempo prior (BPM). Default 120. */
  priorBpm?: number;
  /** Width of the prior in octaves (σ). Default 1. */
  priorOctaves?: number;
  /** User tap-tempo override: skips estimation (confidence 1) but keeps the octave report. */
  tapBpm?: number;
}

export interface TempoResult {
  bpm: number;
  /** Beat period in envelope frames (fractional). */
  periodFrames: number;
  /** 0..1, how clearly the chosen period stands out of the autocorrelation. */
  confidence: number;
  /** True when half or double tempo scores nearly as well (≥ 0.8×): the UI should offer ×2 / ÷2. */
  octaveAmbiguous: boolean;
  /** Half and double tempo alternatives with their relative autocorrelation score (1 = as strong). */
  alternatives: { bpm: number; ratio: number }[];
}

/** Unbiased autocorrelation r[l] = Σ x[i]x[i+l] / (n − l) for l in [0, maxLag]. */
export function autocorrelate(x: Float32Array, maxLag: number): Float64Array {
  const n = x.length, out = new Float64Array(maxLag + 1);
  for (let l = 0; l <= maxLag && l < n; l++) {
    let s = 0;
    for (let i = 0; i + l < n; i++) s += x[i] * x[i + l];
    out[l] = s / (n - l);
  }
  return out;
}

function acAt(ac: Float64Array, lag: number): number {
  const i = Math.floor(lag), f = lag - i;
  if (i < 0 || i + 1 >= ac.length) return 0;
  return ac[i] * (1 - f) + ac[i + 1] * f;
}

/** Remove the slowly varying part of the envelope and half-wave rectify (focus on pulses). */
export function detrendEnvelope(env: Float32Array, frameTime: number): Float32Array {
  const smooth = movingAverage(env, Math.max(1, Math.round(0.5 / frameTime)));
  const out = new Float32Array(env.length);
  for (let i = 0; i < env.length; i++) out[i] = Math.max(0, env[i] - smooth[i]);
  return out;
}

/** Estimate the global tempo of an onset envelope sampled every `frameTime` seconds. */
export function estimateTempo(envelope: Float32Array, frameTime: number, opts: TempoOptions = {}): TempoResult {
  const minBpm = opts.minBpm ?? 60, maxBpm = opts.maxBpm ?? 180;
  const prior = opts.priorBpm ?? 120, sigma = opts.priorOctaves ?? 1;
  const x = detrendEnvelope(envelope, frameTime);
  const bpmToLag = (b: number) => 60 / b / frameTime;
  const maxLag = Math.min(x.length - 1, Math.ceil(bpmToLag(Math.max(1, minBpm / 2)) * 2) + 2);
  const ac = autocorrelate(x, Math.max(2, maxLag));
  const r0 = ac[0] || 1;
  // Harmonic-reinforced score: periodic pulse trains also correlate at 2·lag and 3·lag.
  const harm = (lag: number) => acAt(ac, lag) + 0.5 * acAt(ac, 2 * lag) + 0.33 * acAt(ac, 3 * lag);
  const weight = (bpm: number) => Math.exp(-0.5 * Math.pow(Math.log2(bpm / prior) / sigma, 2));

  const loLag = Math.max(1, Math.floor(bpmToLag(maxBpm))), hiLag = Math.min(ac.length - 1, Math.ceil(bpmToLag(minBpm)));
  let bestLag = -1, bestScore = -Infinity;
  const scores: number[] = [];
  for (let l = loLag; l <= hiLag; l++) {
    const bpm = 60 / (l * frameTime);
    const s = harm(l) * weight(bpm);
    scores.push(s);
    // require a local maximum of the raw autocorrelation so we lock onto a real peak
    const isPeak = ac[l] >= ac[l - 1] && (l + 1 >= ac.length || ac[l] >= ac[l + 1]);
    if (isPeak && s > bestScore) { bestScore = s; bestLag = l; }
  }
  if (bestLag < 0) {
    // no peak (silence / noise): fall back to the prior
    const lag = bpmToLag(prior);
    return { bpm: opts.tapBpm ?? prior, periodFrames: opts.tapBpm ? bpmToLag(opts.tapBpm) : lag, confidence: opts.tapBpm ? 1 : 0, octaveAmbiguous: !opts.tapBpm, alternatives: [] };
  }
  // parabolic refinement on the raw autocorrelation
  let lag = bestLag;
  const a = ac[bestLag - 1], b = ac[bestLag], c = ac[bestLag + 1] ?? b;
  const den = a - 2 * b + c;
  if (den < 0) lag = bestLag + Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den));

  let bpm = 60 / (lag * frameTime);
  let confidence = 0;
  if (scores.length > 2) {
    const sorted = [...scores].sort((p, q) => p - q);
    const med = sorted[sorted.length >> 1];
    confidence = Math.max(0, Math.min(1, (bestScore - med) / (Math.abs(bestScore) + 1e-12)));
    confidence *= Math.min(1, (ac[bestLag] / r0) * 2); // weak periodicity → lower confidence
  }
  if (opts.tapBpm) { bpm = opts.tapBpm; lag = bpmToLag(bpm); confidence = 1; }

  const base = acAt(ac, lag);
  const alternatives: { bpm: number; ratio: number }[] = [];
  for (const k of [0.5, 2]) {
    const altLag = lag / k;
    if (altLag < 1 || altLag + 1 >= ac.length) continue;
    // search the true local peak near the ideal octave lag
    let best = acAt(ac, altLag);
    for (let d = -1; d <= 1; d += 0.5) best = Math.max(best, acAt(ac, altLag + d));
    alternatives.push({ bpm: bpm * k, ratio: base > 0 ? best / base : 0 });
  }
  const octaveAmbiguous = !opts.tapBpm && alternatives.some((al) => al.ratio >= 0.8);
  return { bpm, periodFrames: lag, confidence, octaveAmbiguous, alternatives };
}
