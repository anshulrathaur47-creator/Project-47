// The look library: the `look` effect (one shader, 39 uniform sets), the LOOKS catalogue for the
// UI, and helpers to bake a look into a .cube LUT.
import type { S47Effect } from '../types.ts';
import { LOOK_DEFS, type LookDef } from './defs.ts';
import { applyLookCpu, resolveLook, type LookSet } from './math.ts';
import { LOOK_SHADER } from './shader.ts';
import { num, rgb, sColor, sEnum, sNum, sObj } from '../util/params.ts';

export { LOOK_DEFS, type LookDef } from './defs.ts';
export * from './math.ts';
export { LOOK_SHADER } from './shader.ts';

/** Catalogue entry for the look browser (thumbnail-friendly). */
export interface LookInfo {
  id: string;
  name: string;
  /** Short Hinglish label. */
  hi: string;
  description: string;
  tags: string[];
  /** Built-in skin protection (0..1). */
  protect: number;
  /** Two representative colours (shadow tint, highlight tint) as hex, for swatches. */
  swatch: [string, string];
}
const hex = (c: readonly number[]) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');

/** Every look, in library order. */
export const LOOKS: readonly LookInfo[] = LOOK_DEFS.map((d) => {
  const s = resolveLook(d);
  return {
    id: d.id, name: d.name, hi: d.hi, description: d.description, tags: d.tags, protect: d.protect,
    swatch: [hex(applyLookCpu([0.22, 0.22, 0.22], s, { protect: 0 })), hex(applyLookCpu([0.78, 0.74, 0.7], s, { protect: 0 }))],
  };
});
export const LOOK_IDS: readonly string[] = LOOK_DEFS.map((d) => d.id);
const byId = new Map(LOOK_DEFS.map((d) => [d.id, d]));
const sets = new Map<string, LookSet>();

/** Look definition by id (undefined when unknown). */
export function getLookDef(id: string): LookDef | undefined { return byId.get(id); }
/** Resolved uniform set of a look (cached). Throws for an unknown id. */
export function getLookSet(id: string): LookSet {
  let s = sets.get(id);
  if (!s) {
    const d = byId.get(id);
    if (!d) throw new Error(`unknown look: ${id}`);
    s = resolveLook(d); sets.set(id, s);
  }
  return s;
}

const colMajor = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Shader uniforms for a look at the given params (`look`, `intensity`, `skinProtect`, `grain`, `halation`). */
export function lookUniforms(p: Record<string, unknown>): Record<string, unknown> {
  const id = typeof p.look === 'string' && byId.has(p.look) ? p.look : 'teal-orange-pro';
  const s = getLookSet(id);
  const intensity = num(p.intensity, 1, 0, 1);
  // skinProtect multiplies the look's own protection (1 = as designed, 0 = off, 2 = double).
  const protect = Math.min(1, s.protect * num(p.skinProtect, 1, 0, 2));
  return {
    uMix: colMajor(s.mix), uWb: s.wb, uBleach: s.bleach, uMono: s.mono,
    uBlack: s.black, uWhite: s.white, uGamma: s.gamma, uShoulder: s.shoulder, uCurve: s.curve, uPivot: s.pivot,
    uShadows: s.shadows, uMids: s.mids, uHighs: s.highs,
    uHueQ: s.hue.flatMap((q) => [q[0], q[1], q[2], q[3]]), uHueV: s.hue.map((q) => q[4]),
    uKeep: s.keep, uSat: s.sat, uMul: s.mul, uAdd: s.add,
    uIntensity: intensity, uProtect: protect,
    uGrain: Math.min(1.5, s.grain + num(p.grain, 0, 0, 1)), uGrainSize: num(p.grainSize, 1.6, 0.5, 6),
    uHalation: Math.min(1.5, s.halation + num(p.halation, 0, 0, 1)), uHalationTint: rgb(p.halationTint, [1, 0.32, 0.12]),
  };
}

/** `look`: apply one of the 39 film / mood looks with an intensity slider and skin protection. */
export const lookEffect: S47Effect = {
  id: 'look', name: 'Look', hi: 'Film look / mood', category: 'look',
  description: '39 creative looks (film stocks, moods, genres) with intensity and natural-skin protection.',
  tags: ['look', 'lut', 'film', 'grade', 'mood'],
  schema: sObj({
    look: sEnum('Look', LOOK_IDS as string[], 'teal-orange-pro', 'Which look', LOOK_DEFS.map((d) => `${d.name} (${d.hi})`)),
    intensity: sNum('Intensity', 1, 0, 1, 0.01, '0 = original, 1 = full look'),
    skinProtect: sNum('Skin protect', 1, 0, 2, 0.05, 'Keeps faces natural (1 = as designed, 0 = off)'),
    grain: sNum('Extra grain', 0, 0, 1, 0.01),
    grainSize: sNum('Grain size', 1.6, 0.5, 6, 0.1),
    halation: sNum('Extra halation', 0, 0, 1, 0.01, 'Warm glow around bright lights'),
    halationTint: sColor('Halation colour', '#ff521f'),
  }, 'Look'),
  passes: [{ shader: LOOK_SHADER, uniforms: (p) => lookUniforms(p) }],
};

/** Params for an EffectInstance that applies a look (helper for templates / the assistant). */
export function lookParams(id: string, intensity = 1, extra: Record<string, unknown> = {}): Record<string, unknown> {
  if (!byId.has(id)) throw new Error(`unknown look: ${id}`);
  return { look: id, intensity, ...extra };
}
