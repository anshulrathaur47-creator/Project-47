// MatteCache: person mattes per (asset, frame) for the compositor (text-behind-person, glow cutout,
// background blur). Stores one 8-bit alpha channel per frame (small: 256x144 ≈ 37 KB) and lazily
// builds ImageData / ImageBitmap views. LRU with a frame budget; ImageBitmaps are closed on eviction.
import type { Id, Sec } from '@s47/core';

/** One matte: `alpha` is width × height bytes, 255 = person. */
export interface Matte { assetId: Id; t: Sec; frame: number; width: number; height: number; alpha: Uint8ClampedArray }

interface Entry { matte: Matte; image?: ImageData; bitmap?: ImageBitmap; bitmapP?: Promise<ImageBitmap> }

export interface MatteCacheOptions {
  /** Max frames kept (default 240 ≈ 8 s at 30 fps, ≈ 9 MB at 256x144). */
  maxEntries?: number;
  /** Frame rate used to bucket times into frames (default 30). */
  fps?: number;
}

export class MatteCache {
  readonly maxEntries: number;
  readonly fps: number;
  private map = new Map<string, Entry>();
  constructor(o: MatteCacheOptions = {}) { this.maxEntries = Math.max(1, o.maxEntries ?? 240); this.fps = o.fps ?? 30; }

  /** Frame index of a source time. */
  frameOf(t: Sec): number { return Math.floor(t * this.fps + 1e-6); }
  private key(assetId: Id, frame: number) { return `${assetId}@${frame}`; }

  get size(): number { return this.map.size; }

  /** Store a matte (replaces an existing one for the same frame). */
  set(m: Omit<Matte, 'frame'> & { frame?: number }): Matte {
    const frame = m.frame ?? this.frameOf(m.t);
    const matte: Matte = { ...m, frame };
    const k = this.key(m.assetId, frame);
    const old = this.map.get(k);
    if (old) { this.dropViews(old); this.map.delete(k); }
    this.map.set(k, { matte });
    this.evict();
    return matte;
  }

  /**
   * Matte at `t`. With `tolerance` > 0 the nearest cached frame within ±tolerance frames is returned
   * (useful in preview while a matte is still being computed). Refreshes LRU order.
   */
  get(assetId: Id, t: Sec, tolerance = 0): Matte | undefined {
    const f = this.frameOf(t);
    for (let d = 0; d <= tolerance; d++) {
      for (const g of d === 0 ? [f] : [f - d, f + d]) {
        const k = this.key(assetId, g);
        const e = this.map.get(k);
        if (e) { this.map.delete(k); this.map.set(k, e); return e.matte; }
      }
    }
    return undefined;
  }
  has(assetId: Id, t: Sec): boolean { return this.map.has(this.key(assetId, this.frameOf(t))); }

  /** RGBA ImageData of a matte: white with the matte in alpha (premultiply-free, ready for drawImage masks). */
  imageData(assetId: Id, t: Sec, tolerance = 0): ImageData | undefined {
    const m = this.get(assetId, t, tolerance);
    if (!m) return undefined;
    const e = this.map.get(this.key(assetId, m.frame))!;
    if (!e.image) e.image = matteToImageData(m);
    return e.image;
  }

  /** ImageBitmap of a matte (created once, closed on eviction). Needs createImageBitmap (browser/worker). */
  async bitmap(assetId: Id, t: Sec, tolerance = 0): Promise<ImageBitmap | undefined> {
    const m = this.get(assetId, t, tolerance);
    if (!m) return undefined;
    const e = this.map.get(this.key(assetId, m.frame))!;
    if (e.bitmap) return e.bitmap;
    if (!e.bitmapP) {
      e.bitmapP = createImageBitmap(this.imageData(assetId, m.t)!).then((b) => {
        if (this.map.get(this.key(assetId, m.frame)) === e) e.bitmap = b; else b.close();
        return b;
      });
    }
    return e.bitmapP;
  }

  /** Remove all mattes of an asset (or everything). */
  clear(assetId?: Id): void {
    for (const [k, e] of this.map) {
      if (assetId && e.matte.assetId !== assetId) continue;
      this.dropViews(e); this.map.delete(k);
    }
  }

  private dropViews(e: Entry) { e.bitmap?.close(); e.bitmap = undefined; e.image = undefined; }
  private evict() {
    while (this.map.size > this.maxEntries) {
      const k = this.map.keys().next().value as string;
      const e = this.map.get(k)!;
      this.dropViews(e); this.map.delete(k);
    }
  }
}

/** White RGBA image with the matte in the alpha channel. */
export function matteToImageData(m: Pick<Matte, 'width' | 'height' | 'alpha'>): ImageData {
  const px = new Uint8ClampedArray(m.width * m.height * 4);
  for (let i = 0, j = 0; i < m.alpha.length; i++, j += 4) { px[j] = 255; px[j + 1] = 255; px[j + 2] = 255; px[j + 3] = m.alpha[i]; }
  if (typeof ImageData !== 'undefined') return new ImageData(px, m.width, m.height);
  return { data: px, width: m.width, height: m.height, colorSpace: 'srgb' } as ImageData;
}
