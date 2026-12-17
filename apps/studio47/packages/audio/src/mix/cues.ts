// Fallback SFX cues straight from the project's transitions, used when the caller passes no
// cues (the app normally collects richer, peak-aligned cues from the @s47/transitions plugins).
import { transitionCues, type Project, type SfxCue } from '@s47/core';

/** Auto SFX per v1 transition (BRIEF §1.5 table), with mix gains. */
export const AUTO_TRANSITION_SFX: Readonly<Record<string, readonly { sfxId: string; gain: number; at?: number }[]>> = {
  whip: [{ sfxId: 'whip-pan', gain: 0.45 }],
  'zoom-through': [{ sfxId: 'whoosh-deep', gain: 0.4 }, { sfxId: 'boom', gain: 0.16, at: 0.5 }],
  'cube-flip': [{ sfxId: 'whoosh-fast', gain: 0.36 }],
  'swipe-up': [{ sfxId: 'whoosh-soft', gain: 0.4 }],
  push: [{ sfxId: 'whoosh-soft', gain: 0.36 }],
  iris: [{ sfxId: 'camera-shutter', gain: 0.5 }, { sfxId: 'sparkle', gain: 0.12, at: 0.5 }],
  shutter: [{ sfxId: 'camera-shutter', gain: 0.5 }],
  'flash-white': [{ sfxId: 'pop', gain: 0.35 }],
  glitch: [{ sfxId: 'glitch', gain: 0.35 }],
  'light-leak': [{ sfxId: 'swoosh-reverse', gain: 0.35 }],
  'zoom-blur': [{ sfxId: 'whoosh-fast', gain: 0.36 }],
};

/**
 * Cues for every transition with an SFX: `sfx: 'auto'` uses {@link AUTO_TRANSITION_SFX}, an
 * explicit id plays that sound at 0.4. Cues start at the transition window start (`at` is a
 * fraction of the window).
 */
export function defaultCues(project: Project): SfxCue[] {
  const out: SfxCue[] = [];
  for (const c of transitionCues(project)) {
    if (c.sfx === 'auto') for (const s of AUTO_TRANSITION_SFX[c.transitionId] ?? []) out.push({ t: c.t + (s.at ?? 0) * c.duration, sfxId: s.sfxId, gain: s.gain });
    else out.push({ t: c.t, sfxId: c.sfx, gain: 0.4 });
  }
  return out.sort((a, b) => a.t - b.t);
}
