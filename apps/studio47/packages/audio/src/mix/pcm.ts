// Pure-JS renderer for a MixPlan (no WebAudio): used by Node tests, workers without
// OfflineAudioContext and as a reference for the WebAudio graph. Sources are read with cubic
// Hermite interpolation at `rate · srcRate / outRate` (varispeed, pitch follows speed like
// AudioBufferSourceNode.playbackRate); mono sources go to both channels; pan is equal-power
// (StereoPannerNode law).
import type { Sec } from '@s47/core';
import { dbToGain } from '../dsp/util.ts';
import { hermiteAt } from '../dsp/resample.ts';
import type { PcmAudio } from '../types.ts';
import type { MixPlan, MixVoice } from './plan.ts';

export interface PcmMixOptions {
  sampleRate?: number;
  /** Output channels (1 or 2). Default 2. */
  channels?: 1 | 2;
  /** Also return one stem per track id (before the master sum). */
  stems?: boolean;
}

export interface PcmMixResult {
  mix: PcmAudio;
  stems?: Record<string, PcmAudio>;
  /** Voices whose source was missing (skipped). */
  missing: string[];
}

/** Equal-power pan gains [L, R] for a mono source, as StereoPannerNode computes them. */
export function panGainsMono(pan: number): [number, number] {
  const x = (Math.max(-1, Math.min(1, pan)) + 1) / 2;
  return [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
}

/** Render `plan` from decoded sources (keyed like `MixVoice.key`). */
export function renderPlanPcm(plan: MixPlan, sources: Map<string, PcmAudio> | Record<string, PcmAudio>, opts: PcmMixOptions = {}): PcmMixResult {
  const sr = opts.sampleRate ?? 48000, nch = opts.channels ?? 2;
  const [r0, r1] = plan.range;
  const len = Math.max(0, Math.round((r1 - r0) * sr));
  const get = (k: string) => (sources instanceof Map ? sources.get(k) : sources[k]);
  const mix: PcmAudio = { sampleRate: sr, channels: Array.from({ length: nch }, () => new Float32Array(len)) };
  const stems: Record<string, PcmAudio> = {};
  const missing: string[] = [];
  const trackGain = new Map(plan.tracks.map((t) => [t.id, t.audible ? dbToGain(t.gainDb) : 0]));
  const trackPan = new Map(plan.tracks.map((t) => [t.id, t.pan]));
  for (const v of plan.voices) {
    const src = get(v.key);
    if (!src) { missing.push(v.key); continue; }
    const tg = trackGain.get(v.trackId) ?? 1;
    if (tg === 0) continue;
    let out = mix.channels;
    if (opts.stems) {
      stems[v.trackId] ??= { sampleRate: sr, channels: Array.from({ length: nch }, () => new Float32Array(len)) };
      out = stems[v.trackId].channels;
    }
    renderVoice(v, src, out, sr, r0, tg, Math.max(-1, Math.min(1, (trackPan.get(v.trackId) ?? 0) + v.pan)));
  }
  if (opts.stems) for (const s of Object.values(stems)) s.channels.forEach((ch, c) => { const m = mix.channels[c]; for (let i = 0; i < len; i++) m[i] += ch[i]; });
  return { mix, stems: opts.stems ? stems : undefined, missing };
}

/**
 * Mix one voice into `out`. `pan` is the voice's effective pan (clip pan + track pan, clamped),
 * applied with StereoPannerNode's laws exactly as the WebAudio graph's single per-voice panner.
 */
function renderVoice(v: MixVoice, src: PcmAudio, out: Float32Array[], sr: number, r0: Sec, gain: number, pan: number): void {
  const len = out[0].length;
  const i0 = Math.max(0, Math.ceil((v.start - r0) * sr - 1e-9));
  const i1 = Math.min(len, Math.ceil((v.end - r0) * sr - 1e-9));
  if (i1 <= i0) return;
  const srcSr = src.sampleRate, srcLen = src.channels[0].length;
  const dir = v.reverse ? -1 : 1;
  const stereoSrc = src.channels.length >= 2;
  const [pl, pr] = pan !== 0 && !stereoSrc ? panGainsMono(pan) : [1, 1];
  const [a, b, c2, d] = stereoPanMatrix(pan);
  const put = (l: number, r: number, i: number) => { out[0][i] += l; out[1][i] += r; };
  // envelope walk
  const env = v.envelope;
  let k = 0;
  for (let i = i0; i < i1; i++) {
    const t = r0 + i / sr;
    const srcT = v.srcAt + dir * (t - v.start) * v.rate;
    const pos = srcT * srcSr;
    if (pos < -1 || pos > srcLen) continue;
    // gain at t (monotonic pointer)
    let g: number;
    if (!env.length) g = 1;
    else if (t <= env[0][0]) g = env[0][1];
    else {
      while (k + 1 < env.length && env[k + 1][0] <= t) k++;
      if (k + 1 >= env.length) g = env[env.length - 1][1];
      else { const [ta, ga] = env[k], [tb, gb] = env[k + 1]; g = tb > ta ? ga + ((gb - ga) * (t - ta)) / (tb - ta) : gb; }
    }
    g *= gain;
    if (g === 0) continue;
    if (out.length === 1) {
      let s = 0;
      for (const ch of src.channels) s += hermiteAt(ch, pos);
      out[0][i] += (s / src.channels.length) * g;
    } else if (stereoSrc) {
      const l = hermiteAt(src.channels[0], pos), r = hermiteAt(src.channels[1], pos);
      if (pan === 0) put(l * g, r * g, i);
      else put((l * a + r * b) * g, (l * c2 + r * d) * g, i); // StereoPannerNode stereo law
    } else {
      const m = hermiteAt(src.channels[0], pos) * g;
      put(m * pl, m * pr, i);
    }
  }
}

/** StereoPannerNode's stereo-input law as a 2×2 matrix [LL, RL, LR, RR] (out = M · in). */
export function stereoPanMatrix(pan: number): [number, number, number, number] {
  const p = Math.max(-1, Math.min(1, pan));
  const x = p <= 0 ? p + 1 : p;
  const gL = Math.cos((x * Math.PI) / 2), gR = Math.sin((x * Math.PI) / 2);
  return p <= 0 ? [1, gL, 0, gR] : [gL, 0, gR, 1];
}
