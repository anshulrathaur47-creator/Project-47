// Camera shutter: two filtered noise clicks ~90 ms apart.
import { type Synth, noise, lowpass, tAxis, jitter } from './dsp.ts';

export function shutter(s: Synth, seed: number): Float32Array {
  const dur = 0.25, gap = 0.09 * jitter(s, seed, 0.25);
  const t = tAxis(s, dur), n = noise(s, dur);
  for (let i = 0; i < n.length; i++) {
    const second = t[i] > gap ? 0.6 * Math.exp(-(t[i] - gap) / 0.012) : 0;
    n[i] *= Math.exp(-t[i] / 0.01) + second;
  }
  return lowpass(s, n, 6000 * jitter(s, seed, 0.2));
}
