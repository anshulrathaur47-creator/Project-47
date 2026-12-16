// Texture pool (implements core TexturePool) and FrameSource upload helpers.
import type { TexturePool as CoreTexturePool } from '@s47/core';
import type { FrameSource } from '@s47/core';

/** Size of any FrameSource / CanvasImageSource in pixels (display size for VideoFrame). */
export function sourceSize(src: unknown): { w: number; h: number } {
  const s = src as Record<string, number>;
  if (typeof VideoFrame !== 'undefined' && src instanceof VideoFrame) return { w: src.displayWidth, h: src.displayHeight };
  if (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement) return { w: src.videoWidth, h: src.videoHeight };
  if (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) return { w: src.naturalWidth || src.width, h: src.naturalHeight || src.height };
  if (typeof s.displayWidth === 'number') return { w: s.displayWidth, h: s.displayHeight };
  return { w: Number(s.width) || 0, h: Number(s.height) || 0 };
}

/** True for sources whose pixels can never change (safe to skip re-uploading the same object). */
export function isImmutableSource(src: unknown): boolean {
  return (typeof VideoFrame !== 'undefined' && src instanceof VideoFrame)
    || (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap)
    || (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement);
}

export interface PooledTexture { tex: WebGLTexture; w: number; h: number; bytes: number }

/**
 * RGBA8 texture pool keyed by size. `acquire` returns a texture with storage for w×h (contents
 * undefined); `release` returns it. Idle textures beyond `maxIdleBytes` are deleted.
 */
export class TexturePool implements CoreTexturePool {
  private idle = new Map<string, WebGLTexture[]>();
  private sizes = new WeakMap<WebGLTexture, { w: number; h: number }>();
  private idleBytes = 0;
  liveCount = 0;
  constructor(private gl: WebGL2RenderingContext, public maxIdleBytes = 192 * 1024 * 1024) {}

  /** Create a texture with linear filtering and clamp-to-edge wrapping. */
  create(w: number, h: number, alloc = true): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (alloc && w > 0 && h > 0) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.sizes.set(tex, { w, h });
    this.liveCount++;
    return tex;
  }
  acquire(w: number, h: number): WebGLTexture {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const list = this.idle.get(w + 'x' + h);
    const t = list?.pop();
    if (t) { this.idleBytes -= w * h * 4; return t; }
    return this.create(w, h);
  }
  release(t: WebGLTexture): void {
    const s = this.sizes.get(t);
    if (!s) { this.gl.deleteTexture(t); return; }
    const key = s.w + 'x' + s.h;
    const bytes = s.w * s.h * 4;
    if (this.idleBytes + bytes > this.maxIdleBytes) { this.gl.deleteTexture(t); this.liveCount--; return; }
    let list = this.idle.get(key);
    if (!list) { list = []; this.idle.set(key, list); }
    list.push(t);
    this.idleBytes += bytes;
  }
  /** Record the new size of a texture whose storage was re-specified by an upload. */
  noteSize(t: WebGLTexture, w: number, h: number) { this.sizes.set(t, { w, h }); }
  sizeOf(t: WebGLTexture) { return this.sizes.get(t); }
  /** Drop every idle texture. `lost` = the context is gone, so do not call delete. */
  clear(lost = false) {
    if (!lost) for (const list of this.idle.values()) for (const t of list) { this.gl.deleteTexture(t); this.liveCount--; }
    this.idle.clear(); this.idleBytes = 0;
    if (lost) this.liveCount = 0;
  }
}

/**
 * Upload a frame source into `tex` (premultiplied, row 0 = image top). Uses texSubImage2D when
 * the size is unchanged. When `mips` is true a mip chain is generated for good minification.
 * Returns the source size.
 */
export function uploadSource(gl: WebGL2RenderingContext, tex: WebGLTexture, src: FrameSource | CanvasImageSource | ImageData,
  prev: { w: number; h: number } | undefined, mips: boolean): { w: number; h: number } {
  const { w, h } = src instanceof ImageData ? { w: src.width, h: src.height } : sourceSize(src);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const s = src as TexImageSource;
  if (prev && prev.w === w && prev.h === h) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, s);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mips) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return { w, h };
}

/**
 * Upload the device-px region [x0, y0, x0 + w, y0 + h) of a canvas into the top-left corner of
 * `tex` (which must already have storage of at least w×h), premultiplied, row 0 = region top.
 * Uses WebGL2's UNPACK_SKIP_PIXELS / UNPACK_SKIP_ROWS sub-rectangle upload from a DOM source.
 */
export function uploadRegion(gl: WebGL2RenderingContext, tex: WebGLTexture, src: TexImageSource, x0: number, y0: number, w: number, h: number) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
}
