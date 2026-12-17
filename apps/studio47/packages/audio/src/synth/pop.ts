// Pop (rising bubble), click and the typing loop built from clicks.
import { type Synth, chirp, decayEnv, noise, tone, mul, add, samples, place, jitter } from './dsp.ts';

export function pop(s: Synth, seed: number): Float32Array {
  const dur = 0.18 * jitter(s, seed, 0.15);
  return mul(chirp(s, 300 * jitter(s, seed, 0.2), 1100 * jitter(s, seed, 0.2), dur), decayEnv(s, dur, 0.035 * jitter(s, seed, 0.2)));
}

export function click(s: Synth, seed: number): Float32Array {
  const dur = 0.12;
  return mul(add(mul(noise(s, dur), decayEnv(s, dur, 0.004)), mul(tone(s, 2200 * jitter(s, seed, 0.15), dur), decayEnv(s, dur, 0.01))), 0.8);
}

/** 3 s of irregular key clicks. */
export function typing(s: Synth, seed: number): Float32Array {
  const out = new Float32Array(samples(s, 3));
  const c = click(s, seed);
  let pos = 0;
  while (pos < out.length - s.sr / 10) {
    place(s, out, c, pos / s.sr, s.range(0.4, 1.0));
    pos += Math.round(s.sr * s.range(0.07, 0.2));
  }
  return out;
}
