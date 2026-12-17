// Piecewise-linear gain envelopes in timeline seconds. One representation feeds three renderers:
// WebAudio automation (`linearRampToValueAtTime` per breakpoint, live and offline) and the pure
// PCM mixer (`envelopeAt`), so preview, export and tests hear the same gain curve.
import type { Sec } from '@s47/core';

/** Breakpoints `[t, gain]` sorted by t (linear gain). Empty = unity. Constant beyond both ends. */
export type Envelope = [Sec, number][];

/** Gain at time t (linear interpolation, clamped to the end values; 1 for an empty envelope). */
export function envelopeAt(env: Envelope, t: Sec): number {
  const n = env.length;
  if (n === 0) return 1;
  if (t <= env[0][0]) return env[0][1];
  if (t >= env[n - 1][0]) return env[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (env[m][0] <= t) lo = m; else hi = m; }
  const [t0, g0] = env[lo], [t1, g1] = env[hi];
  return t1 > t0 ? g0 + ((g1 - g0) * (t - t0)) / (t1 - t0) : g1;
}

/** Envelope of a function sampled every `step` seconds over [t0, t1] (both ends included). */
export function sampleEnvelope(fn: (t: Sec) => number, t0: Sec, t1: Sec, step = 0.01): Envelope {
  if (!(t1 > t0)) return [[t0, fn(t0)]];
  const n = Math.max(1, Math.ceil((t1 - t0) / step));
  const out: Envelope = [];
  for (let i = 0; i <= n; i++) { const t = i === n ? t1 : t0 + (i * (t1 - t0)) / n; out.push([t, fn(t)]); }
  return out;
}

/**
 * Drop breakpoints that linear interpolation of their neighbours reproduces within `tol`
 * (linear gain units, default 0.0005 ≈ −66 dB of error). Keeps the first and last point.
 */
export function simplifyEnvelope(env: Envelope, tol = 0.0005): Envelope {
  if (env.length <= 2) return env.slice();
  const out: Envelope = [env[0]];
  let anchor = 0;
  for (let i = 1; i < env.length - 1; i++) {
    // can we skip env[i]? check every point between anchor and i+1 against the chord
    const [ta, ga] = env[anchor], [tb, gb] = env[i + 1];
    let ok = true;
    for (let k = anchor + 1; k <= i; k++) {
      const [tk, gk] = env[k];
      const g = tb > ta ? ga + ((gb - ga) * (tk - ta)) / (tb - ta) : gb;
      if (Math.abs(g - gk) > tol) { ok = false; break; }
    }
    if (!ok) { out.push(env[i]); anchor = i; }
  }
  out.push(env[env.length - 1]);
  return out;
}

/** Pointwise product of envelopes, evaluated at the union of their breakpoints (within [from, to] when given). */
export function multiplyEnvelopes(envs: Envelope[], from?: Sec, to?: Sec): Envelope {
  const list = envs.filter((e) => e.length);
  if (!list.length) return [];
  const times = new Set<number>();
  for (const e of list) for (const [t] of e) if ((from === undefined || t >= from) && (to === undefined || t <= to)) times.add(t);
  if (from !== undefined) times.add(from);
  if (to !== undefined) times.add(to);
  const ts = [...times].sort((a, b) => a - b);
  return simplifyEnvelope(ts.map((t) => [t, list.reduce((g, e) => g * envelopeAt(e, t), 1)] as [Sec, number]), 1e-6);
}

/** Constant envelope. */
export const constantEnvelope = (g: number, t0: Sec = 0): Envelope => [[t0, g]];

/** Scale every gain by k. */
export const scaleEnvelope = (env: Envelope, k: number): Envelope => env.map(([t, g]) => [t, g * k] as [Sec, number]);

/** Minimal shape of an `AudioParam` used for scheduling (real AudioParams satisfy it). */
export interface AudioParamLike {
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  cancelScheduledValues(t: number): unknown;
}

/**
 * Schedule `env` on an AudioParam. Timeline time `t` maps to context time `ctx0 + (t − t0)`.
 * Breakpoints before `fromT` are folded into the starting value at `fromT`.
 */
export function scheduleEnvelope(param: AudioParamLike, env: Envelope, t0: Sec, ctx0: number, fromT: Sec, untilT = Infinity): void {
  const at = (t: Sec) => ctx0 + (t - t0);
  param.cancelScheduledValues(Math.max(0, at(fromT)));
  param.setValueAtTime(envelopeAt(env, fromT), Math.max(0, at(fromT)));
  for (const [t, g] of env) {
    if (t <= fromT) continue;
    if (t > untilT) { param.linearRampToValueAtTime(envelopeAt(env, untilT), at(untilT)); break; }
    param.linearRampToValueAtTime(g, at(t));
  }
}
