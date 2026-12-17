/**
 * Filmstrip thumbnails: N frames evenly spread over a video (bucket centres), decoded at a fixed
 * height with mediabunny `CanvasSink.canvasesAtTimestamps` (each packet decoded at most once).
 * Runs in window or worker scope; results are transferable ImageBitmaps.
 */
import { ALL_FORMATS, CanvasSink, Input } from 'mediabunny';
import type { Sec } from '@s47/core';
import { toSource, type MediaInput } from './source.ts';
import { decodeImage } from './probe.ts';

export interface ThumbFrame { /** Source time the frame was taken at. */ t: Sec; bitmap: ImageBitmap }
export interface ThumbStrip {
  frames: ThumbFrame[];
  /** Size of each thumbnail. */
  width: number; height: number;
  /** Duration of the media (0 for stills). */
  duration: Sec;
  /** True for a still image (a single frame is returned). */
  still: boolean;
}
export interface ThumbOptions {
  /** Number of frames (default 10). */
  count?: number;
  /** Thumbnail height in px (default 480; width follows the display aspect). */
  height?: number;
  /** Source range to cover (default the whole file). */
  start?: Sec; end?: Sec;
  signal?: AbortSignal;
  /** Treat the input as a still image. */
  image?: boolean;
}

/** Times (bucket centres) for `count` thumbnails over [start, end). */
export function thumbTimes(start: Sec, end: Sec, count: number): Sec[] {
  const n = Math.max(1, Math.floor(count));
  const span = Math.max(0, end - start);
  return Array.from({ length: n }, (_, i) => start + ((i + 0.5) * span) / n);
}

async function toBitmap(c: HTMLCanvasElement | OffscreenCanvas): Promise<ImageBitmap> {
  if (typeof OffscreenCanvas !== 'undefined' && c instanceof OffscreenCanvas) return c.transferToImageBitmap();
  return createImageBitmap(c);
}

/** Generate a filmstrip for a video (or a single scaled frame for a still image). */
export async function generateThumbs(src: MediaInput, opts: ThumbOptions = {}): Promise<ThumbStrip> {
  const height = Math.max(8, Math.round(opts.height ?? 480));
  const count = Math.max(1, Math.floor(opts.count ?? 10));
  const isImageBlob = typeof Blob !== 'undefined' && src instanceof Blob && src.type.startsWith('image/');
  if (opts.image || isImageBlob) return stillStrip(src, height);
  const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) return stillStrip(src, height);
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('No video track');
    const first = await track.getFirstTimestamp();
    const duration = await track.computeDuration();
    const start = Math.max(first, opts.start ?? first);
    const end = Math.min(duration, opts.end ?? duration);
    const sink = new CanvasSink(track, { height, poolSize: 0 });
    const frames: ThumbFrame[] = [];
    let w = 0, h = 0;
    const times = thumbTimes(start, end, count);
    let i = 0;
    for await (const wc of sink.canvasesAtTimestamps(times)) {
      if (opts.signal?.aborted) throw opts.signal.reason ?? new DOMException('Aborted', 'AbortError');
      const t = times[i++];
      if (!wc) continue; // before the first frame / unreadable packet
      w = wc.canvas.width; h = wc.canvas.height;
      frames.push({ t, bitmap: await toBitmap(wc.canvas) });
    }
    return { frames, width: w, height: h, duration, still: false };
  } finally {
    input.dispose();
  }
}

async function stillStrip(src: MediaInput, height: number): Promise<ThumbStrip> {
  const full = await decodeImage(src);
  const width = Math.max(1, Math.round((full.width / full.height) * height));
  const bmp = await createImageBitmap(full, { resizeWidth: width, resizeHeight: height, resizeQuality: 'medium' });
  full.close();
  return { frames: [{ t: 0, bitmap: bmp }], width, height, duration: 0, still: true };
}

/**
 * Stitch a strip into one horizontal sprite sheet (for the persistent thumbnail cache).
 * Returns an encoded Blob (JPEG by default).
 */
export async function stripToSprite(strip: ThumbStrip, type = 'image/jpeg', quality = 0.8): Promise<Blob> {
  const c = new OffscreenCanvas(Math.max(1, strip.width * strip.frames.length), Math.max(1, strip.height));
  const ctx = c.getContext('2d')!;
  strip.frames.forEach((f, i) => ctx.drawImage(f.bitmap, i * strip.width, 0, strip.width, strip.height));
  return c.convertToBlob({ type, quality });
}
