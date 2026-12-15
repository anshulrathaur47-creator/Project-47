// Riser (rising noise + rising tone) and downlifter (the riser reversed with a fast attack).
import { type Synth, noise, sweepFilter, env, reverse, mul, jitter, samples } from './dsp.ts';

export function riser(s: Synth, seed: number, dur = 2.5): Float32Array {
  dur *= jitter(s, seed, 0.2);
  const f1 = 9000 * jitter(s, seed, 0.15), p0 = 150 * jitter(s, seed, 0.2), p1 = 1200 * jitter(s, seed, 0.2);
  const n = samples(s, dur);
  const rise = sweepFilter(s, noise(s, dur), 200, f1);
  const out = new Float32Array(n);
  const ratio = Math.pow(p1 / p0, 1 / Math.max(1, n - 1));
  let f = p0, ph = 0;
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? i / (n - 1) : 1;
    ph += (2 * Math.PI * f) / s.sr; f *= ratio;
    out[i] = rise[i] * x * x + Math.sin(ph) * Math.pow(0.6 * x, 3);
  }
  return out;
}

export function downlifter(s: Synth, seed: number): Float32Array {
  const r = reverse(riser(s, seed));
  return mul(r, env(r.length, 0.02, 0.6));
}
