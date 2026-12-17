// Ding (E6 bell with reverb) and sparkle (five quick bell notes).
import { type Synth, tone, reverb, samples, place, jitter } from './dsp.ts';

export function ding(s: Synth, seed: number): Float32Array {
  const f = 1318.5 * (seed === 0 ? 1 : Math.pow(2, Math.round(s.range(-3, 3)) / 12));
  return reverb(s, tone(s, f, 1.6, [1, 0.4, 0.15], 0.45 * jitter(s, seed, 0.2)), 0.35);
}

export function sparkle(s: Synth, seed: number): Float32Array {
  const out = new Float32Array(samples(s, 1.4));
  const notes = [1568, 2093, 2637, 3136, 2349];
  const order = [...notes];
  if (seed !== 0) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(s.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const step = 0.09 * jitter(s, seed, 0.25);
  order.forEach((f, k) => place(s, out, tone(s, f, 0.6, [1, 0.3], 0.12), step * k, 0.9 - 0.1 * k));
  return reverb(s, out, 0.4);
}
