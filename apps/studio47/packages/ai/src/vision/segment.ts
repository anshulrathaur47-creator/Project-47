// Person segmentation (background removal / matte): MediaPipe ImageSegmenter with the selfie
// (portrait) or landscape model → confidence mask → 3 px feather → temporal EMA (α 0.6) → 8-bit
// matte in the MatteCache.
import type { AiCtx, Id, Sec } from '@s47/core';
import type { ImageSegmenterResult } from '@mediapipe/tasks-vision';
import { Downscaler, frameTimes, type FrameSampler } from '../frames.ts';
import { modelRef, type AiModelId } from '../models.ts';
import { createSegmenter, loadFileset, resolveModelUrl, resolveWasmBase, type Delegate } from './mediapipeLoader.ts';
import type { MatteCache, Matte } from './matteCache.ts';

/** A float person-confidence mask (0..1), row-major. */
export interface MaskFrame { width: number; height: number; data: Float32Array }

/** In-place-free separable box blur of radius `r` (pixels), edge-clamped. */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r <= 0) return src.slice();
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / n;
      acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/**
 * Feather a mask edge by `radiusPx` (default 3) measured at the *output* resolution `outWidth`:
 * two box-blur passes of radius ≈ r/2 approximate a Gaussian of σ ≈ r/2.
 */
export function featherMask(m: MaskFrame, radiusPx = 3, outWidth = m.width): MaskFrame {
  const rMask = (radiusPx * m.width) / Math.max(1, outWidth);
  const r = Math.max(0, Math.round(rMask / 2));
  if (r === 0) return { ...m, data: m.data.slice() };
  return { width: m.width, height: m.height, data: boxBlur(boxBlur(m.data, m.width, m.height, r), m.width, m.height, r) };
}

/** Temporal exponential moving average of masks: out = α·new + (1-α)·prev. Resets on size change, cuts or time gaps. */
export class TemporalEma {
  private prev: Float32Array | null = null;
  private w = 0; private h = 0; private t = -Infinity;
  constructor(public alpha = 0.6, public maxGap: Sec = 0.5) {}
  reset(): void { this.prev = null; this.t = -Infinity; }
  apply(t: Sec, m: MaskFrame, cut = false): MaskFrame {
    if (cut || !this.prev || m.width !== this.w || m.height !== this.h || Math.abs(t - this.t) > this.maxGap) {
      this.prev = m.data.slice(); this.w = m.width; this.h = m.height; this.t = t;
      return { ...m, data: this.prev.slice() };
    }
    const a = this.alpha, p = this.prev, d = m.data;
    for (let i = 0; i < d.length; i++) p[i] = a * d[i] + (1 - a) * p[i];
    this.t = t;
    return { width: m.width, height: m.height, data: p.slice() };
  }
}

/** Float mask → 8-bit alpha. */
export function maskToAlpha(m: MaskFrame): Uint8ClampedArray {
  const a = new Uint8ClampedArray(m.data.length);
  for (let i = 0; i < a.length; i++) a[i] = Math.round(m.data[i] * 255);
  return a;
}

/** Fraction of pixels with confidence > 0.5 (how much of the frame is person). */
export function maskCoverage(m: MaskFrame): number {
  let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i] > 0.5) n++;
  return m.data.length ? n / m.data.length : 0;
}

/**
 * Person confidence from a segmenter result. Single-output models (selfie) give the person mask
 * directly; models with a 'background' label (multiclass) give 1 - background. Masks are copied
 * and closed (MediaPipe reuses them on the next call).
 */
export function personMask(result: ImageSegmenterResult, labels: readonly string[] = []): MaskFrame | null {
  const masks = result.confidenceMasks ?? [];
  try {
    if (!masks.length) return null;
    const bg = labels.findIndex((l) => /background/i.test(l));
    if (masks.length > 1 && bg >= 0 && bg < masks.length) {
      const m = masks[bg], f = m.getAsFloat32Array();
      const data = new Float32Array(f.length);
      for (let i = 0; i < f.length; i++) data[i] = 1 - f[i];
      return { width: m.width, height: m.height, data };
    }
    const m = masks[masks.length > 1 ? masks.length - 1 : 0];
    return { width: m.width, height: m.height, data: Float32Array.from(m.getAsFloat32Array()) };
  } finally {
    for (const m of masks) m.close();
    result.close?.();
  }
}

/** Something that segments an image into a person mask (MediaPipe runner, worker client or a stub). */
export interface SegmenterLike {
  segment(image: TexImageSource | OffscreenCanvas | HTMLCanvasElement, tMs: number): MaskFrame | null | Promise<MaskFrame | null>;
  close?(): void;
  delegate?: Delegate;
}

export type SegmenterModel = 'selfie' | 'landscape' | 'multiclass' | 'auto';

/** Pick the model: landscape model for landscape sources (W/H > 1.2), selfie otherwise. */
export function pickSegmenterModel(model: SegmenterModel, srcAspect = 9 / 16): AiModelId {
  if (model === 'multiclass') return 'selfie_multiclass_256x256';
  if (model === 'landscape' || (model === 'auto' && srcAspect > 1.2)) return 'selfie_segmenter_landscape';
  return 'selfie_segmenter';
}

