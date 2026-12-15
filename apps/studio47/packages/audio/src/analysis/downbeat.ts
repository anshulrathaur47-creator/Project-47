// Downbeats: the beat phase (mod `beatsPerBar`) with the most low-band (< 150 Hz) energy.
import type { Sec } from '@s47/core';
import { bandEnergy, type Spectrogram } from './stft.ts';

export interface DownbeatResult {
  downbeats: Sec[];
  /** Index (0..beatsPerBar-1) of the first downbeat within `beats`. */
  phase: number;
  /** 0..1: how much the winning phase beats the runner-up. */
  confidence: number;
}

export function detectDownbeats(spec: Spectrogram, beats: Sec[], opts: { beatsPerBar?: number; maxHz?: number } = {}): DownbeatResult {
  const per = opts.beatsPerBar ?? 4;
  if (beats.length === 0) return { downbeats: [], phase: 0, confidence: 0 };
  const low = bandEnergy(spec, 20, opts.maxHz ?? 150);
  const ft = spec.hop / spec.sampleRate;
  const win = Math.max(1, Math.round(0.05 / ft));
  const energy = beats.map((t) => {
    const f = Math.round(t / ft);
    let m = 0;
    for (let j = Math.max(0, f - win); j <= Math.min(low.length - 1, f + win); j++) m = Math.max(m, low[j]);
    return Math.sqrt(m);
  });
  const sums = new Array(per).fill(0), counts = new Array(per).fill(0);
  energy.forEach((e, i) => { sums[i % per] += e; counts[i % per]++; });
  const means = sums.map((s, k) => (counts[k] ? s / counts[k] : 0));
  let phase = 0;
  for (let k = 1; k < per; k++) if (means[k] > means[phase]) phase = k;
  const sorted = [...means].sort((a, b) => b - a);
  const confidence = sorted[0] > 0 ? Math.max(0, Math.min(1, (sorted[0] - (sorted[1] ?? 0)) / sorted[0])) : 0;
  const downbeats = beats.filter((_, i) => i % per === phase);
  return { downbeats, phase, confidence };
}
