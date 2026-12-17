// Program compile/link cache and type-aware uniform setter.
import { isHexColor, parseHex } from '@s47/core';
import type { JSONSchema } from '@s47/core';

export interface UniformInfo { loc: WebGLUniformLocation; type: number; size: number }
export interface Program {
  program: WebGLProgram | null;
  /** Compile/link error log, when the program failed. */
  error?: string;
  uniforms: Map<string, UniformInfo>;
  attrib: number;
}

const SAMPLER_TYPES = new Set<number>([0x8B5E /* SAMPLER_2D */, 0x8B5F /* SAMPLER_3D */, 0x8DCA /* INT_SAMPLER_2D */, 0x8DD2 /* UNSIGNED_INT_SAMPLER_2D */, 0x8DC1 /* SAMPLER_2D_ARRAY */]);
const T = {
  FLOAT: 0x1406, FLOAT_VEC2: 0x8B50, FLOAT_VEC3: 0x8B51, FLOAT_VEC4: 0x8B52,
  INT: 0x1404, INT_VEC2: 0x8B53, INT_VEC3: 0x8B54, INT_VEC4: 0x8B55,
  BOOL: 0x8B56, BOOL_VEC2: 0x8B57, BOOL_VEC3: 0x8B58, BOOL_VEC4: 0x8B59,
  UINT: 0x1405, FLOAT_MAT2: 0x8B5A, FLOAT_MAT3: 0x8B5B, FLOAT_MAT4: 0x8B5C,
  SAMPLER_2D: 0x8B5E, SAMPLER_3D: 0x8B5F,
};
/** Number of components of a uniform type (0 for samplers / unknown). */
export function componentCount(type: number): number {
  switch (type) {
    case T.FLOAT: case T.INT: case T.BOOL: case T.UINT: return 1;
    case T.FLOAT_VEC2: case T.INT_VEC2: case T.BOOL_VEC2: return 2;
    case T.FLOAT_VEC3: case T.INT_VEC3: case T.BOOL_VEC3: return 3;
    case T.FLOAT_VEC4: case T.INT_VEC4: case T.BOOL_VEC4: case T.FLOAT_MAT2: return 4;
    case T.FLOAT_MAT3: return 9;
    case T.FLOAT_MAT4: return 16;
    default: return 0;
  }
}
export const isSamplerType = (type: number) => SAMPLER_TYPES.has(type);
export const isIntType = (type: number) => type === T.INT || type === T.INT_VEC2 || type === T.INT_VEC3 || type === T.INT_VEC4
  || type === T.BOOL || type === T.BOOL_VEC2 || type === T.BOOL_VEC3 || type === T.BOOL_VEC4;

/** A texture value for a sampler uniform. `target` defaults to the sampler's type (2D or 3D). */
export interface TextureValue { texture: WebGLTexture; target?: number }

/**
 * Convert a JS uniform value into a flat number array of `n` components, or null when it cannot be
 * represented. Accepts numbers, booleans, number arrays / typed arrays, hex colours ('#rrggbb[aa]'
 * → straight 0..1 RGBA), `{x,y}`, `{x,y,w,h}`, `{r,g,b,a?}`. Scalars broadcast to every component.
 * Pure (no GL) so it is unit-tested in node.
 */
export function toUniformArray(v: unknown, n: number): number[] | null {
  if (n <= 0) return null;
  let arr: number[] | null = null;
  if (typeof v === 'number') arr = Number.isFinite(v) ? [v] : null;
  else if (typeof v === 'boolean') arr = [v ? 1 : 0];
  else if (typeof v === 'string') {
    const str: string = v;
    if (isHexColor(str)) { const [r, g, b, a] = parseHex(str); arr = [r / 255, g / 255, b / 255, a]; }
    else if ((str as string).trim() !== '' && Number.isFinite(Number(str))) arr = [Number(str)];
  } else if (Array.isArray(v) || ArrayBuffer.isView(v)) {
    const a = Array.from(v as ArrayLike<number>, Number);
    arr = a.every(Number.isFinite) ? a : null;
  } else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number') arr = typeof o.w === 'number' && typeof o.h === 'number' ? [o.x, o.y, o.w, o.h] : [o.x, o.y];
    else if (typeof o.r === 'number' && typeof o.g === 'number' && typeof o.b === 'number') arr = [o.r, o.g, o.b, typeof o.a === 'number' ? o.a : 1];
  }
  if (!arr || arr.length === 0) return null;
  if (arr.length === 1 && n > 1) return new Array(n).fill(arr[0]);
  if (arr.length >= n) return arr.slice(0, n);
  // Pad (e.g. vec3 colour into vec4 → alpha 1; vec2 into vec4 → zeros).
  const out = arr.slice();
  while (out.length < n) out.push(out.length === 3 ? 1 : 0);
  return out;
}

