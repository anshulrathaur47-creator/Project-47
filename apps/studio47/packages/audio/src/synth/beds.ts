// Music beds by mood and BPM (ports of make_sfx.py `music_library`): sad piano, lofi chill and
// masti upbeat, with seeded variations (key transposition, progression rotation, humanised timing).
import { type Synth, tone, env, lowpass, noise, chirp, decayEnv, mul, add, samples, place, reverb, haasStereo, norm, createSynth } from './dsp.ts';
import type { PcmAudio } from '../types.ts';

export type BedMood = 'sad' | 'chill' | 'upbeat';

export interface BedOptions {
  mood: BedMood | string;
  /** Tempo. Defaults: sad 70, chill 82, upbeat 120. */
  bpm?: number;
  /** Number of 4/4 bars. Default: enough for `duration`, else 8 (sad/chill) or 12 (upbeat). */
  bars?: number;
  /** Desired length (s); rounded up to whole bars. */
  duration?: number;
  seed?: number;
  sampleRate?: number;
  /** Stereo width of the Haas widening (0..1). Default 0.6. */
  width?: number;
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Frequency of a note name in an octave (A4 = 440 Hz), transposed by `semi` semitones. */
export function noteFreq(name: string, octave: number, semi = 0): number {
  const i = NOTES.indexOf(name);
  if (i < 0) throw new Error(`unknown note ${name}`);
  return 440 * Math.pow(2, (i - 9 + semi) / 12) * Math.pow(2, octave - 4);
}

function piano(s: Synth, f: number, dur: number): Float32Array {
  const x = tone(s, f, dur, [1, 0.5, 0.25, 0.12, 0.06], dur * 0.35);
  return mul(x, env(x.length, 0.004, 0.2, 1));
}

function pad(s: Synth, f: number, dur: number): Float32Array {
  const n = samples(s, dur), out = new Float32Array(n);
  const parts = [1, 1.003, 2, 0.997].map((m) => ({ m, ph: s.range(0, 6) }));
  for (let i = 0; i < n; i++) {
    const t = i / s.sr;
    let v = 0;
    for (const { m, ph } of parts) v += Math.sin(2 * Math.PI * f * m * t + ph) / m;
    out[i] = v;
  }
  return mul(lowpass(s, out, 1800), env(n, 0.3, 0.3, 1));
}

function drums(s: Synth, bpm: number, bars: number, style: 'masti' | 'lofi'): Float32Array {
  const beat = 60 / bpm;
  const tr = new Float32Array(samples(s, beat * 4 * bars + 1));
  const kick = mul(chirp(s, 140, 45, 0.4), decayEnv(s, 0.4, 0.11));
  const snare = add(mul(lowpass(s, noise(s, 0.25), 6000), decayEnv(s, 0.25, 0.06)), mul(tone(s, 190, 0.25), decayEnv(s, 0.25, 0.04)));
  const hn = noise(s, 0.06), hlp = lowpass(s, hn, 7000);
  const hat = new Float32Array(hn.length);
  for (let i = 0; i < hn.length; i++) hat[i] = (hn[i] - hlp[i]) * Math.exp(-(i / s.sr) / 0.015);
  const swing = () => s.range(-0.004, 0.004);
  for (let b = 0; b < bars * 4; b++) {
    const at = b * beat;
    if (style === 'masti') {
      place(s, tr, kick, at);
      if (b % 2 === 1) place(s, tr, snare, at, 0.7);
      place(s, tr, hat, at + beat / 2 + swing(), 0.5);
    } else {
      if (b % 4 === 0 || b % 4 === 2 || (b % 4 === 3 && b % 8 === 7)) place(s, tr, kick, at + (b % 4 === 2 ? 0.02 : 0), 0.8);
      if (b % 2 === 1) place(s, tr, snare, at + 0.015, 0.45);
      place(s, tr, hat, at, 0.25);
      place(s, tr, hat, at + beat / 2 + 0.03 + swing(), 0.18);
    }
  }
  return tr;
}

const rotate = <T>(a: T[], k: number) => a.map((_, i) => a[(i + k) % a.length]);

/** Generate a stereo music bed. Deterministic per (mood, bpm, bars, seed, sampleRate). */
export function synthBed(opts: BedOptions): PcmAudio {
  const seed = opts.seed ?? 0, sr = opts.sampleRate ?? 48000;
  const s = createSynth(`bed:${opts.mood}:${seed}`, sr);
  const mood: BedMood = opts.mood === 'sad' || opts.mood === 'emotional' || opts.mood === 'dard' ? 'sad'
    : opts.mood === 'upbeat' || opts.mood === 'masti' || opts.mood === 'happy' || opts.mood === 'energetic' ? 'upbeat' : 'chill';
  const bpm = opts.bpm ?? (mood === 'sad' ? 70 : mood === 'chill' ? 82 : 120);
  const beat = 60 / bpm;
  const bars = opts.bars ?? (opts.duration ? Math.max(1, Math.ceil(opts.duration / (beat * 4))) : mood === 'upbeat' ? 12 : 8);
  const semi = seed === 0 ? 0 : Math.round(s.range(-5, 5));
  const rot = seed === 0 ? 0 : Math.floor(s.range(0, 4));
  let mono: Float32Array;
  if (mood === 'sad') {
    // Am – F – C – G, slow arpeggios over a soft pad
    const prog = rotate([['A', 'C', 'E'], ['F', 'A', 'C'], ['C', 'E', 'G'], ['G', 'B', 'D']], rot);
    const tr = new Float32Array(samples(s, beat * 4 * bars + 3));
    for (let bar = 0; bar < bars; bar++) {
      const chord = prog[bar % 4];
      place(s, tr, pad(s, noteFreq(chord[0], 3, semi), beat * 4), bar * 4 * beat, 0.25);
      [0, 1, 2, 1, 0, 2, 1, 2].forEach((st, k) => {
        const octave = (st ? 4 : 3) + (k >= 4 ? 1 : 0);
        place(s, tr, piano(s, noteFreq(chord[st], octave, semi), beat * 1.6), (bar * 4 + k * 0.5) * beat, 0.5);
      });
    }
    mono = reverb(s, tr, 0.45, undefined, 0.6);
  } else if (mood === 'chill') {
    // Dm7 – G7 – Cmaj7 – Am7 with lazy drums
    const prog = rotate([['D', 'F', 'A', 'C'], ['G', 'B', 'D', 'F'], ['C', 'E', 'G', 'B'], ['A', 'C', 'E', 'G']], rot);
    const tr = mul(drums(s, bpm, bars, 'lofi'), 0.8);
    for (let bar = 0; bar < bars; bar++) {
      const chord = prog[bar % 4];
      chord.forEach((n, k) => place(s, tr, piano(s, noteFreq(n, k ? 4 : 3, semi), beat * 3.5), bar * 4 * beat + k * 0.02, 0.28));
      place(s, tr, tone(s, noteFreq(chord[0], 2, semi), beat * 3, [1, 0.3], 0.8), bar * 4 * beat, 0.4);
    }
    mono = lowpass(s, reverb(s, tr, 0.25), 6500);
  } else {
    // C – G – Am – F, four on the floor, plucky bass and chords
    const prog = rotate([['C', 'E', 'G'], ['G', 'B', 'D'], ['A', 'C', 'E'], ['F', 'A', 'C']], rot);
    const tr = drums(s, bpm, bars, 'masti');
    for (let bar = 0; bar < bars; bar++) {
      const chord = prog[bar % 4];
      for (let b = 0; b < 4; b++) {
        const at = (bar * 4 + b + 0.5) * beat;
        place(s, tr, tone(s, noteFreq(chord[0], 2, semi), beat * 0.45, [1, 0.5, 0.2], 0.12), at, 0.55);
        for (const n of chord) place(s, tr, tone(s, noteFreq(n, 4, semi), beat * 0.3, [1, 0.6, 0.3], 0.08), at, 0.18);
      }
    }
    mono = reverb(s, tr, 0.15);
  }
  if (opts.duration) mono = mono.subarray(0, Math.min(mono.length, samples(s, opts.duration))).slice();
  norm(mono, 0.9);
  // short fade-out so the bed ends without a click
  const fade = Math.min(mono.length, Math.round(0.05 * sr));
  for (let i = 0; i < fade; i++) mono[mono.length - 1 - i] *= i / fade;
  const [l, r] = haasStereo(s, mono, opts.width ?? 0.6);
  return { sampleRate: sr, channels: [l, r] };
}
