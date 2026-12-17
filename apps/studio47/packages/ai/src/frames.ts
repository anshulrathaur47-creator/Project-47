// Frame sampling used by every vision/scene tool. A sampler is just `(t) => Promise<FrameSource>`
// so the same analysis runs on a core FrameProvider (@s47/media), an <video> element, a list of
// ImageBitmaps in a worker, or raw RGB frames decoded by ffmpeg in node tests.
import type { FrameProvider, FrameSource, Id, Sec } from '@s47/core';

/** Returns the frame shown at source time `t` (seconds), or null past the end. */
export type FrameSampler = (t: Sec) => Promise<FrameSource | null>;

/** Raw pixels of one frame (RGB or RGBA, row-major, no padding). */
export interface PixelFrame { t: Sec; width: number; height: number; channels: 3 | 4; data: Uint8Array | Uint8ClampedArray }
/** Returns raw pixels at `t` (downscaled for analysis), or null past the end. */
export type PixelSampler = (t: Sec) => Promise<PixelFrame | null>;

/** Description of the media a sampler reads. */
export interface VideoInfo { duration: Sec; fps: number; width: number; height: number }

/** Intrinsic size of any FrameSource. */
export function sourceSize(src: FrameSource): { width: number; height: number } {
  const s = src as unknown as Record<string, number>;
  if (typeof VideoFrame !== 'undefined' && src instanceof VideoFrame) return { width: src.displayWidth, height: src.displayHeight };
  if (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement) return { width: src.videoWidth, height: src.videoHeight };
  if (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) return { width: src.naturalWidth, height: src.naturalHeight };
  return { width: s.width ?? 0, height: s.height ?? 0 };
}

type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Create a 2D canvas (OffscreenCanvas when available, so it works inside workers). */
export function createCanvas(w: number, h: number): { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: Canvas2D } {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | null;
    if (!ctx) throw new Error('2D canvas unavailable');
    return { canvas, ctx };
  }
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas unavailable');
    return { canvas, ctx };
  }
  throw new Error('No canvas implementation in this environment (use a PixelSampler)');
}

/**
 * Downscaler: draws FrameSources into a reusable canvas of `width` px (height keeps the aspect
 * unless given) and hands back the canvas (for MediaPipe) or its pixels (for histograms).
 */
export class Downscaler {
  private c: { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: Canvas2D } | null = null;
  constructor(readonly width: number, readonly height?: number) {}
  /** Draw `src` scaled; returns the canvas (valid until the next call). */
  draw(src: FrameSource): OffscreenCanvas | HTMLCanvasElement {
    const { width: sw, height: sh } = sourceSize(src);
    const w = Math.max(2, Math.round(this.width));
    const h = Math.max(2, Math.round(this.height ?? (sw && sh ? (w * sh) / sw : (w * 9) / 16)));
    if (!this.c || this.c.canvas.width !== w || this.c.canvas.height !== h) this.c = createCanvas(w, h);
    this.c.ctx.drawImage(src as CanvasImageSource, 0, 0, w, h);
    return this.c.canvas;
  }
  /** Draw and read back RGBA pixels. */
  pixels(src: FrameSource, t: Sec): PixelFrame {
    const canvas = this.draw(src);
    const img = this.c!.ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { t, width: img.width, height: img.height, channels: 4, data: img.data };
  }
}

/** Turn a FrameSampler into a PixelSampler at `width`x`height` (default 160x90, BRIEF §1.8). */
export function pixelSampler(sample: FrameSampler, width = 160, height = 90): PixelSampler {
  const ds = new Downscaler(width, height);
  return async (t) => {
    const f = await sample(t);
    return f ? ds.pixels(f, t) : null;
  };
}

/** Sampler over a core FrameProvider (export mode = exact frames). */
export function frameProviderSampler(fp: FrameProvider, assetId: Id, mode: 'preview' | 'export' = 'export'): FrameSampler {
  return (t) => fp.getFrame(assetId, t, mode);
}

/**
 * Sampler that seeks an HTMLVideoElement (main thread only). Seeks to the middle of the frame
 * slot so rounding never lands on the previous frame. Resolves after `seeked` (+ one video frame
 * callback when supported so the decoded image is current).
 */
export function videoElementSampler(video: HTMLVideoElement, fps = 30): FrameSampler {
  return (t) => new Promise((resolve, reject) => {
    const dur = Number.isFinite(video.duration) ? video.duration : Infinity;
    if (t >= dur) { resolve(null); return; }
    const target = Math.min(dur - 1e-3, (Math.floor(t * fps + 1e-6) + 0.5) / fps);
    if (Math.abs(video.currentTime - target) < 1e-4 && video.readyState >= 2) { resolve(video); return; }
    const done = () => {
      video.removeEventListener('seeked', done); video.removeEventListener('error', fail);
      const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
      if (typeof v.requestVideoFrameCallback === 'function' && !video.paused) v.requestVideoFrameCallback(() => resolve(video));
      else resolve(video);
    };
    const fail = () => { video.removeEventListener('seeked', done); video.removeEventListener('error', fail); reject(new Error('video seek failed')); };
    video.addEventListener('seeked', done); video.addEventListener('error', fail);
    video.currentTime = target;
  });
}

/** Sampler over pre-decoded frames (e.g. ImageBitmaps sent to a worker), nearest earlier frame. */
export function arraySampler<T extends FrameSource>(frames: readonly T[], fps: number): FrameSampler {
  return async (t) => {
    const i = Math.floor(t * fps + 1e-6);
    return i >= 0 && i < frames.length ? frames[i] : null;
  };
}

/** Times of every `stride`-th frame in [from, to). */
export function frameTimes(from: Sec, to: Sec, fps: number, stride = 1): Sec[] {
  const out: Sec[] = [];
  const f0 = Math.ceil(from * fps - 1e-6), f1 = Math.ceil(to * fps - 1e-6);
  for (let f = f0; f < f1; f += stride) out.push(f / fps);
  return out;
}
