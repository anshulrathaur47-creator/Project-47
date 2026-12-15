// Keyframed parameter resolution, value lerping (numbers, #hex colours, Rect, arrays, objects)
// and immutable path helpers used by keyframe commands.
import type { Keyframe, Param, Sec, Easing } from './model.ts';
import { easingFn } from './time.ts';

/** Keyframe time tolerance: two keyframes closer than this are "the same" keyframe. */
export const KF_EPS = 1e-4;

export type Keyframed<T> = { kf: Keyframe<T>[] };

/** True if a param holds keyframes (`{ kf: [...] }`). */
export function isKeyframed<T = unknown>(p: unknown): p is Keyframed<T> {
  return !!p && typeof p === 'object' && !Array.isArray(p) && Array.isArray((p as { kf?: unknown }).kf)
    && Object.keys(p as object).length === 1;
}

// ---------------------------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------------------------

const HEX_RE = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
export function isHexColor(v: unknown): v is string { return typeof v === 'string' && HEX_RE.test(v); }
/** Parse #rgb, #rgba, #rrggbb or #rrggbbaa into [r, g, b, a] with r,g,b in 0..255 and a in 0..1. */
export function parseHex(hex: string): [number, number, number, number] {
  const m = HEX_RE.exec(hex);
  if (!m) throw new Error(`invalid hex colour: ${hex}`);
  let h = m[1];
  if (h.length <= 4) h = [...h].map((c) => c + c).join('');
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}
/** Format [r,g,b,a] as #rrggbb (alpha 1) or #rrggbbaa. */
export function toHex([r, g, b, a = 1]: readonly number[]): `#${string}` {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}${a >= 1 ? '' : c(a * 255)}`;
}
/** Linear blend of two hex colours in sRGB space. */
export function lerpColor(a: string, b: string, t: number): `#${string}` {
  const A = parseHex(a), B = parseHex(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}

// ---------------------------------------------------------------------------------------------
// Generic lerp
// ---------------------------------------------------------------------------------------------

/**
 * Interpolate two values of the same shape:
 * - numbers: linear; - #hex strings: per channel; - arrays: element-wise;
 * - plain objects (Rect, {x,y} ...): per key; - anything else (strings, booleans): steps to `b` at t >= 1.
 */
export function lerpValue<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * t) as T;
  if (isHexColor(a) && isHexColor(b)) return lerpColor(a, b, t) as T;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => lerpValue(v, b[i], t)) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(a as object)) {
      const bv = (b as Record<string, unknown>)[k];
      out[k] = bv === undefined ? (a as Record<string, unknown>)[k] : lerpValue((a as Record<string, unknown>)[k], bv, t);
    }
    for (const k of Object.keys(b as object)) if (!(k in out)) out[k] = (b as Record<string, unknown>)[k];
    return out as T;
  }
  return (t >= 1 ? b : a);
}

/** Sort keyframes by time (stable) and return a new array. */
export function sortKeyframes<T>(kf: readonly Keyframe<T>[]): Keyframe<T>[] {
  return [...kf].sort((x, y) => x.t - y.t);
}

/**
 * Resolve a `Param<T>` at clip-local time `localT`.
 * - A static value is returned as is.
 * - Before the first keyframe → first value; after the last → last value.
 * - Between keyframe i and i+1 the **ease of keyframe i** shapes the segment ("how we leave this
 *   keyframe"). `hold` keeps value i until keyframe i+1 is reached.
 * - Numbers, #hex colours, Rects, arrays and objects interpolate (see {@link lerpValue}).
 */
