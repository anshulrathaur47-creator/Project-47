// Look pipeline on the CPU: the exact mirror of the GLSL in shader.ts. Used to test looks in node
// (identity, skin protection, range), to compare against the GPU in the browser test, and to bake
// any look into a .cube 3D LUT.
import type { HueQ, LookDef, V3 } from './defs.ts';

/** A look with every field resolved: what the shader receives as uniforms. */
export interface LookSet {
  mix: number[]; // row-major 3x3
  wb: V3;
  bleach: number;
  mono: number;
  black: V3; white: V3; gamma: V3;
  shoulder: [number, number];
  curve: V3; pivot: number;
  shadows: V3; mids: V3; highs: V3;
  hue: HueQ[]; // exactly 4 (unused have width 0)
  keep: [number, number]; // width 0 = off
  sat: number;
  mul: V3; add: V3;
  protect: number; grain: number; halation: number;
}
const v3 = (v: number | V3 | undefined, d: number): V3 => (v === undefined ? [d, d, d] : typeof v === 'number' ? [v, v, v] : [v[0], v[1], v[2]]);
export const IDENTITY_MIX = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Fill a LookDef into a complete LookSet. */
export function resolveLook(d: LookDef): LookSet {
  const hue = (d.hue ?? []).slice(0, 4).map((q) => [...q] as HueQ);
  while (hue.length < 4) hue.push([0, 0, 0, 1, 1]);
  return {
    mix: d.mix ? [...d.mix] : [...IDENTITY_MIX],
    wb: [1 + (d.warm ?? 0), 1 + (d.tint ?? 0), 1 - (d.warm ?? 0)],
    bleach: d.bleach ?? 0, mono: d.mono ?? 0,
    black: v3(d.black, 0), white: v3(d.white, 1), gamma: v3(d.gamma, 1),
    shoulder: d.shoulder ? [d.shoulder[0], d.shoulder[1]] : [1, 0],
    curve: v3(d.curve, 0), pivot: d.pivot ?? 0.5,
    shadows: v3(d.shadows, 0), mids: v3(d.mids, 0), highs: v3(d.highs, 0),
    hue, keep: d.keep ? [d.keep[0], d.keep[1]] : [0, 0],
    sat: d.sat ?? 1, mul: v3(d.mul, 1), add: v3(d.add, 0),
    protect: d.protect, grain: d.grain ?? 0, halation: d.halation ?? 0,
  };
}

// ----------------------------------------------------------- colour helpers (mirror of GLSL LIB)
const L = [0.2126, 0.7152, 0.0722];
export const luma = (c: readonly number[]) => L[0] * c[0] + L[1] * c[1] + L[2] * c[2];
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const mod = (a: number, n: number) => a - n * Math.floor(a / n);

/** HSV with hue in degrees (mirrors GLSL rgb2hsv). */
export function rgb2hsv(c: readonly number[]): V3 {
  const r = clamp(c[0]), g = clamp(c[1]), b = clamp(c[2]);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 1e-6) {
    if (mx === r) h = mod((g - b) / d, 6); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  }
  return [h * 60, mx > 1e-6 ? d / mx : 0, mx];
}
export function hsv2rgb(hsv: readonly number[]): V3 {
  const h = mod(hsv[0], 360) / 60, s = clamp(hsv[1]), v = hsv[2];
  const k = (n: number) => clamp(Math.abs(mod(h + n, 6) - 3) - 1);
  return [v * (1 + (k(0) - 1) * s), v * (1 + (k(4) - 1) * s), v * (1 + (k(2) - 1) * s)];
}
export const hueDelta = (h: number, c: number) => mod(h - c + 540, 360) - 180;
export function hueWeight(h: number, centre: number, width: number): number {
  if (width <= 0) return 0;
  const x = clamp(1 - Math.abs(hueDelta(h, centre)) / width);
  return x * x * (3 - 2 * x);
}
/** Skin-tone weight 0..1 (mirrors GLSL skinMask). */
export function skinMask(c: readonly number[]): number {
  const [h, s, v] = rgb2hsv(c);
  const wh = 1 - smooth(25, 37, Math.abs(hueDelta(h, 25)));
  const ws = smooth(0.10, 0.17, s) * (1 - smooth(0.72, 0.88, s));
  const wv = smooth(0.10, 0.24, v);
  return wh * ws * wv;
}
const satc = (c: V3, s: number): V3 => { const l = luma(c); return [l + (c[0] - l) * s, l + (c[1] - l) * s, l + (c[2] - l) * s]; };

