// Person mattes for `media` layers with matte 'person' | 'invert-person'.
import type { Id, Sec, FrameSource } from '@s47/core';
import { uploadSource } from '../gl/texturePool.ts';

/**
 * A single-channel coverage mask aligned with the UNCROPPED source frame (any resolution; it is
 * stretched over the frame). 1 = person, 0 = background. Either an image-like source (the red
 * channel is used) or raw mask bytes / floats.
 */
export type MatteSource =
  | FrameSource | ImageData
  | { width: number; height: number; data: Uint8Array | Uint8ClampedArray | Float32Array };

/**
 * Supplies person mattes. Implemented by the app on top of @s47/ai (segmentation + matte cache);
 * the compositor only consumes this interface. Return null when no matte is available (the layer
 * then renders unmatted and a warning is recorded).
 */
export interface MatteProvider {
  getMatte(assetId: Id, srcTime: Sec, mode: 'preview' | 'export', frame?: FrameSource | null): Promise<MatteSource | null> | MatteSource | null;
}

/** True for the raw-array matte form. */
export function isRawMatte(m: MatteSource): m is { width: number; height: number; data: Uint8Array | Uint8ClampedArray | Float32Array } {
  const o = m as { data?: unknown; width?: unknown };
  return !!o && typeof o === 'object' && !(typeof ImageData !== 'undefined' && m instanceof ImageData)
    && typeof o.width === 'number' && (o.data instanceof Uint8Array || o.data instanceof Uint8ClampedArray || o.data instanceof Float32Array);
}

/** Convert raw float mattes (0..1) to bytes. */
export function matteBytes(data: Uint8Array | Uint8ClampedArray | Float32Array): Uint8Array {
  if (data instanceof Float32Array) {
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) out[i] = Math.round(Math.min(1, Math.max(0, data[i])) * 255);
    return out;
  }
  return data instanceof Uint8Array ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/** Upload a matte into `tex`. Raw mattes go in as R8 (sampled .r); images as RGBA (.r is used). Returns its size. */
export function uploadMatte(gl: WebGL2RenderingContext, tex: WebGLTexture, m: MatteSource): { w: number; h: number } {
  if (isRawMatte(m)) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.width, m.height, 0, gl.RED, gl.UNSIGNED_BYTE, matteBytes(m.data));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return { w: m.width, h: m.height };
  }
  return uploadSource(gl, tex, m as FrameSource, undefined, false);
}