export function resolveParam<T>(param: Param<T>, localT: Sec): T;
export function resolveParam<T>(param: Param<T> | undefined, localT: Sec, fallback: T): T;
export function resolveParam<T>(param: Param<T> | undefined, localT: Sec, fallback?: T): T {
  if (param === undefined) return fallback as T;
  if (!isKeyframed<T>(param)) return param as T;
  const kf = param.kf;
  if (kf.length === 0) return fallback as T;
  if (kf.length === 1 || localT <= kf[0].t) return kf[0].v;
  const last = kf[kf.length - 1];
  if (localT >= last.t) return last.v;
  // Binary search for the segment (keyframes are kept sorted by commands; sort defensively if not).
  const arr = isSorted(kf) ? kf : sortKeyframes(kf);
  let lo = 0, hi = arr.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (arr[mid].t <= localT) lo = mid; else hi = mid; }
  const k0 = arr[lo], k1 = arr[hi];
  const span = k1.t - k0.t;
  if (span <= 0) return k1.v;
  const x = (localT - k0.t) / span;
  const e = easingFn(k0.ease as Easing)(x);
  return lerpValue(k0.v, k1.v, e);
}
function isSorted<T>(kf: readonly Keyframe<T>[]): boolean {
  for (let i = 1; i < kf.length; i++) if (kf[i].t < kf[i - 1].t) return false;
  return true;
}

/** Resolve every Param inside a props record (one level deep) at `localT`. */
export function resolveProps(props: Record<string, unknown> | undefined, localT: Sec): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!props) return out;
  for (const k of Object.keys(props)) out[k] = resolveParam(props[k] as Param<unknown>, localT);
  return out;
}

/**
 * Split a param at clip-local time `at` into the param for the left part (0..at) and the right part
 * (re-based so `at` becomes 0). Keyframed params get boundary keyframes holding the resolved value
 * so the animation is continuous across the split.
 */
export function splitParam<T>(p: Param<T>, at: Sec): [Param<T>, Param<T>] {
  if (!isKeyframed<T>(p)) return [p, p];
  const kf = sortKeyframes(p.kf);
  const vAt = resolveParam(p, at);
  const segEase = easeAt(kf, at);
  const left = kf.filter((k) => k.t < at - KF_EPS);
  if (left.length < kf.length) left.push({ t: at, v: vAt, ease: segEase });
  const right = kf.filter((k) => k.t > at + KF_EPS).map((k) => ({ ...k, t: k.t - at }));
  const exact = kf.find((k) => Math.abs(k.t - at) <= KF_EPS);
  if (right.length < kf.length) right.unshift({ t: 0, v: vAt, ease: exact ? exact.ease : segEase });
  return [{ kf: left }, { kf: right }];
}
function easeAt<T>(kf: Keyframe<T>[], at: Sec): Easing {
  let e: Easing = 'linear';
  for (const k of kf) if (k.t <= at) e = k.ease;
  return e;
}
/** Shift all keyframe times by `delta` (used when trimming the in-edge). Static params are unchanged. */
export function shiftParam<T>(p: Param<T>, delta: Sec): Param<T> {
  if (!isKeyframed<T>(p)) return p;
  return { kf: p.kf.map((k) => ({ ...k, t: k.t + delta })) };
}
/** Keep keyframes inside [0, duration] (plus boundary keys so values at the edges are unchanged). */
export function trimParam<T>(p: Param<T>, start: Sec, duration: Sec): Param<T> {
  if (!isKeyframed<T>(p)) return p;
  let q: Param<T> = p;
  if (start > 0) q = splitParam(q, start)[1];
  else if (start < 0) q = shiftParam(q, -start);
  if (isKeyframed<T>(q) && q.kf.some((k) => k.t > duration + KF_EPS)) q = splitParam(q, duration)[0];
  return q;
}
/** Scale keyframe times (used by speed changes that keep the source range). */
export function scaleParamTime<T>(p: Param<T>, factor: number): Param<T> {
  if (!isKeyframed<T>(p)) return p;
  return { kf: p.kf.map((k) => ({ ...k, t: k.t * factor })) };
}
/** Apply `fn` to every Param-like leaf the clip holds (transform, opacity, gainDb, crop, effects, element props). */
export function mapClipParams<C extends Record<string, unknown>>(clip: C, fn: (p: Param<unknown>) => Param<unknown>): C {
  const out: Record<string, unknown> = { ...clip };
  if (clip.transform) {
    const tr: Record<string, unknown> = { ...(clip.transform as object) };
    for (const k of Object.keys(tr)) if (k !== 'anchorX' && k !== 'anchorY') tr[k] = fn(tr[k] as Param<unknown>);
    out.transform = tr;
  }
  for (const k of ['opacity', 'gainDb', 'crop'] as const) if (clip[k] !== undefined) out[k] = fn(clip[k] as Param<unknown>);
  if (Array.isArray(clip.effects)) {
    out.effects = (clip.effects as { params: Record<string, unknown> }[]).map((e) => ({
      ...e, params: Object.fromEntries(Object.entries(e.params).map(([k, v]) => [k, fn(v as Param<unknown>)])),
    }));
  }
  if ((clip as { type?: string }).type === 'element' && clip.props) {
    out.props = Object.fromEntries(Object.entries(clip.props as object).map(([k, v]) => [k, fn(v as Param<unknown>)]));
  }
  return out as C;
}

