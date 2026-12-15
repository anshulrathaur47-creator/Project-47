// Procedural SFX catalogue: deterministic per (id, seed, sampleRate).
import type { PcmAudio } from '../types.ts';
import { createSynth, norm, type Synth } from './dsp.ts';
import { whooshSoft, whooshFast, whooshDeep, swooshReverse, whipPan, windLoop } from './whoosh.ts';
import { riser, downlifter } from './riser.ts';
import { boom, punch } from './boom.ts';
import { pop, click, typing } from './pop.ts';
import { ding, sparkle } from './ding.ts';
import { shutter } from './shutter.ts';
import { heartbeat, heartBreak } from './heartbeat.ts';
import { glitch, rainLoop } from './glitch.ts';

export interface SynthSfxDef {
  id: string;
  name: string;
  category: 'transition' | 'impact' | 'accent' | 'riser' | 'emotion' | 'ui' | 'ambience';
  tags: string[];
  loop?: boolean;
  make(s: Synth, seed: number): Float32Array;
}

/** Every synthesizable SFX. Ids match the bundled CC0 files made by make_sfx.py. */
export const SYNTH_SFX: readonly SynthSfxDef[] = [
  { id: 'whoosh-soft', name: 'Whoosh soft', category: 'transition', tags: ['whoosh', 'soft', 'swish', 'transition', 'push', 'swipe'], make: whooshSoft },
  { id: 'whoosh-fast', name: 'Whoosh fast', category: 'transition', tags: ['whoosh', 'fast', 'quick', 'transition', 'cube', 'zoom'], make: whooshFast },
  { id: 'whoosh-deep', name: 'Whoosh deep', category: 'transition', tags: ['whoosh', 'deep', 'bass', 'transition', 'zoom'], make: whooshDeep },
  { id: 'swoosh-reverse', name: 'Swoosh reverse', category: 'transition', tags: ['swoosh', 'reverse', 'whoosh', 'transition', 'light-leak'], make: swooshReverse },
  { id: 'whip-pan', name: 'Whip pan', category: 'transition', tags: ['whip', 'pan', 'whoosh', 'transition', 'fast'], make: whipPan },
  { id: 'riser', name: 'Riser', category: 'riser', tags: ['riser', 'build', 'buildup', 'tension', 'suspense'], make: (s, seed) => riser(s, seed) },
  { id: 'downlifter', name: 'Downlifter', category: 'riser', tags: ['downlifter', 'drop', 'fall', 'down'], make: downlifter },
  { id: 'boom', name: 'Boom hit', category: 'impact', tags: ['boom', 'impact', 'hit', 'bass', 'drop', 'cinematic'], make: boom },
  { id: 'punch-hit', name: 'Punch hit', category: 'impact', tags: ['punch', 'hit', 'impact', 'kick', 'fight'], make: punch },
  { id: 'pop', name: 'Pop', category: 'accent', tags: ['pop', 'bubble', 'accent', 'caption', 'text'], make: pop },
  { id: 'key-click', name: 'Click', category: 'ui', tags: ['click', 'ui', 'key', 'tap', 'button'], make: click },
  { id: 'typing', name: 'Typing', category: 'ui', tags: ['typing', 'keyboard', 'type', 'ui'], make: typing },
  { id: 'ding', name: 'Ding', category: 'accent', tags: ['ding', 'bell', 'notification', 'correct', 'success'], make: ding },
  { id: 'sparkle', name: 'Sparkle', category: 'accent', tags: ['sparkle', 'magic', 'shine', 'chime', 'iris'], make: sparkle },
  { id: 'camera-shutter', name: 'Camera shutter', category: 'transition', tags: ['camera', 'shutter', 'photo', 'snap', 'iris'], make: shutter },
  { id: 'heartbeat', name: 'Heartbeat', category: 'emotion', tags: ['heartbeat', 'heart', 'pulse', 'tension', 'dil'], make: heartbeat },
  { id: 'heart-break', name: 'Heart break', category: 'emotion', tags: ['heart-break', 'break', 'sad', 'crack', 'dard'], make: heartBreak },
  { id: 'glitch', name: 'Glitch', category: 'transition', tags: ['glitch', 'digital', 'error', 'transition'], make: glitch },
  { id: 'rain-loop', name: 'Rain loop', category: 'ambience', tags: ['rain', 'ambience', 'loop', 'weather'], loop: true, make: rainLoop },
  { id: 'wind-loop', name: 'Wind loop', category: 'ambience', tags: ['wind', 'ambience', 'loop', 'air'], loop: true, make: windLoop },
];

/** Alternate names accepted by {@link synthSfx}. */
export const SYNTH_ALIASES: Readonly<Record<string, string>> = {
  whoosh: 'whoosh-soft', 'boom-hit': 'boom', shutter: 'camera-shutter', click: 'key-click', punch: 'punch-hit',
  swoosh: 'swoosh-reverse', whip: 'whip-pan', 'heartbreak': 'heart-break', rain: 'rain-loop', wind: 'wind-loop',
};

const byId = new Map(SYNTH_SFX.map((d) => [d.id, d]));
export function synthDef(id: string): SynthSfxDef | undefined { return byId.get(SYNTH_ALIASES[id] ?? id); }

/**
 * Parse a synth SFX reference: `synth:<id>[:<seed>]` or a bare id that the synth knows.
 * Returns null when the id is not synthesizable.
 */
export function parseSynthId(ref: string): { id: string; seed: number } | null {
  const m = /^synth:([a-z0-9-]+)(?::(\d+))?$/i.exec(ref);
  const id = m ? m[1] : ref;
  const def = synthDef(id);
  if (!def) return null;
  return { id: def.id, seed: m?.[2] ? Number(m[2]) : 0 };
}

export interface SynthOptions { seed?: number; sampleRate?: number; /** Peak level. Default 0.9 (as make_sfx). */ peak?: number }

/** Render a procedural SFX as mono PCM. Seed 0 is the canonical make_sfx.py sound; other seeds vary it. */
export function synthSfx(id: string, opts: SynthOptions = {}): PcmAudio {
  const def = synthDef(id);
  if (!def) throw new Error(`unknown synth SFX: ${id}`);
  const seed = Math.max(0, Math.floor(opts.seed ?? 0)), sr = opts.sampleRate ?? 48000;
  const s = createSynth(`sfx:${def.id}:${seed}`, sr);
  const x = norm(def.make(s, seed), opts.peak ?? 0.9);
  return { sampleRate: sr, channels: [x] };
}

export { synthBed, noteFreq, type BedOptions, type BedMood } from './beds.ts';
export { createSynth, type Synth } from './dsp.ts';