/**
 * Map a transition/effect param value to a uniform value. String enum params become their index in
 * the schema's `enum` (so `direction: 'L'|'R'|'U'|'D'` → `uniform int direction` 0..3).
 */
export function paramToUniform(name: string, v: unknown, schema?: JSONSchema): unknown {
  if (typeof v === 'string' && !isHexColor(v)) {
    const en = schema?.properties?.[name]?.enum;
    if (Array.isArray(en)) { const i = en.indexOf(v); return i >= 0 ? i : undefined; }
    return undefined;
  }
  return v;
}

/** `amount` → `uAmount`. Plugins may name uniforms either way; both are tried. */
export const uName = (k: string) => 'u' + k.charAt(0).toUpperCase() + k.slice(1);

export class ShaderCache {
  private programs = new Map<string, Program>();
  private shaders = new Map<string, WebGLShader | string>();
  constructor(private gl: WebGL2RenderingContext) {}

  /** Compile (or fetch) a program. Never throws: failures come back with `program: null` and `error`. */
  get(vs: string, fs: string): Program {
    const key = vs + '\u0000' + fs;
    let p = this.programs.get(key);
    if (p) return p;
    p = this.link(vs, fs);
    this.programs.set(key, p);
    return p;
  }
  get size() { return this.programs.size; }

  private compile(type: number, src: string): WebGLShader | string {
    const key = type + ':' + src;
    const hit = this.shaders.get(key);
    if (hit) return hit;
    const gl = this.gl;
    const sh = gl.createShader(type);
    if (!sh) return 'createShader failed (context lost?)';
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    let out: WebGLShader | string = sh;
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      out = (gl.getShaderInfoLog(sh) || 'unknown compile error').trim();
      gl.deleteShader(sh);
    }
    this.shaders.set(key, out);
    return out;
  }

  private link(vs: string, fs: string): Program {
    const gl = this.gl;
    const v = this.compile(gl.VERTEX_SHADER, vs);
    const f = this.compile(gl.FRAGMENT_SHADER, fs);
    const empty: Program = { program: null, uniforms: new Map(), attrib: -1 };
    if (typeof v === 'string') return { ...empty, error: 'vertex: ' + v };
    if (typeof f === 'string') return { ...empty, error: 'fragment: ' + f };
    const prog = gl.createProgram();
    if (!prog) return { ...empty, error: 'createProgram failed' };
    gl.attachShader(prog, v); gl.attachShader(prog, f);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const error = 'link: ' + (gl.getProgramInfoLog(prog) || 'unknown link error').trim();
      gl.deleteProgram(prog);
      return { ...empty, error };
    }
    const uniforms = new Map<string, UniformInfo>();
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (!info) continue;
      const loc = gl.getUniformLocation(prog, info.name);
      if (!loc) continue;
      uniforms.set(info.name.replace(/\[0\]$/, ''), { loc, type: info.type, size: info.size });
    }
    return { program: prog, uniforms, attrib: 0 };
  }

  /** Forget every program (used after context loss: the old objects are dead). */
  reset(drop = false) {
    if (drop) {
      for (const p of this.programs.values()) if (p.program) this.gl.deleteProgram(p.program);
      for (const s of this.shaders.values()) if (typeof s !== 'string') this.gl.deleteShader(s);
    }
    this.programs.clear(); this.shaders.clear();
  }
}

/**
 * Binds uniforms of one draw call. Sampler values are bound to consecutive texture units; the
 * caller resets the binder per draw with `begin()`.
 */
export class UniformBinder {
  private unit = 0;
  constructor(private gl: WebGL2RenderingContext, private resolveTexture: (v: unknown) => WebGLTexture | null) {}
  private bound = new Set<string>();
  begin() { this.unit = 0; this.bound.clear(); }

