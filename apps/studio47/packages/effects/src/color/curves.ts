// Tone curves: master + R/G/B, each a list of control points through a monotone cubic spline.
//
// `curves` bakes the four curves into a 256x1 RGBA16F table (R, G, B curves in rgb, master in a)
// sampled by the shader. The table reaches the GPU two ways:
//   1. `uniforms()` returns `uCurves` as a WebGLTexture built on `c.gl` (works with any renderer);
//   2. `textures()` returns the same table as a TextureSpec for renderers that upload data
//      textures themselves (see README "Data textures").
// `curves-lite` is the uniform-only fallback: 5 fixed points per curve (x = 0, .25, .5, .75, 1),
// evaluated in the shader with the same monotone spline. No textures at all.
import type { DrawCtx, JSONSchema } from '@s47/core';
import type { S47Effect, TextureSpec } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { hasGl, hashFloats, textureFromSpec } from '../util/gpu.ts';
import { num, sNum, sObj } from '../util/params.ts';

export type CurvePoint = [number, number];
export const CURVE_SIZE = 256;
const IDENTITY: CurvePoint[] = [[0, 0], [1, 1]];

/** Clean a user curve: finite points clamped to 0..1, sorted by x, duplicate x merged, ≥ 2 points. */
export function normalizeCurve(v: unknown): CurvePoint[] {
  if (!Array.isArray(v)) return IDENTITY.map((p) => [...p] as CurvePoint);
  const pts: CurvePoint[] = [];
  for (const p of v) {
    let x: unknown, y: unknown;
    if (Array.isArray(p)) [x, y] = p; else if (p && typeof p === 'object') ({ x, y } = p as { x: unknown; y: unknown });
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) pts.push([Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  const out: CurvePoint[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 1e-4) last[1] = (last[1] + p[1]) / 2; else out.push([p[0], p[1]]);
  }
  if (out.length === 0) return IDENTITY.map((p) => [...p] as CurvePoint);
  if (out.length === 1) return [[0, out[0][1]], [1, out[0][1]]];
  return out;
}

/**
 * Fritsch–Carlson monotone cubic Hermite tangents: no overshoot between points, so a curve with
 * increasing points never inverts tones. Returns one tangent per point.
 */
export function monotoneTangents(xs: readonly number[], ys: readonly number[]): number[] {
  const n = xs.length;
  const d: number[] = [], m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]));
  if (n === 2) return [d[0], d[0]];
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return m;
}

/** Evaluate a curve (already normalised) at x with the monotone spline; flat outside the end points. */
export function evalCurve(pts: readonly CurvePoint[], x: number, tangents?: number[]): number {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const m = tangents ?? monotoneTangents(xs, ys);
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let i = 0;
  while (i < xs.length - 2 && x > xs[i + 1]) i++;
  const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h;
  const t2 = t * t, t3 = t2 * t;
  const y = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  return Math.min(1, Math.max(0, y));
}

/** Sample a curve into `size` values at x = i / (size - 1). */
export function buildCurveLut(points: unknown, size = CURVE_SIZE): Float32Array {
  const pts = normalizeCurve(points);
  const m = monotoneTangents(pts.map((p) => p[0]), pts.map((p) => p[1]));
  const out = new Float32Array(size);
  for (let i = 0; i < size; i++) out[i] = evalCurve(pts, i / (size - 1), m);
  return out;
}

/** RGBA16F 256x1 table: rgb = per-channel curves, a = master. */
export function curvesTexture(p: Record<string, unknown>): TextureSpec {
  const r = buildCurveLut(p.red), g = buildCurveLut(p.green), b = buildCurveLut(p.blue), mst = buildCurveLut(p.master);
  const data = new Float32Array(CURVE_SIZE * 4);
  for (let i = 0; i < CURVE_SIZE; i++) { data[i * 4] = r[i]; data[i * 4 + 1] = g[i]; data[i * 4 + 2] = b[i]; data[i * 4 + 3] = mst[i]; }
  return { key: 'curves:' + hashFloats(data), width: CURVE_SIZE, height: 1, data, format: 'rgba16f', filter: 'linear' };
}

/** Apply curves on the CPU (master first, then per channel), as the shader does. */
export function applyCurvesCpu(rgb: readonly number[], p: Record<string, unknown>): [number, number, number] {
  const f = (pts: unknown, x: number) => evalCurve(normalizeCurve(pts), x);
  const m = rgb.map((x) => f(p.master, Math.min(1, Math.max(0, x))));
  return [f(p.red, m[0]), f(p.green, m[1]), f(p.blue, m[2])];
}