function scurve(x: number, k: number, p: number): number {
  x = clamp(x);
  if (k === 0) return x;
  if (x < p) { const t = x / p; return x - (Math.sin(Math.PI * t) * p * k) / Math.PI; }
  const t = (x - p) / (1 - p);
  return x + (Math.sin(Math.PI * t) * (1 - p) * k) / Math.PI;
}

/** The look itself (no intensity / skin / grain / halation): input RGB 0..1 → output RGB 0..1. */
export function lookCore(cin: readonly number[], s: LookSet): V3 {
  const m = s.mix;
  let c: V3 = [m[0] * cin[0] + m[1] * cin[1] + m[2] * cin[2], m[3] * cin[0] + m[4] * cin[1] + m[5] * cin[2], m[6] * cin[0] + m[7] * cin[1] + m[8] * cin[2]];
  c = [c[0] * s.wb[0], c[1] * s.wb[1], c[2] * s.wb[2]];
  if (s.bleach > 0) {
    const l = luma(c);
    const ov = c.map((a) => (a < 0.5 ? 2 * a * l : 1 - 2 * (1 - a) * (1 - l)));
    c = c.map((a, i) => a + (ov[i] - a) * 0.6 * s.bleach) as V3;
  }
  if (s.mono > 0) { const l = luma(c); c = c.map((a) => a + (l - a) * s.mono) as V3; }
  c = c.map((a, i) => s.black[i] + (s.white[i] - s.black[i]) * Math.pow(clamp(a), s.gamma[i])) as V3;
  if (s.shoulder[1] > 0) {
    const [st, k] = s.shoulder, r = 1 - st;
    c = c.map((a) => { const x = clamp(a), u = Math.max(x - st, 0); return x - (k * u * u) / (2 * r); }) as V3;
  }
  c = c.map((a, i) => scurve(a, s.curve[i], s.pivot)) as V3;
  {
    const l = clamp(luma(c)), ws = (1 - l) * (1 - l), wh = l * l, wm = 1 - ws - wh;
    c = c.map((a, i) => a + ws * s.shadows[i] + wh * s.highs[i] + wm * s.mids[i]) as V3;
  }
  for (const [ctr, w, shift, sm, vm] of s.hue) {
    if (w <= 0) continue;
    const hsv = rgb2hsv(c);
    const wt = hueWeight(hsv[0], ctr, w) * clamp(hsv[1] * 4);
    c = hsv2rgb([hsv[0] + shift * wt, hsv[1] * (1 + (sm - 1) * wt), hsv[2] * (1 + (vm - 1) * wt)]);
  }
  if (s.keep[1] > 0) {
    const hsv = rgb2hsv(c);
    const wt = hueWeight(hsv[0], s.keep[0], s.keep[1]) * clamp((hsv[1] - 0.2) / 0.2);
    c = satc(c, wt);
  }
  c = satc(c, s.sat);
  c = c.map((a, i) => clamp(a * s.mul[i] + s.add[i])) as V3;
  return c;
}

/** Options of a look application (same meaning as the `look` effect params). */
export interface LookApply { intensity?: number; protect?: number }
/**
 * Full look on one pixel without grain/halation: mix(input, look, intensity·(1 − skin·protect)).
 * `protect` defaults to the look's own value.
 */
export function applyLookCpu(rgb: readonly number[], s: LookSet, o: LookApply = {}): V3 {
  const k = clamp(o.intensity ?? 1);
  const cin: V3 = [clamp(rgb[0]), clamp(rgb[1]), clamp(rgb[2])];
  if (k <= 0) return cin;
  const out = lookCore(cin, s);
  const w = k * (1 - skinMask(cin) * clamp(o.protect ?? s.protect));
  return [cin[0] + (out[0] - cin[0]) * w, cin[1] + (out[1] - cin[1]) * w, cin[2] + (out[2] - cin[2]) * w];
}

// ----------------------------------------------------------- CIE Lab / ΔE (for tests and QC)
const srgbToLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** sRGB (0..1) → CIE L*a*b* (D65). */
export function rgbToLab(rgb: readonly number[]): V3 {
  const [r, g, b] = rgb.map(srgbToLin);
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
/** CIE76 ΔE*ab between two sRGB colours. */
export function deltaE(a: readonly number[], b: readonly number[]): number {
  const p = rgbToLab(a), q = rgbToLab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