  /** Set uniform `name` if the program has it. Returns true when set. */
  set(p: Program, name: string, v: unknown): boolean {
    const u = p.uniforms.get(name);
    if (!u || v === undefined || v === null) return false;
    const gl = this.gl;
    if (isSamplerType(u.type)) {
      const tv = v as Partial<TextureValue>;
      const tex = tv && typeof tv === 'object' && 'texture' in tv ? (tv.texture ?? null) : this.resolveTexture(v);
      if (!tex) return false;
      const target = (tv && typeof tv === 'object' && tv.target) || (u.type === T.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D);
      const unit = this.unit++;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, tex);
      gl.uniform1i(u.loc, unit);
      this.bound.add(name);
      return true;
    }
    const n = componentCount(u.type);
    if (!n) return false;
    if (u.size > 1) {
      const flat = toUniformArray(v, n * u.size);
      if (!flat) return false;
      if (u.type === T.UINT) this.gl.uniform1uiv(u.loc, Uint32Array.from(flat, (x) => Math.max(0, Math.round(x))));
      else if (isIntType(u.type)) this.setIntV(u, n, Int32Array.from(flat, Math.round));
      else this.setFloatV(u, n, new Float32Array(flat));
      return true;
    }
    const a = toUniformArray(v, n);
    if (!a) return false;
    if (u.type === T.FLOAT_MAT2) gl.uniformMatrix2fv(u.loc, false, a);
    else if (u.type === T.FLOAT_MAT3) gl.uniformMatrix3fv(u.loc, false, a);
    else if (u.type === T.FLOAT_MAT4) gl.uniformMatrix4fv(u.loc, false, a);
    else if (u.type === T.UINT) gl.uniform1ui(u.loc, Math.max(0, Math.round(a[0])));
    else if (isIntType(u.type)) this.setIntV(u, n, Int32Array.from(a, Math.round));
    else this.setFloatV(u, n, new Float32Array(a));
    return true;
  }
  /**
   * Set every entry of a record. Names tried in order: the schema property's explicit `uniform`
   * name (duck-typed extension used by @s47/transitions), `name` itself, then `uName(name)`
   * (amount → uAmount).
   */
  setAll(p: Program, values: Record<string, unknown>, schema?: JSONSchema) {
    for (const [k, raw] of Object.entries(values)) {
      const v = paramToUniform(k, raw, schema);
      if (v === undefined) continue;
      const explicit = schema?.properties?.[k]?.uniform;
      if (typeof explicit === 'string' && this.set(p, explicit, v)) continue;
      if (!this.set(p, k, v)) this.set(p, uName(k), v);
    }
  }
  /**
   * Bind a 1×1 (×1) transparent dummy to every sampler uniform of `p` not set since `begin()`.
   * An unset sampler3D / sampler2DArray would otherwise default to unit 0 next to a sampler2D,
   * which is a GL draw error ("two samplers of different types on one unit").
   */
  finish(p: Program) {
    for (const [name, u] of p.uniforms) {
      if (!isSamplerType(u.type) || this.bound.has(name)) continue;
      const gl = this.gl;
      const target = u.type === T.SAMPLER_3D ? gl.TEXTURE_3D : u.type === 0x8DC1 ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      const unit = this.unit++;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, this.dummy(target, u.type));
      gl.uniform1i(u.loc, unit);
    }
    this.gl.activeTexture(this.gl.TEXTURE0);
  }
  private dummies = new Map<string, WebGLTexture>();
  private dummy(target: number, type: number): WebGLTexture {
    const key = target + ':' + type;
    let t = this.dummies.get(key);
    if (t) return t;
    const gl = this.gl;
    t = gl.createTexture()!;
    gl.bindTexture(target, t);
    const isInt = type === 0x8DCA, isUint = type === 0x8DD2;
    const [internal, format, ty, data] = isInt ? [gl.RGBA8I, gl.RGBA_INTEGER, gl.BYTE, new Int8Array(4)] as const
      : isUint ? [gl.RGBA8UI, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, new Uint8Array(4)] as const
      : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)] as const;
    if (target === gl.TEXTURE_2D) gl.texImage2D(target, 0, internal, 1, 1, 0, format, ty, data);
    else gl.texImage3D(target, 0, internal, 1, 1, 1, 0, format, ty, data);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.dummies.set(key, t);
    return t;
  }
  /** Forget dummy textures (context lost) or delete them. */
  resetDummies(lost: boolean) {
    if (!lost) for (const t of this.dummies.values()) this.gl.deleteTexture(t);
    this.dummies.clear();
  }
  private setFloatV(u: UniformInfo, n: number, a: Float32Array) {
    const gl = this.gl;
    if (u.type === T.FLOAT_MAT2) { gl.uniformMatrix2fv(u.loc, false, a); return; }
    if (n === 1) gl.uniform1fv(u.loc, a); else if (n === 2) gl.uniform2fv(u.loc, a); else if (n === 3) gl.uniform3fv(u.loc, a);
    else if (n === 4) gl.uniform4fv(u.loc, a); else if (n === 9) gl.uniformMatrix3fv(u.loc, false, a); else gl.uniformMatrix4fv(u.loc, false, a);
  }
  private setIntV(u: UniformInfo, n: number, a: Int32Array) {
    const gl = this.gl;
    if (n === 1) gl.uniform1iv(u.loc, a); else if (n === 2) gl.uniform2iv(u.loc, a); else if (n === 3) gl.uniform3iv(u.loc, a); else gl.uniform4iv(u.loc, a);
  }
}
