import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeWav } from '../src/io/wav.ts';
import type { PcmAudio } from '../src/types.ts';

export const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '../../../fixtures');
export const readFixtureWav = (name: string): PcmAudio => decodeWav(readFileSync(join(FIXTURES, name)));
export const readFixtureJson = <T = any>(name: string): T => JSON.parse(readFileSync(join(FIXTURES, name), 'utf-8'));

export function sine(freq: number, dur: number, sr: number, amp = 1): Float32Array {
  const n = Math.round(dur * sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return x;
}

/** Beat F-measure with a ± tolerance window (each reference matched at most once). */
export function beatF1(est: number[], ref: number[], tol = 0.07): { f1: number; precision: number; recall: number } {
  const used = new Set<number>();
  let tp = 0;
  for (const e of est) {
    let best = -1, bd = Infinity;
    ref.forEach((r, i) => { const d = Math.abs(r - e); if (!used.has(i) && d <= tol && d < bd) { bd = d; best = i; } });
    if (best >= 0) { used.add(best); tp++; }
  }
  const precision = est.length ? tp / est.length : 0, recall = ref.length ? tp / ref.length : 0;
  return { f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, precision, recall };
}

/** RMS in dB of x over [t0, t1) seconds. */
export function rmsDb(x: Float32Array, sr: number, t0: number, t1: number): number {
  let s = 0, n = 0;
  for (let i = Math.round(t0 * sr); i < Math.min(x.length, Math.round(t1 * sr)); i++) { s += x[i] * x[i]; n++; }
  return 10 * Math.log10(s / Math.max(1, n) + 1e-30);
}
