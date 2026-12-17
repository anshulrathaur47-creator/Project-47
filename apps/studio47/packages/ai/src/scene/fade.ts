// Fade-to-black / black-segment detection by a luma test (BRIEF §1.8).
// A frame is black when its mean Rec.601 luma is < 6% and ≥ 98% of pixels are darker than 10%.
// Runs of black samples become segments whose edges are refined to native frames; each edge is
// classified as a hard cut or a fade (luma ramp over the previous/next ~0.5 s).
import type { Sec } from '@s47/core';
import type { PixelFrame, PixelSampler } from '../frames.ts';

export interface LumaStats { mean: number; darkFrac: number }

/** Mean luma (0..1) and fraction of pixels darker than `darkLevel` (default 0.1). */
export function lumaStats(f: Pick<PixelFrame, 'data' | 'width' | 'height' | 'channels'>, darkLevel = 0.1): LumaStats {
  const { data, channels: ch } = f;
  const n = f.width * f.height;
  const dark = darkLevel * 255;
  let sum = 0, nd = 0;
  for (let p = 0; p < n; p++) {
    const i = p * ch;
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += y; if (y < dark) nd++;
  }
  return { mean: n ? sum / n / 255 : 0, darkFrac: n ? nd / n : 1 };
}

export interface BlackOptions { maxMean?: number; minDarkFrac?: number; minDuration?: Sec; fps?: number; refine?: boolean }

/** Is this frame black? */
export function isBlack(s: LumaStats, o: BlackOptions = {}): boolean {
  return s.mean < (o.maxMean ?? 0.06) && s.darkFrac >= (o.minDarkFrac ?? 0.98);
}

/** A black stretch [start, end) with how it was entered and left. */
export interface BlackSegment { start: Sec; end: Sec; enter: 'cut' | 'fade'; exit: 'cut' | 'fade' }

/** Classify a luma ramp: 'fade' when luma changes monotonically by ≥ 2x across ≥ 3 samples (~0.7 s window). */
function rampKind(means: number[]): 'cut' | 'fade' {
  // `means` ordered from far (bright side) to near (the black edge).
  if (means.length < 3) return 'cut';
  let mono = 0;
  for (let i = 1; i < means.length; i++) if (means[i] <= means[i - 1] + 0.01) mono++;
  const far = means[0], near = means[means.length - 1];
  return mono >= means.length - 2 && far > 0.06 && near < far / 2 && near > 0.012 ? 'fade' : 'cut';
}

async function frameIsBlack(sample: PixelSampler, t: Sec, o: BlackOptions): Promise<boolean | null> {
  const px = await sample(t);
  return px ? isBlack(lumaStats(px), o) : null;
}

/**
 * Find black segments from analysed samples ({t, luma} in time order, as produced by
 * `detectCuts`). With a sampler, edges are refined to the first black / first non-black native frame.
 */
export async function detectBlack(samples: readonly { t: Sec; luma: LumaStats }[], sample: PixelSampler | null, o: BlackOptions = {}): Promise<BlackSegment[]> {
  const fps = o.fps ?? 30, minDur = o.minDuration ?? 0.1;
  const out: BlackSegment[] = [];
  let i = 0;
  while (i < samples.length) {
    if (!isBlack(samples[i].luma, o)) { i++; continue; }
    let j = i;
    while (j + 1 < samples.length && isBlack(samples[j + 1].luma, o)) j++;
    let start = samples[i].t;
    let end = j + 1 < samples.length ? samples[j + 1].t : samples[j].t + 1 / fps;
    if (sample && o.refine !== false) {
      // first black frame after the previous non-black sample
      if (i > 0) {
        const f0 = Math.round(samples[i - 1].t * fps) + 1, f1 = Math.round(samples[i].t * fps);
        for (let f = f0; f <= f1; f++) if (await frameIsBlack(sample, f / fps, o)) { start = f / fps; break; }
      }
      // first non-black frame after the last black sample
      if (j + 1 < samples.length) {
        const f0 = Math.round(samples[j].t * fps) + 1, f1 = Math.round(samples[j + 1].t * fps);
        for (let f = f0; f <= f1; f++) { const b = await frameIsBlack(sample, f / fps, o); if (b === false) { end = f / fps; break; } }
      }
    }
    if (end - start >= minDur - 1e-9) {
      const before = samples.slice(Math.max(0, i - 8), i).map((s) => s.luma.mean);
      const after = samples.slice(j + 1, j + 9).map((s) => s.luma.mean).reverse();
      out.push({ start: Math.round(start * 1e6) / 1e6, end: Math.round(end * 1e6) / 1e6, enter: rampKind(before), exit: rampKind(after) });
    }
    i = j + 1;
  }
  return out;
}

/**
 * Scene boundaries implied by black segments that hard cuts did not already catch: a fade edge
 * becomes a cut at the black start (fade-out) / end (fade-in); a fade-out→fade-in pair gives one
 * cut in the middle of the black. `existing` cuts within `tol` are not duplicated.
 */
export function cutsFromBlack(blacks: readonly BlackSegment[], existing: readonly Sec[], tol = 0.05): Sec[] {
  const out: Sec[] = [];
  const has = (t: Sec) => existing.some((c) => Math.abs(c - t) <= tol) || out.some((c) => Math.abs(c - t) <= tol);
  for (const b of blacks) {
    if (b.enter === 'fade' && b.exit === 'fade') { const m = Math.round(((b.start + b.end) / 2) * 1000) / 1000; if (!has(m) && !existing.some((c) => c > b.start - tol && c < b.end + tol)) out.push(m); continue; }
    if (!has(b.start)) out.push(b.start);
    if (!has(b.end)) out.push(b.end);
  }
  return out.sort((a, b) => a - b);
}
