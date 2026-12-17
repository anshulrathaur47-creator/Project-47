// Whooshes, whip-pan, reverse swoosh and the wind loop (make_sfx.py ports).
import { type Synth, noise, env, sweepFilter, lowpass, mul, concat, reverse, jitter, tAxis } from './dsp.ts';

/** Band-swept noise burst (make_sfx `whoosh`). */
export function whoosh(s: Synth, dur = 0.6, f0 = 300, f1 = 6000): Float32Array {
  const n = noise(s, dur);
  return mul(sweepFilter(s, n, f0, f1), env(n.length, 0.55, 0.45, 1.6));
}

export const whooshSoft = (s: Synth, seed: number) => whoosh(s, 0.8 * jitter(s, seed, 0.2), 200 * jitter(s, seed, 0.25), 3000 * jitter(s, seed, 0.25));
export const whooshFast = (s: Synth, seed: number) => whoosh(s, 0.35 * jitter(s, seed, 0.2), 400 * jitter(s, seed, 0.25), 8000 * jitter(s, seed, 0.2));
export const whooshDeep = (s: Synth, seed: number) => mul(lowpass(s, whoosh(s, 1.0 * jitter(s, seed, 0.2), 80 * jitter(s, seed, 0.2), 1200 * jitter(s, seed, 0.2)), 1500), 1.5);
export const swooshReverse = (s: Synth, seed: number) => reverse(whoosh(s, 0.6 * jitter(s, seed, 0.2), 6000 * jitter(s, seed, 0.2), 300 * jitter(s, seed, 0.25)));

/** Two quick whooshes stacked (the second at half length, 0.6 gain). */
export function whipPan(s: Synth, seed: number): Float32Array {
  const w = whoosh(s, 0.3 * jitter(s, seed, 0.2), 600 * jitter(s, seed, 0.2), 9000 * jitter(s, seed, 0.15));
  return concat(w, mul(w.subarray(0, w.length >> 1), 0.6));
}

/** Slowly breathing filtered noise, 12 s, loopable bed. */
export function windLoop(s: Synth, seed: number): Float32Array {
  const dur = 12, rate = 0.15 * jitter(s, seed, 0.3);
  const t = tAxis(s, dur);
  const w = sweepFilter(s, noise(s, dur), 150 * jitter(s, seed, 0.2), 900 * jitter(s, seed, 0.2));
  for (let i = 0; i < w.length; i++) w[i] *= 0.6 + 0.4 * Math.sin(2 * Math.PI * rate * t[i]);
  return w;
}
