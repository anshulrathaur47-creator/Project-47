// Scene-cut detection by HSV colour histograms (BRIEF §1.8).
//
// - Frames are analysed at ~12 fps on 160x90 thumbnails.
// - Each frame → normalised 16(H) x 4(S) x 4(V) histogram (256 bins).
// - Distance between consecutive samples = chi-square, scaled to [0, 1]:
//     d = ½ Σ (a - b)² / (a + b)
// - A cut fires when d > max(floor 0.35, mean + 3σ of the previous 1 s of non-cut distances) and
//   the previous cut is at least 0.4 s back.
// - Each cut is refined to the exact frame by scanning the native frames between the two samples
//   and taking the largest consecutive distance (so 12 fps analysis still gives ±0 frame accuracy).
import type { Sec } from '@s47/core';
import type { PixelFrame, PixelSampler } from '../frames.ts';
import { lumaStats, type LumaStats } from './fade.ts';

export const H_BINS = 16, S_BINS = 4, V_BINS = 4;
export const HIST_BINS = H_BINS * S_BINS * V_BINS;

/**
 * Normalised HSV histogram (16x4x4) of an RGB/RGBA frame. `step` subsamples pixels (1 = all).
 * Bin index = h·16 + s·4 + v. Hue of grey pixels (s = 0) is 0.
 */
export function hsvHistogram(f: Pick<PixelFrame, 'data' | 'width' | 'height' | 'channels'>, out = new Float32Array(HIST_BINS), step = 1): Float32Array {
  out.fill(0);
  const { data, channels: ch } = f;
  const n = f.width * f.height;
  let count = 0;
  for (let p = 0; p < n; p += step) {
    const i = p * ch;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const d = mx - mn;
    let h = 0;
    if (d > 0) {
      if (mx === r) h = ((g - b) / d + 6) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
    }
    const s = mx === 0 ? 0 : d / mx;
    const v = mx / 255;
    const hb = Math.min(H_BINS - 1, Math.floor((h / 6) * H_BINS));
    const sb = Math.min(S_BINS - 1, Math.floor(s * S_BINS));
    const vb = Math.min(V_BINS - 1, Math.floor(v * V_BINS));
    out[hb * S_BINS * V_BINS + sb * V_BINS + vb]++;
    count++;
  }
  if (count) for (let k = 0; k < HIST_BINS; k++) out[k] /= count;
  return out;
}

/** Chi-square histogram distance scaled to [0, 1] (0 = identical, 1 = disjoint). */
export function chiSquare(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let k = 0; k < a.length; k++) {
    const x = a[k], y = b[k], z = x + y;
    if (z > 0) s += ((x - y) * (x - y)) / z;
  }
  return s / 2;
}

export interface SceneCutOptions {
  /** Analysis rate (default 12 fps). */
  analysisFps?: number;
  /** Absolute minimum distance for a cut (default 0.35). */
  floor?: number;
  /** σ multiplier of the adaptive threshold (default 3). */
  sigmas?: number;
  /** Window of the adaptive statistics in seconds (default 1). */
  window?: Sec;
  /** Minimum shot length in seconds (default 0.4). */
  minShot?: Sec;
  /** Native frame rate of the source, used to refine cut positions (default 30). */
  fps?: number;
  /** Refine each cut to the exact native frame (default true). */
  refine?: boolean;
  /**
   * Do not report histogram cuts next to (near-)black frames (default true): the luma test in
   * fade.ts places those boundaries, and fades from black would otherwise fire on the first tinted frame.
   */
  ignoreDark?: boolean;
  /** Analyse only [from, to). */
  from?: Sec;
  to?: Sec;
}

/** One detected cut: `t` = first frame of the new shot. */
export interface SceneCut { t: Sec; score: number; threshold: number }
/** One analysed sample (useful for debugging/graphs). */
export interface SceneSample { t: Sec; d: number; threshold: number; luma: LumaStats }

/**
 * Streaming detector: push histograms in time order, get cuts back. Pure and synchronous, so the
 * same logic runs on the analysis worker, in node tests and over pre-computed histograms.
 */
