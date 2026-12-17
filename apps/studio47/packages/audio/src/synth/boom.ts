// Impacts: boom-hit (sub chirp + click) and punch-hit (kick + noise snap).
import { type Synth, chirp, decayEnv, noise, lowpass, mul, add, jitter } from './dsp.ts';

export function boom(s: Synth, seed: number): Float32Array {
  const dur = 1.6 * jitter(s, seed, 0.15);
  const sub = mul(chirp(s, 120 * jitter(s, seed, 0.15), 35 * jitter(s, seed, 0.15), dur), decayEnv(s, dur, 0.45 * jitter(s, seed, 0.2)));
  const click = mul(noise(s, dur), decayEnv(s, dur, 0.015));
  return add(mul(sub, 1.2), mul(lowpass(s, click, 3000), 0.6));
}

export function punch(s: Synth, seed: number): Float32Array {
  const dur = 0.5;
  const kick = mul(chirp(s, 160 * jitter(s, seed, 0.15), 45 * jitter(s, seed, 0.15), dur), decayEnv(s, dur, 0.12 * jitter(s, seed, 0.2)));
  return add(kick, mul(mul(noise(s, dur), decayEnv(s, dur, 0.02)), 0.4));
}
