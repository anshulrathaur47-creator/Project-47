// Heartbeat (lub-dub ×4) and heart-break (crack + falling groan).
import { type Synth, tone, decayEnv, mul, samples, place, noise, lowpass, chirp, add, jitter } from './dsp.ts';

export function heartbeat(s: Synth, seed: number): Float32Array {
  const period = 0.9 * jitter(s, seed, 0.2);
  const f = 55 * jitter(s, seed, 0.15);
  const thump = mul(tone(s, f, 0.25), decayEnv(s, 0.25, 0.06));
  const out = new Float32Array(samples(s, period * 4));
  for (let k = 0; k < 4; k++) {
    place(s, out, thump, k * period);
    place(s, out, thump, k * period + 0.28, 0.7);
  }
  return out;
}

export function heartBreak(s: Synth, seed: number): Float32Array {
  const dur = 1.2;
  const crack = mul(mul(noise(s, dur), decayEnv(s, dur, 0.03)), 1.2);
  const groan = mul(mul(chirp(s, 220 * jitter(s, seed, 0.15), 90 * jitter(s, seed, 0.15), dur), decayEnv(s, dur, 0.5)), 0.5);
  return add(lowpass(s, crack, 4000), groan);
}
