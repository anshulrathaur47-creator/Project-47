// Glitch (gated square + noise in random 800-sample blocks) and the rain loop.
import { type Synth, tAxis, lowpass, noise, jitter } from './dsp.ts';

export function glitch(s: Synth, seed: number): Float32Array {
  const dur = 0.6 * jitter(s, seed, 0.2);
  const t = tAxis(s, dur), n = t.length;
  const f = 220 * jitter(s, seed, 0.3);
  const block = Math.max(1, Math.round((800 / 44100) * s.sr));
  const out = new Float32Array(n);
  let blockOn = true;
  for (let i = 0; i < n; i++) {
    if (i % block === 0) blockOn = s.rand() > 0.35;
    const sq = Math.sign(Math.sin(2 * Math.PI * f * t[i])) * 0.4;
    const gate = Math.floor(t[i] * 40) % 3 !== 0 && s.rand() > 0.002 ? 1 : 0;
    out[i] = (sq + s.gauss() * 0.6) * (blockOn ? 1 : 0) * gate;
  }
  return out;
}

/** 12 s of rain: low-passed noise plus sparse droplets. */
export function rainLoop(s: Synth, seed: number): Float32Array {
  const r = noise(s, 12);
  const out = lowpass(s, r, 5000 * jitter(s, seed, 0.2));
  for (let i = 0; i < out.length; i++) {
    out[i] *= 0.5;
    if (s.rand() > 0.9993) out[i] += s.gauss() * 3;
  }
  return out;
}
