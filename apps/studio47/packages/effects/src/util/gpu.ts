// Upload TextureSpecs to a WebGL2 context with a small per-context cache.
// Effects use this inside `uniforms()` (they receive `c.gl`) so data textures (curve tables, 3D
// LUTs) work with any renderer today; a renderer that implements the optional `textures()` hook can
// upload the same specs itself.
import type { TextureFormat, TextureSpec } from '../types.ts';

interface Entry { tex: WebGLTexture; used: number }
interface Cache { map: Map<string, Entry>; tick: number }
const caches = new WeakMap<WebGL2RenderingContext, Cache>();
/** Max cached data textures per context (LRU). LUTs are ~430 KB each at 33³ RGBA16F. */
export const TEXTURE_CACHE_LIMIT = 24;

/** GL internal format / format / type for a TextureFormat. */
export function glFormat(gl: WebGL2RenderingContext, f: TextureFormat): { internal: number; format: number; type: number; channels: number } {
  switch (f) {
    case 'r8': return { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, channels: 1 };
    case 'rg8': return { internal: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE, channels: 2 };
    case 'rgba8': return { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, channels: 4 };
    case 'r16f': return { internal: gl.R16F, format: gl.RED, type: gl.FLOAT, channels: 1 };
    case 'rgb16f': return { internal: gl.RGB16F, format: gl.RGB, type: gl.FLOAT, channels: 3 };
    case 'rgba16f': return { internal: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT, channels: 4 };
    case 'r32f': return { internal: gl.R32F, format: gl.RED, type: gl.FLOAT, channels: 1 };
    case 'rgb32f': return { internal: gl.RGB32F, format: gl.RGB, type: gl.FLOAT, channels: 3 };
    case 'rgba32f': return { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, channels: 4 };
  }
}
/** Number of channels a format stores per texel. */
export function formatChannels(f: TextureFormat): number {
  return f.startsWith('rgba') ? 4 : f.startsWith('rgb') ? 3 : f.startsWith('rg') ? 2 : 1;
}
/** Throws when the spec's data length does not match its size and format. */
export function validateSpec(s: TextureSpec): void {
  const n = s.width * s.height * (s.depth ?? 1) * formatChannels(s.format);
  if (!(s.width > 0 && s.height > 0 && (s.depth ?? 1) > 0)) throw new Error(`texture ${s.key}: bad size`);
  if (s.data.length !== n) throw new Error(`texture ${s.key}: data length ${s.data.length}, expected ${n}`);
  const isFloat = !s.format.endsWith('8');
  if (isFloat !== (s.data instanceof Float32Array)) throw new Error(`texture ${s.key}: ${s.format} needs ${isFloat ? 'Float32Array' : 'Uint8Array'}`);
}

/** Create (no cache) a GL texture holding a spec. Leaves TEXTURE0's binding changed. */
export function uploadSpec(gl: WebGL2RenderingContext, s: TextureSpec): WebGLTexture {
  validateSpec(s);
  const tex = gl.createTexture();
  if (!tex) throw new Error('createTexture failed');
  const is3D = s.depth !== undefined;
  const target = is3D ? gl.TEXTURE_3D : gl.TEXTURE_2D;
  const { internal, format, type } = glFormat(gl, s.format);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(target, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (is3D) gl.texImage3D(target, 0, internal, s.width, s.height, s.depth!, 0, format, type, s.data);
  else gl.texImage2D(target, 0, internal, s.width, s.height, 0, format, type, s.data);
  // RGBA32F is not filterable without OES_texture_float_linear; fall back to nearest there.
  const wantLinear = (s.filter ?? 'linear') === 'linear';
  const canLinear = !s.format.endsWith('32f') || !!gl.getExtension('OES_texture_float_linear');
  const filt = wantLinear && canLinear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filt);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filt);
  const wrap = s.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  if (is3D) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap);
  gl.bindTexture(target, null);
  return tex;
}

/**
 * A GL texture for a spec, uploaded once per (context, key) and kept in an LRU of
 * {@link TEXTURE_CACHE_LIMIT} entries. Safe after context loss (dead textures are re-created).
 * `make` is only called on a cache miss, so expensive spec building (LUT baking) is skipped on hits.
 */
export function textureFromSpec(gl: WebGL2RenderingContext, key: string, make: () => TextureSpec): WebGLTexture {
  let c = caches.get(gl);
  if (!c) { c = { map: new Map(), tick: 0 }; caches.set(gl, c); }
  const hit = c.map.get(key);
  if (hit && gl.isTexture(hit.tex)) { hit.used = ++c.tick; return hit.tex; }
  if (hit) c.map.delete(key);
  const tex = uploadSpec(gl, { ...make(), key });
  c.map.set(key, { tex, used: ++c.tick });
  if (c.map.size > TEXTURE_CACHE_LIMIT) {
    let oldK = '', oldU = Infinity;
    for (const [k, e] of c.map) if (e.used < oldU) { oldU = e.used; oldK = k; }
    const e = c.map.get(oldK);
    if (e) { gl.deleteTexture(e.tex); c.map.delete(oldK); }
  }
  return tex;
}
/** True when `c.gl` looks like a usable WebGL2 context (node tests pass a stub). */
export function hasGl(gl: unknown): gl is WebGL2RenderingContext {
  return !!gl && typeof (gl as WebGL2RenderingContext).createTexture === 'function' && typeof (gl as WebGL2RenderingContext).texImage3D === 'function'
    && !(gl as WebGL2RenderingContext).isContextLost?.();
}
/** Short stable content hash for cache keys (FNV-1a over a float array's quantised values). */
export function hashFloats(a: ArrayLike<number>): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < a.length; i++) { h ^= Math.round(a[i] * 65535) & 0xffffffff; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36) + ':' + a.length;
}