// ---------------------------------------------------------------------------------------------
// Param paths
// ---------------------------------------------------------------------------------------------

/**
 * Parse a param path like `transform.scale`, `opacity`, `effects.<effectInstanceId>.params.amount`
 * or `props.color`. In `effects.<id>` the id selects the effect instance by id (an index also works).
 */
export function parsePath(path: string): string[] {
  const parts = path.split('.').filter(Boolean);
  if (!parts.length) throw new Error('empty param path');
  return parts;
}
function step(container: unknown, key: string): { kind: 'array'; index: number } | { kind: 'object'; key: string } {
  if (Array.isArray(container)) {
    const byId = container.findIndex((x) => x && typeof x === 'object' && (x as { id?: string }).id === key);
    const idx = byId >= 0 ? byId : /^\d+$/.test(key) ? Number(key) : -1;
    if (idx < 0 || idx >= container.length) throw new Error(`path segment not found: ${key}`);
    return { kind: 'array', index: idx };
  }
  return { kind: 'object', key };
}
/** Read the value at a param path (undefined if missing). */
export function getAtPath(obj: unknown, path: string | string[]): unknown {
  const parts = typeof path === 'string' ? parsePath(path) : path;
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    try {
      const s = step(cur, p);
      cur = s.kind === 'array' ? (cur as unknown[])[s.index] : (cur as Record<string, unknown>)[s.key];
    } catch { return undefined; }
  }
  return cur;
}
/** Immutably set a value at a param path; missing intermediate objects are created. */
export function setAtPath<T>(obj: T, path: string | string[], value: unknown): T {
  const parts = typeof path === 'string' ? parsePath(path) : path;
  const rec = (cur: unknown, i: number): unknown => {
    if (i === parts.length) return value;
    const base = cur === undefined || cur === null ? {} : cur;
    if (typeof base !== 'object') throw new Error(`cannot set ${parts.join('.')}: ${parts.slice(0, i).join('.')} is not an object`);
    const s = step(base, parts[i]);
    if (s.kind === 'array') {
      const arr = [...(base as unknown[])];
      arr[s.index] = rec(arr[s.index], i + 1);
      return arr;
    }
    return { ...(base as object), [s.key]: rec((base as Record<string, unknown>)[s.key], i + 1) };
  };
  return rec(obj, 0) as T;
}

/** Add (or replace at the same time) a keyframe; a static param becomes keyframed. */
export function addKeyframe<T>(p: Param<T> | undefined, k: Keyframe<T>): Param<T> {
  const kf = isKeyframed<T>(p) ? p.kf.filter((x) => Math.abs(x.t - k.t) > KF_EPS) : [];
  kf.push(k);
  return { kf: sortKeyframes(kf) };
}
/** Remove the keyframe at time `t`. When one keyframe remains the param stays keyframed (single key). */
export function removeKeyframe<T>(p: Param<T>, t: Sec): Param<T> {
  if (!isKeyframed<T>(p)) return p;
  return { kf: p.kf.filter((x) => Math.abs(x.t - t) > KF_EPS) };
}