export class HistCutDetector {
  readonly floor: number; readonly sigmas: number; readonly window: Sec; readonly minShot: Sec;
  private prev: Float32Array | null = null;
  private prevT = -Infinity;
  private lastCut = -Infinity;
  private hist: { t: Sec; d: number }[] = [];
  constructor(o: SceneCutOptions = {}) {
    this.floor = o.floor ?? 0.35; this.sigmas = o.sigmas ?? 3; this.window = o.window ?? 1; this.minShot = o.minShot ?? 0.4;
  }
  /** Adaptive threshold from the last `window` seconds of non-cut distances. */
  threshold(t: Sec): number {
    while (this.hist.length && this.hist[0].t < t - this.window - 1e-9) this.hist.shift();
    const n = this.hist.length;
    if (n < 3) return this.floor;
    let m = 0; for (const h of this.hist) m += h.d; m /= n;
    let v = 0; for (const h of this.hist) v += (h.d - m) ** 2; v /= n;
    return Math.max(this.floor, m + this.sigmas * Math.sqrt(v));
  }
  /** Feed the histogram of the sample at `t`. Returns a cut (at `t`, the sample after the change) or null. */
  push(t: Sec, h: Float32Array): { cut: SceneCut | null; d: number; threshold: number; prevT: Sec } {
    const prevT = this.prevT;
    if (!this.prev) { this.prev = h.slice(); this.prevT = t; this.lastCut = Math.max(this.lastCut, t); return { cut: null, d: 0, threshold: this.floor, prevT }; }
    const d = chiSquare(this.prev, h);
    const thr = this.threshold(t);
    let cut: SceneCut | null = null;
    if (d > thr && t - this.lastCut >= this.minShot - 1e-9) {
      cut = { t, score: d, threshold: thr };
      this.lastCut = t;
      this.hist = []; // statistics restart in the new shot
    } else {
      this.hist.push({ t, d });
    }
    this.prev.set(h); this.prevT = t;
    return { cut, d, threshold: thr, prevT };
  }
  /** Tell the detector a cut happened at `t` (e.g. found by refinement or fade logic). */
  markCut(t: Sec): void { this.lastCut = t; }
}

/**
 * Find the exact frame of a cut known to lie in (a, b]: scan native frames and return the time of
 * the frame after the largest consecutive histogram distance.
 */
export async function refineCut(sample: PixelSampler, a: Sec, b: Sec, fps: number, ha?: Float32Array, hb?: Float32Array): Promise<{ t: Sec; d: number }> {
  const fa = Math.round(a * fps), fb = Math.round(b * fps);
  if (fb - fa <= 1) return { t: fb / fps, d: ha && hb ? chiSquare(ha, hb) : 0 };
  const hists: Float32Array[] = [];
  for (let f = fa; f <= fb; f++) {
    if (f === fa && ha) { hists.push(ha); continue; }
    if (f === fb && hb) { hists.push(hb); continue; }
    const px = await sample(f / fps);
    hists.push(px ? hsvHistogram(px) : (hists[hists.length - 1] ?? new Float32Array(HIST_BINS)));
  }
  let best = 1, bestD = -1;
  for (let i = 1; i < hists.length; i++) {
    const d = chiSquare(hists[i - 1], hists[i]);
    if (d > bestD) { bestD = d; best = i; }
  }
  return { t: (fa + best) / fps, d: bestD };
}

/** Near-black frame (looser than fade.ts `isBlack`, so fade tails are covered too). */
const isDark = (l: LumaStats) => l.mean < 0.08 && l.darkFrac > 0.9;

export interface SceneScan { cuts: SceneCut[]; samples: SceneSample[]; duration: Sec }

/**
 * Scan a source for hard cuts. Samples at `analysisFps` from `from` to `to` (or until the sampler
 * returns null), runs {@link HistCutDetector} and refines each cut to a native frame.
 */
export async function detectCuts(sample: PixelSampler, duration: Sec, o: SceneCutOptions = {}, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<SceneScan> {
  const afps = o.analysisFps ?? 12, fps = o.fps ?? 30;
  const from = o.from ?? 0, to = Math.min(o.to ?? duration, duration);
  const det = new HistCutDetector(o);
  const cuts: SceneCut[] = [];
  const samples: SceneSample[] = [];
  let prevH: Float32Array | null = null;
  const n = Math.max(1, Math.ceil((to - from) * afps - 1e-9));
  for (let k = 0; k < n; k++) {
    if (signal?.aborted) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }
    // Snap analysis times to native frame starts so refinement brackets are exact.
    const t = Math.floor((from + k / afps) * fps + 1e-6) / fps;
    const px = await sample(t);
    if (!px) break;
    const h = hsvHistogram(px);
    const r = det.push(t, h);
    const luma = lumaStats(px);
    const prevLuma = samples[samples.length - 1]?.luma;
    samples.push({ t, d: r.d, threshold: r.threshold, luma });
    if (r.cut && o.ignoreDark !== false && (isDark(luma) || (prevLuma && isDark(prevLuma)))) r.cut = null;
    if (r.cut) {
      if (o.refine !== false && prevH) {
        const ref = await refineCut(sample, r.prevT, t, fps, prevH, h);
        r.cut.t = Math.round(ref.t * 1e6) / 1e6;
        det.markCut(r.cut.t);
      }
      cuts.push(r.cut);
    }
    prevH = h;
    onProgress?.((k + 1) / n);
  }
  return { cuts, samples, duration: to };
}
