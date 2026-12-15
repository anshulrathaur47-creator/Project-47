// Automatic SFX cues for transitions: each transition's sound is placed so its loudest moment lands on the
// visual peak (a whoosh peaks on the cut, so it starts slightly BEFORE the cut).
import type { Project, Registry, Sec, SfxCue, Transition, TransitionInstance } from '@s47/core';
import { sfxById } from '@s47/assets';
import { getTransition, type TransitionCueSpec, type TransitionDef } from './plugins.ts';

/**
 * Onset and peak (seconds from the file start) of the bundled transition SFX, measured from the
 * @s47/assets files (10 ms RMS envelope: onset = first window above 10% of the max, peak = loudest window).
 */
export const SFX_TIMING: Readonly<Record<string, { onset: Sec; peak: Sec; duration: Sec }>> = {
  'whip-pan': { onset: 0.04, peak: 0.165, duration: 0.443 },
  'whoosh-deep': { onset: 0.14, peak: 0.515, duration: 0.963 },
  'boom': { onset: 0, peak: 0.015, duration: 1.6 },
  'whoosh-fast': { onset: 0.05, peak: 0.185, duration: 0.339 },
  'whoosh-soft': { onset: 0.1, peak: 0.425, duration: 0.773 },
  'camera-shutter': { onset: 0, peak: 0.005, duration: 0.168 },
  'sparkle': { onset: 0, peak: 0.005, duration: 0.975 },
  'pop': { onset: 0, peak: 0.005, duration: 0.18 },
  'glitch': { onset: 0.01, peak: 0.165, duration: 0.574 },
  'swoosh-reverse': { onset: 0.06, peak: 0.285, duration: 0.584 },
  'ding': { onset: 0, peak: 0.005, duration: 1.6 },
  'riser': { onset: 0.77, peak: 2.035, duration: 2.067 },
  'downlifter': { onset: 0.01, peak: 0.095, duration: 1.78 },
  'heartbeat': { onset: 0, peak: 0.005, duration: 3.259 },
  'heart-break': { onset: 0, peak: 0.005, duration: 1.2 },
  'typing': { onset: 0, peak: 1.415, duration: 2.814 },
  'key-click': { onset: 0, peak: 0.005, duration: 0.073 },
  'punch-hit': { onset: 0, peak: 0.005, duration: 0.5 },
};

/** Gain used for a user-picked SFX (`instance.sfx` = an SFX id). */
export const CUSTOM_SFX_GAIN = 0.4;

/** Seconds from the start of an SFX file to its peak (0 when unknown: the sound starts on the anchor). */
export function sfxPeak(sfxId: string): Sec { return SFX_TIMING[sfxId]?.peak ?? 0; }

/** Time of one cue spec for a transition whose cut is at `cut` (window = cut ± duration/2). */
export function cueTime(spec: TransitionCueSpec, cut: Sec, duration: Sec): Sec {
  const anchor = cut + (spec.at - 0.5) * duration;
  return anchor - (spec.align === 'peak' ? sfxPeak(spec.sfx) : 0);
}

/** Cue specs for a plugin: its own `cues`, else its first `sfx` with the peak on the cut (third-party plugins). */
function specsOf(def: Transition | undefined): TransitionCueSpec[] {
  if (!def) return [];
  const cues = (def as Partial<TransitionDef>).cues;
  if (Array.isArray(cues)) return cues;
  return def.sfx.length ? [{ sfx: def.sfx[0], at: 0.5, align: 'peak', gain: CUSTOM_SFX_GAIN }] : [];
}

/**
 * SFX cues of one transition instance whose cut is at timeline time `cut`.
 * - `sfx: 'none'` → no cues.
 * - `sfx: 'auto'` → the plugin's choreography (e.g. zoom-through = whoosh-deep peaking on the cut + boom).
 * - `sfx: '<id>'` → that SFX alone, its peak on the cut; ids missing from the @s47/assets manifest are skipped.
 * Cue times are clamped to ≥ 0 (a cut at 0.1 s cannot start a sound before the timeline).
 */
export function cuesForTransition(instance: TransitionInstance, cut: Sec, def: Transition | undefined = getTransition(instance.transitionId)): SfxCue[] {
  const sfx = instance.sfx ?? 'auto';
  if (sfx === 'none' || !(instance.duration > 0)) return [];
  let specs: TransitionCueSpec[];
  if (sfx === 'auto') specs = specsOf(def);
  else if (sfxById(sfx)) specs = [{ sfx, at: 0.5, align: 'peak', gain: CUSTOM_SFX_GAIN }];
  else specs = [];
  return specs.map((s) => ({ t: Math.max(0, cueTime(s, cut, instance.duration)), sfxId: s.sfx, gain: s.gain }));
}

export interface CueOptions {
  /** Look plugins up here (third-party transitions); built-ins are used when omitted or not found. */
  registry?: Registry<Transition>;
}

/**
 * All transition SFX cues of a project, sorted by time. Follows the same visibility rules as core
 * `evaluate`: audio tracks and hidden tracks are skipped, and when any visual track is solo only solo
 * tracks count.
 */
export function cuesForProject(project: Project, opts: CueOptions = {}): SfxCue[] {
  const visual = project.tracks.filter((t) => t.kind !== 'audio' && t.kind !== 'adjustment');
  const anySolo = visual.some((t) => t.solo);
  const out: SfxCue[] = [];
  for (const track of visual) {
    if (track.hidden || (anySolo && !track.solo)) continue;
    for (const clip of track.clips) {
      const tr = clip.transitionIn;
      if (!tr) continue;
      let def: Transition | undefined = getTransition(tr.transitionId);
      if (opts.registry) { try { def = opts.registry.get(tr.transitionId); } catch { /* not registered: keep built-in */ } }
      out.push(...cuesForTransition(tr, clip.start, def));
    }
  }
  return out.sort((a, b) => a.t - b.t || a.sfxId.localeCompare(b.sfxId));
}
