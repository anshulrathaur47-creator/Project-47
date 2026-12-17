// Fade and crossfade envelopes for mix voices (BRIEF §1.7: 30 ms fades at every cut).
// Explicit clip fades are linear in gain, exactly as core `segmentGain` evaluates them, so the
// mixer matches the timeline's gain readout. Transition crossfades are equal-power (sin/cos),
// which keeps the perceived level constant across uncorrelated material.
import type { Sec } from '@s47/core';
import type { Envelope } from './envelope.ts';

/** Default auto fade at every cut (s). */
export const AUTO_FADE: Sec = 0.03;

/** Equal-power fade-in curve: x in [0, 1] → sin(x·π/2). */
export const equalPowerIn = (x: number): number => Math.sin((Math.max(0, Math.min(1, x)) * Math.PI) / 2);
/** Equal-power fade-out curve: x in [0, 1] → cos(x·π/2). */
export const equalPowerOut = (x: number): number => Math.cos((Math.max(0, Math.min(1, x)) * Math.PI) / 2);

export interface FadeSpec {
  /** Window the voice sounds in (timeline s). */
  start: Sec; end: Sec;
  /** Linear fade-in from `start` (s). */
  fadeIn?: Sec;
  /** Linear fade-out ending at `end` (s). */
  fadeOut?: Sec;
  /** Equal-power fade-in over [start, start + xfadeIn] (replaces `fadeIn`). */
  xfadeIn?: Sec;
  /** Equal-power fade-out over [end − xfadeOut, end] (replaces `fadeOut`). */
  xfadeOut?: Sec;
  /** Breakpoints per equal-power curve. Default 16. */
  curvePoints?: number;
}

/**
 * Gain envelope (0..1) of fades for one voice. When fade-in and fade-out together exceed the
 * voice length they are scaled down proportionally (a 0.05 s clip with two 30 ms fades gets two
 * 25 ms fades) so a short clip never loses its peak entirely.
 */
export function fadeEnvelope(spec: FadeSpec): Envelope {
  const { start, end } = spec;
  const len = Math.max(0, end - start);
  if (len <= 0) return [[start, 0]];
  const nCurve = Math.max(2, spec.curvePoints ?? 16);
  let fi = Math.max(0, spec.xfadeIn ?? spec.fadeIn ?? 0), fo = Math.max(0, spec.xfadeOut ?? spec.fadeOut ?? 0);
  if (fi + fo > len) { const k = len / (fi + fo); fi *= k; fo *= k; }
  const env: Envelope = [];
  if (fi > 0) {
    if (spec.xfadeIn !== undefined) for (let i = 0; i <= nCurve; i++) env.push([start + (fi * i) / nCurve, equalPowerIn(i / nCurve)]);
    else env.push([start, 0], [start + fi, 1]);
  } else env.push([start, 1]);
  if (fo > 0) {
    const a = end - fo;
    if (spec.xfadeOut !== undefined) for (let i = 0; i <= nCurve; i++) env.push([a + (fo * i) / nCurve, equalPowerOut(i / nCurve)]);
    else env.push([a, 1], [end, 0]);
  } else env.push([end, 1]);
  // merge coincident points (fi + fo == len) keeping order
  const out: Envelope = [];
  for (const p of env) {
    const last = out[out.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 1e-9) { last[1] = Math.min(last[1], p[1]); continue; }
    if (last && p[0] < last[0]) continue;
    out.push([p[0], p[1]]);
  }
  return out;
}