/** Create one MediaPipe segmenter for a catalog model id. */
async function createRunnerFor(ctx: Pick<AiCtx, 'modelUrl'> | undefined, id: AiModelId, options: Record<string, unknown>): Promise<SegmenterLike & { model: AiModelId }> {
  const fileset = await loadFileset(await resolveWasmBase(ctx, options), options.useModule as boolean | undefined);
  const url = await resolveModelUrl(ctx, modelRef(id), options);
  const { task, delegate } = await createSegmenter(fileset, url, { delegate: (options.delegate as Delegate | 'auto' | undefined) ?? 'auto' });
  const labels = task.getLabels();
  return {
    model: id, delegate,
    segment: (image, tMs) => personMask(task.segmentForVideo(image as never, tMs), labels),
    close: () => task.close(),
  };
}

/**
 * Runs two segmenters on the first `probeFrames` frames and keeps the one that finds more person
 * (mean confidence), closing the other. Used by 'auto' on landscape sources: the landscape model
 * is faster and sharper on real people but can miss stylised / 3D characters that the general
 * selfie model still segments.
 */
export function probeSegmenters(primary: SegmenterLike & { model?: AiModelId }, makeSecondary: () => Promise<SegmenterLike & { model?: AiModelId }>, probeFrames = 3): SegmenterLike & { readonly model?: AiModelId; readonly decided: boolean } {
  let secondary: (SegmenterLike & { model?: AiModelId }) | undefined;
  let chosen: (SegmenterLike & { model?: AiModelId }) | undefined;
  let n = 0, sa = 0, sb = 0;
  const mean = (m: MaskFrame | null) => { if (!m) return 0; let s = 0; for (let i = 0; i < m.data.length; i++) s += m.data[i]; return m.data.length ? s / m.data.length : 0; };
  const r = {
    get model() { return (chosen ?? primary).model; },
    get decided() { return !!chosen; },
    delegate: primary.delegate,
    async segment(image: Parameters<SegmenterLike['segment']>[0], tMs: number) {
      if (chosen) return chosen.segment(image, tMs);
      secondary ??= await makeSecondary();
      const a = await primary.segment(image, tMs), b = await secondary.segment(image, tMs);
      sa += mean(a); sb += mean(b);
      if (++n >= probeFrames) {
        chosen = sb > sa * 1.5 + 0.01 ? secondary : primary;
        (chosen === primary ? secondary : primary).close?.();
      }
      return sb > sa * 1.5 + 0.01 ? b : a;
    },
    close() { if (chosen) chosen.close?.(); else { primary.close?.(); secondary?.close?.(); } },
  };
  return r;
}

/**
 * Create a person segmenter from local files (options: wasmBase, modelUrls, delegate). `auto` uses
 * the landscape model for landscape sources with the general selfie model as a probed fallback.
 */
export async function createSegmenterRunner(ctx: Pick<AiCtx, 'modelUrl'> | undefined, model: SegmenterModel = 'auto', srcAspect = 9 / 16, options: Record<string, unknown> = {}): Promise<SegmenterLike & { model?: AiModelId }> {
  const id = pickSegmenterModel(model, srcAspect);
  const primary = await createRunnerFor(ctx, id, options);
  if (model !== 'auto' || id !== 'selfie_segmenter_landscape') return primary;
  return probeSegmenters(primary, () => createRunnerFor(ctx, 'selfie_segmenter', options));
}

export interface SegmentRangeOptions {
  assetId: Id; from: Sec; to: Sec; fps: number;
  /** Every n-th frame (default 1: every frame, mattes must not lag). */
  stride?: number;
  /** Segmenter input width (default 256; the model input is 256x256 / 144x256 anyway). */
  width?: number;
  /** Final output width the feather radius refers to (default 1080). */
  outWidth?: number;
  featherPx?: number;
  emaAlpha?: number;
  cuts?: readonly Sec[];
  cache?: MatteCache;
  signal?: AbortSignal;
  onProgress?: (p: number) => void;
}

/** Segment a range into mattes (feathered + EMA-smoothed), storing them in `cache` when given. */
export async function segmentRange(sample: FrameSampler, seg: SegmenterLike, o: SegmentRangeOptions): Promise<{ mattes: Matte[]; coverage: number }> {
  const ds = new Downscaler(o.width ?? 256);
  const ema = new TemporalEma(o.emaAlpha ?? 0.6, Math.max(0.5, ((o.stride ?? 1) * 2) / o.fps));
  const times = frameTimes(o.from, o.to, o.fps, o.stride ?? 1);
  const cuts = [...(o.cuts ?? [])].sort((a, b) => a - b);
  const mattes: Matte[] = [];
  let cov = 0, lastMs = -1, prevT = -Infinity, ci = 0;
  for (let i = 0; i < times.length; i++) {
    if (o.signal?.aborted) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }
    const t = times[i];
    const f = await sample(t);
    if (!f) break;
    let cut = false;
    while (ci < cuts.length && cuts[ci] <= t + 1e-6) { if (cuts[ci] > prevT + 1e-6) cut = true; ci++; }
    prevT = t;
    const ms = Math.max(lastMs + 1, Math.round(t * 1000)); lastMs = ms;
    const raw = await seg.segment(ds.draw(f), ms);
    if (!raw) continue;
    const m = ema.apply(t, featherMask(raw, o.featherPx ?? 3, o.outWidth ?? 1080), cut);
    cov += maskCoverage(m);
    const matte = { assetId: o.assetId, t, width: m.width, height: m.height, alpha: maskToAlpha(m) };
    mattes.push(o.cache ? o.cache.set(matte) : { ...matte, frame: Math.floor(t * o.fps + 1e-6) });
    o.onProgress?.((i + 1) / times.length);
  }
  return { mattes, coverage: mattes.length ? cov / mattes.length : 0 };
}