const CURVES_SHADER = frag(`
uniform sampler2D uCurves;
uniform float uAmount;
`, `
float lookup(float x, int ch) {
  vec4 t = texture(uCurves, vec2((clamp(x, 0.0, 1.0) * 255.0 + 0.5) / 256.0, 0.5));
  return ch == 0 ? t.r : ch == 1 ? t.g : ch == 2 ? t.b : t.a;
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 m = vec3(lookup(src.r, 3), lookup(src.g, 3), lookup(src.b, 3));
  vec3 c = vec3(lookup(m.r, 0), lookup(m.g, 1), lookup(m.b, 2));
  outColor = vec4(mix(src.rgb, c, uAmount), src.a);
}`);

const pointsSchema = (title: string): JSONSchema => ({
  type: 'array', title, default: [[0, 0], [1, 1]], format: 'curve',
  items: { type: 'array', items: { type: 'number', minimum: 0, maximum: 1 }, minItems: 2, maxItems: 2 },
  description: 'Control points [x, y] in 0..1',
});

/** `curves`: master + RGB tone curves with any number of points. */
export const curvesEffect: S47Effect = {
  id: 'curves', name: 'Curves', hi: 'Curves (tone)', category: 'color',
  description: 'Master and per-channel RGB tone curves through a smooth, never-inverting spline.',
  tags: ['color', 'curves', 'contrast', 'tone'],
  schema: sObj({ master: pointsSchema('Master'), red: pointsSchema('Red'), green: pointsSchema('Green'), blue: pointsSchema('Blue'), amount: sNum('Amount', 1, 0, 1) }, 'Curves'),
  passes: [{
    shader: CURVES_SHADER,
    uniforms(p, c: DrawCtx) {
      const out: Record<string, unknown> = { uAmount: num(p.amount, 1, 0, 1) };
      if (hasGl(c?.gl)) {
        const spec = curvesTexture(p);
        out.uCurves = textureFromSpec(c.gl, spec.key, () => spec);
      }
      return out;
    },
    textures: (p) => ({ uCurves: curvesTexture(p) }),
  }],
};

// ---------------------------------------------------------------- uniform-only fallback
export const LITE_X = [0, 0.25, 0.5, 0.75, 1] as const;
const LITE_KEYS = ['master', 'red', 'green', 'blue'] as const;
const LITE_DEFAULT = [0, 0.25, 0.5, 0.75, 1];

/** Five y values of a lite curve (identity when missing). */
export function liteCurve(v: unknown): number[] {
  if (!Array.isArray(v) || v.length !== 5) return [...LITE_DEFAULT];
  return v.map((y, i) => num(y, LITE_DEFAULT[i], 0, 1));
}
/** 20 floats: master, red, green, blue y values, then their 20 monotone tangents. */
export function liteUniforms(p: Record<string, unknown>): { uY: number[]; uM: number[] } {
  const uY: number[] = [], uM: number[] = [];
  for (const k of LITE_KEYS) { const ys = liteCurve(p[k]); uY.push(...ys); uM.push(...monotoneTangents([...LITE_X], ys)); }
  return { uY, uM };
}

const LITE_SHADER = frag(`
uniform float uY[20];
uniform float uM[20];
uniform float uAmount;
`, `
float curve5(int k, float x) {
  x = clamp(x, 0.0, 1.0);
  int i = min(int(x * 4.0), 3);
  float x0 = float(i) * 0.25;
  float t = (x - x0) * 4.0;
  float t2 = t * t, t3 = t2 * t;
  int a = k * 5 + i;
  float y = (2.0 * t3 - 3.0 * t2 + 1.0) * uY[a] + (t3 - 2.0 * t2 + t) * 0.25 * uM[a]
          + (-2.0 * t3 + 3.0 * t2) * uY[a + 1] + (t3 - t2) * 0.25 * uM[a + 1];
  return clamp(y, 0.0, 1.0);
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 m = vec3(curve5(0, src.r), curve5(0, src.g), curve5(0, src.b));
  vec3 c = vec3(curve5(1, m.r), curve5(2, m.g), curve5(3, m.b));
  outColor = vec4(mix(src.rgb, c, uAmount), src.a);
}`);

const liteSchema = (title: string): JSONSchema => ({
  type: 'array', title, default: [...LITE_DEFAULT], minItems: 5, maxItems: 5,
  items: { type: 'number', minimum: 0, maximum: 1 }, description: 'Output at input 0, 25, 50, 75, 100 %',
});

/** `curves-lite`: 5-point curves with uniforms only (no data texture), for constrained renderers. */
export const curvesLiteEffect: S47Effect = {
  id: 'curves-lite', name: 'Curves (5-point)', hi: 'Simple curves', category: 'color',
  description: 'Uniform-only curves: five fixed points per channel. Use when data textures are not available.',
  tags: ['color', 'curves'],
  schema: sObj({ master: liteSchema('Master'), red: liteSchema('Red'), green: liteSchema('Green'), blue: liteSchema('Blue'), amount: sNum('Amount', 1, 0, 1) }, 'Curves (5-point)'),
  passes: [{ shader: LITE_SHADER, uniforms: (p) => ({ ...liteUniforms(p), uAmount: num(p.amount, 1, 0, 1) }) }],
};
