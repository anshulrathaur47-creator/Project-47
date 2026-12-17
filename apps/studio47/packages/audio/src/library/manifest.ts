// Unified view of every sound Studio47 can play without the network: the bundled CC0 SFX and
// music beds from @s47/assets plus the procedural synth catalogue (which can make seeded variants).
import { sfx as bundledSfx, music as bundledMusic, type SfxEntry, type MusicBed } from '@s47/assets';
import { SYNTH_SFX, type SynthSfxDef } from '../synth/index.ts';

export type LibrarySource = 'bundled' | 'synth';

/** One playable library sound. `ref` is what goes into an `SfxCue.sfxId` / asset reference. */
export interface LibrarySound {
  /** Stable id: the bundled SFX id, or `synth:<id>` for synth-only sounds. */
  ref: string;
  id: string;
  name: string;
  kind: 'sfx' | 'music';
  category: string;
  tags: string[];
  duration?: number;
  bpm?: number;
  mood?: string;
  loop?: boolean;
  license: string;
  source: LibrarySource;
  /** True when the synth can also render this id (seeded variations, any sample rate). */
  synthesizable: boolean;
}

const titleCase = (id: string) => id.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');

function fromSfx(e: SfxEntry, synthIds: Set<string>): LibrarySound {
  return {
    ref: e.id, id: e.id, name: titleCase(e.id), kind: 'sfx', category: String(e.category), tags: [...e.tags],
    duration: e.duration, loop: e.loop, license: e.license, source: 'bundled', synthesizable: synthIds.has(e.id),
  };
}
function fromSynth(d: SynthSfxDef): LibrarySound {
  return { ref: `synth:${d.id}`, id: d.id, name: d.name, kind: 'sfx', category: d.category, tags: [...d.tags], loop: d.loop, license: 'CC0', source: 'synth', synthesizable: true };
}
function fromMusic(m: MusicBed): LibrarySound {
  return {
    ref: m.id, id: m.id, name: m.title, kind: 'music', category: 'music', tags: [...m.tags, m.mood], duration: m.duration,
    bpm: m.bpm, mood: m.mood, loop: m.loop, license: m.license, source: 'bundled', synthesizable: false,
  };
}

let cache: LibrarySound[] | null = null;

/**
 * Every library sound: bundled SFX (flagged `synthesizable` when the synth knows the id), synth-only
 * SFX (`synth:<id>`) and bundled music beds. Order: bundled SFX, synth-only SFX, music (stable).
 */
export function librarySounds(): readonly LibrarySound[] {
  if (cache) return cache;
  const synthIds = new Set(SYNTH_SFX.map((d) => d.id));
  const bundledIds = new Set(bundledSfx.map((s) => s.id));
  cache = [
    ...bundledSfx.map((s) => fromSfx(s, synthIds)),
    ...SYNTH_SFX.filter((d) => !bundledIds.has(d.id)).map(fromSynth),
    ...bundledMusic.map(fromMusic),
  ];
  return cache;
}

/** Categories with counts (for filter chips in the SFX bin). */
export function libraryCategories(kind: 'sfx' | 'music' | 'all' = 'sfx'): { category: string; count: number }[] {
  const m = new Map<string, number>();
  for (const s of librarySounds()) if (kind === 'all' || s.kind === kind) m.set(s.category, (m.get(s.category) ?? 0) + 1);
  return [...m.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count || (a.category < b.category ? -1 : 1));
}

/** Look up a sound by `ref` or bare id. */
export function librarySound(ref: string): LibrarySound | undefined {
  return librarySounds().find((s) => s.ref === ref) ?? librarySounds().find((s) => s.id === ref.replace(/^synth:/, '').replace(/:\d+$/, ''));
}
