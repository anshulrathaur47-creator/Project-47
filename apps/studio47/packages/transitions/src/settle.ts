// The settle wobble on the incoming clip after a transition (BRIEF §1.5: 0.15 s), ported from
// ui-explainer-reel `settle()`. It runs AFTER the transition window, so a shader cannot draw it; the
// compositor (or a template keyframe) multiplies the incoming clip's scale by `1 + settleWobble(...)`.
import type { Sec } from '@s47/core';

/** Length of the settle wobble (s). */
export const SETTLE_DURATION: Sec = 0.15;

/**
 * Extra scale for the incoming clip `dt` seconds after its transition window ended:
 * a single sine bump of `amplitude` (default 0.014, as in ui-explainer-reel), 0 outside (0, duration).
 * Transitions that already land with an overshoot (zoom-through) should skip it.
 */
export function settleWobble(dt: Sec, amplitude = 0.014, duration: Sec = SETTLE_DURATION): number {
  if (!(dt > 0) || dt >= duration) return 0;
  return Math.sin((dt / duration) * Math.PI) * amplitude;
}
