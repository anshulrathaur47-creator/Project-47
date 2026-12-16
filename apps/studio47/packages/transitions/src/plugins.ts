// The 14 v1 transitions (BRIEF §1.5) as core `Transition` plugins.
//
// Progress/easing contract: the compositor passes LINEAR progress (0..1 across the window, as produced by
// core `evaluate`) in `uProgress`; every shader applies its own easing internally. `progressEase` is set
// to 'linear' on every plugin so a renderer that honours it leaves progress untouched.
import type { JSONSchema, Sec, Transition } from '@s47/core';
import { SHADER_BODIES, buildTransitionShader } from './shaders.ts';

/** GLSL type a param is uploaded as. Enums and booleans upload as int / float, colours as vec3. */
export type UniformType = 'float' | 'int' | 'vec2' | 'vec3';

/** A transition param: a JSON-schema property plus the uniform it drives. */
export interface ParamSchema extends JSONSchema {
  /** Uniform name in the shader (`u` + PascalCase param name). */
  uniform: string;
  /** How the value is uploaded. */
  glsl: UniformType;
}

/** Param → uniform mapping (derived from the schema). */
export interface UniformSpec { param: string; name: string; type: UniformType; enum?: readonly unknown[] }

/**
 * One SFX the transition cues automatically.
 * `at` is a progress fraction of the window (0.5 = the cut, since windows are centred on the cut);
 * `align: 'peak'` lines the sound's loudest moment up with `at` (whoosh peak on the cut), `'onset'` starts it there.
 */
export interface TransitionCueSpec { sfx: string; at: number; align: 'peak' | 'onset'; gain: number }

/** A Studio47 transition plugin: the core `Transition` plus metadata used by the planner, inspector and SFX cues. */
export interface TransitionDef extends Transition {
  description: string;
  tags: string[];
  /** Default param values (same as each schema property's `default`). */
  defaults: Record<string, unknown>;
  /** Param → uniform mapping. */
  uniforms: UniformSpec[];
  /** Auto SFX choreography used when an instance has `sfx: 'auto'`. */
  cues: TransitionCueSpec[];
  /** A param the planner alternates on successive uses (e.g. whip left/right), so repeats still differ. */
  alternate?: { param: string; values: string[] };
  /** Uses `uSeed` (pattern varies per clip). */
  seeded?: boolean;
}

const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type P = JSONSchema & { glsl: UniformType; uniform?: string };
const num = (title: string, def: number, min: number, max: number, step = 0.01, description?: string): P =>
  ({ type: 'number', title, default: def, minimum: min, maximum: max, step, description, glsl: 'float' });
const int = (title: string, def: number, min: number, max: number, description?: string): P =>
  ({ type: 'integer', title, default: def, minimum: min, maximum: max, step: 1, description, glsl: 'int' });
const color = (title: string, def: string, description?: string): P =>
  ({ type: 'string', format: 'color', title, default: def, description, glsl: 'vec3' });
const choice = (title: string, values: string[], def: string, description?: string): P =>
  ({ type: 'string', enum: values, title, default: def, description, glsl: 'int' });
const point = (title: string, def: [number, number], description?: string): P =>
  ({ type: 'array', items: { type: 'number', minimum: 0, maximum: 1 }, minItems: 2, maxItems: 2, title, default: def, description, glsl: 'vec2' });
const bool = (title: string, def: boolean, description?: string): P =>
  ({ type: 'boolean', title, default: def, description, glsl: 'float' });

const DIR4 = ['left', 'right', 'up', 'down'];
const DIR2 = ['left', 'right'];

interface Spec {
  id: string; name: string; description: string; tags: string[]; defaultDuration: Sec;
  params: Record<string, P>; cues: TransitionCueSpec[]; alternate?: { param: string; values: string[] }; seeded?: boolean;
}

function define(s: Spec): TransitionDef {
  const props: Record<string, ParamSchema> = {};
  const defaults: Record<string, unknown> = {};
  const uniforms: UniformSpec[] = [];
  for (const [k, p] of Object.entries(s.params)) {
    const uniform = p.uniform ?? `u${pascal(k)}`;
    props[k] = { ...p, uniform };
    defaults[k] = p.default;
    uniforms.push({ param: k, name: uniform, type: p.glsl, ...(p.enum ? { enum: p.enum } : {}) });
  }
  const body = SHADER_BODIES[s.id];
  if (!body) throw new Error(`transition shader missing: ${s.id}`);
  return {
    id: s.id, name: s.name, description: s.description, tags: s.tags, defaultDuration: s.defaultDuration,
    sfx: [...new Set(s.cues.map((c) => c.sfx))],
    schema: { type: 'object', title: s.name, description: s.description, properties: props, additionalProperties: true },
    shader: buildTransitionShader(body),
    progressEase: 'linear',
    defaults, uniforms, cues: s.cues,
    ...(s.alternate ? { alternate: s.alternate } : {}),
    ...(s.seeded ? { seeded: true } : {}),
  };
}

/** The 14 v1 transitions, in BRIEF §1.5 order. */
export const TRANSITIONS: readonly TransitionDef[] = [
  define({
    id: 'whip', name: 'Whip pan', defaultDuration: 0.42, tags: ['fast', 'motion-blur', 'directional', 'energy'],
    description: 'Tez whip-pan: dono clips ek strip pe slide, directional motion blur + streaks.',
    params: {
      direction: choice('Direction', DIR4, 'left', 'The way the picture travels.'),
      blur: num('Motion blur', 1, 0, 2), gap: num('Gap', 0.2, 0, 0.5, 0.01, 'Extra travel between the clips (frame widths), filled with mirrored edges.'),
      streaks: num('Streaks', 0.5, 0, 1), tilt: num('Tilt (deg)', 2.2, 0, 8, 0.1),
    },
    cues: [{ sfx: 'whip-pan', at: 0.5, align: 'peak', gain: 0.45 }],
    alternate: { param: 'direction', values: ['left', 'right'] },
  }),
  define({
    id: 'zoom-through', name: 'Zoom through', defaultDuration: 0.55, tags: ['zoom', 'bloom', 'energy', 'overshoot'],
    description: 'Camera purane clip ke andar ghus jaata hai, bloom flash, naya clip overshoot ke saath land.',
    params: {
      maxZoom: num('Max zoom', 3.2, 1.5, 6, 0.1), bloom: num('Bloom', 0.6, 0, 1), bloomColor: color('Bloom colour', '#ffe6cc'),
      center: point('Centre', [0.5, 0.5]), blur: num('Radial blur', 1, 0, 2),
    },
    cues: [{ sfx: 'whoosh-deep', at: 0.5, align: 'peak', gain: 0.4 }, { sfx: 'boom', at: 0.56, align: 'onset', gain: 0.16 }],
  }),
  define({
    id: 'cube-flip', name: 'Cube flip', defaultDuration: 0.62, tags: ['3d', 'perspective', 'motion-blur'],
    description: '3D cube ghoomta hai (rotateY 90°, perspective 1200 px), motion blur ke saath.',
    params: {
      direction: choice('Direction', DIR2, 'left', 'The outgoing clip turns away to this side.'),
      perspective: num('Perspective (px)', 1200, 400, 4000, 10), shade: num('Shade', 0.65, 0, 1),
      motionBlur: num('Motion blur', 1, 0, 2), backOff: num('Back-off', 0.1, 0, 0.3),
    },
    cues: [{ sfx: 'whoosh-fast', at: 0.5, align: 'peak', gain: 0.36 }],
    alternate: { param: 'direction', values: ['left', 'right'] },
  }),
  define({
    id: 'swipe-up', name: 'Swipe up', defaultDuration: 0.45, tags: ['vertical', 'feed', 'motion-blur', 'directional'],
    description: 'Shorts feed jaisa vertical swipe: card chhota hota hai, upar udta hai, naya neeche se aata hai.',
    params: {
      scale: num('Shrink', 0.08, 0, 0.3), dim: num('Dim', 0.3, 0, 1), blur: num('Motion blur', 1, 0, 2),
      corner: num('Corner radius (px)', 48, 0, 200, 1),
    },
    cues: [{ sfx: 'whoosh-soft', at: 0.5, align: 'peak', gain: 0.4 }],
  }),
  define({
    id: 'push', name: 'Push', defaultDuration: 0.45, tags: ['directional', 'motion-blur', 'clean'],
    description: 'Naya clip purane ko dhakka deke frame se bahar karta hai, motion blur ke saath.',
    params: { direction: choice('Direction', DIR4, 'left', 'The way the picture travels.'), blur: num('Motion blur', 1, 0, 2) },
    cues: [{ sfx: 'whoosh-soft', at: 0.5, align: 'peak', gain: 0.36 }],
    alternate: { param: 'direction', values: ['left', 'right'] },
  }),
  define({
    id: 'iris', name: 'Iris', defaultDuration: 0.5, tags: ['reveal', 'circle', 'flash'],
    description: 'Camera shutter flash, phir circle reveal (0→125%) accent ring ke saath.',
    params: {
      center: point('Centre', [0.5, 0.4]), ringColor: color('Ring colour', '#ffffff'), ring: num('Ring', 1, 0, 1),
      flash: num('Shutter flash', 0.55, 0, 1),
    },
    cues: [{ sfx: 'camera-shutter', at: 0, align: 'onset', gain: 0.5 }, { sfx: 'sparkle', at: 0.24, align: 'onset', gain: 0.12 }],
  }),
  define({
    id: 'shutter', name: 'Shutter', defaultDuration: 0.35, tags: ['blades', 'camera', 'graphic'],
    description: 'Horizontal blades band hote hain, cut pe milte hain, naye clip pe khulte hain.',
    params: {
      blades: int('Blades', 7, 3, 16), color: color('Blade colour', '#0b0b0d'), edge: num('Edge glint', 0.6, 0, 1),
      stagger: num('Stagger', 0.35, 0, 0.6),
    },
    cues: [{ sfx: 'camera-shutter', at: 0.47, align: 'onset', gain: 0.5 }],
  }),
  define({
    id: 'flash-white', name: 'Flash', defaultDuration: 0.2, tags: ['flash', 'beat', 'punchy'],
    description: 'Beat pe white flash; clip flash ke neeche badalta hai.',
    params: { color: color('Flash colour', '#ffffff'), intensity: num('Intensity', 1, 0, 1) },
    cues: [{ sfx: 'pop', at: 0.42, align: 'onset', gain: 0.35 }],
  }),
  define({
    id: 'dip-black', name: 'Dip to black', defaultDuration: 0.6, tags: ['calm', 'fade', 'story'],
    description: 'Black (ya kisi colour) mein fade, thoda hold, phir naya clip.',
    params: { color: color('Colour', '#000000'), hold: num('Hold', 0.1, 0, 0.8) },
    cues: [],
  }),
  define({
    id: 'crossfade', name: 'Crossfade', defaultDuration: 0.5, tags: ['calm', 'dissolve'],
    description: 'Seedha dissolve (smooth, linear ya linear-light).',
    params: { mode: choice('Curve', ['smooth', 'linear', 'linear-light'], 'smooth') },
    cues: [],
  }),
  define({
    id: 'glitch', name: 'Glitch', defaultDuration: 0.3, tags: ['digital', 'energy', 'rgb-split'],
    description: 'RGB split, block displacement, slice tearing; har clip pe alag (seeded) pattern.',
    params: {
      intensity: num('Intensity', 1, 0, 2), blockSize: num('Block size (px)', 40, 8, 160, 1),
      split: num('RGB split', 0.03, 0, 0.1, 0.001), steps: num('Steps', 10, 2, 30, 1),
    },
    cues: [{ sfx: 'glitch', at: 0.5, align: 'peak', gain: 0.35 }],
    seeded: true,
  }),
  define({
    id: 'light-leak', name: 'Light leak', defaultDuration: 0.6, tags: ['warm', 'film', 'dreamy'],
    description: 'Garam film light-leak frame ke across behta hai; clips uske neeche dissolve.',
    params: {
      color: color('Leak colour', '#ff6a1f'), color2: color('Core colour', '#ffd27a'), intensity: num('Intensity', 1, 0, 2),
      direction: choice('Drift', DIR4, 'right'),
    },
    cues: [{ sfx: 'swoosh-reverse', at: 0.5, align: 'peak', gain: 0.3 }],
    alternate: { param: 'direction', values: ['right', 'left'] }, seeded: true,
  }),
  define({
    id: 'luma-wipe', name: 'Luma wipe', defaultDuration: 0.5, tags: ['wipe', 'organic', 'noise'],
    description: 'Naya clip ek procedural luma map (noise/linear/radial/diamond) ke saath burn karke aata hai.',
    params: {
      pattern: choice('Pattern', ['noise', 'linear', 'radial', 'diamond'], 'noise'), softness: num('Softness', 0.12, 0.01, 0.5),
      scale: num('Noise scale', 3, 0.5, 12, 0.1), angle: num('Angle (deg)', 90, 0, 360, 1), invert: bool('Invert', false),
      edge: num('Edge glow', 0.5, 0, 1), edgeColor: color('Edge colour', '#ffb347'),
    },
    cues: [],
    seeded: true,
  }),
  define({
    id: 'zoom-blur', name: 'Zoom blur', defaultDuration: 0.4, tags: ['zoom', 'radial-blur', 'energy'],
    description: 'Radial zoom-blur punch: purana clip andar bhaagta hai, naya blur se settle hota hai.',
    params: { strength: num('Strength', 1, 0, 2), zoom: num('Zoom', 0.3, 0, 1), center: point('Centre', [0.5, 0.5]) },
    cues: [{ sfx: 'whoosh-fast', at: 0.5, align: 'peak', gain: 0.36 }],
  }),
];

/** v1 transition ids in BRIEF order. */
export const TRANSITION_IDS: readonly string[] = TRANSITIONS.map((t) => t.id);
const BY_ID = new Map(TRANSITIONS.map((t) => [t.id, t]));
/** Look up a built-in transition (undefined for unknown ids). */
export function getTransition(id: string): TransitionDef | undefined { return BY_ID.get(id); }

/**
 * The house cycle (ui-explainer-reel `TR_CYCLE` order extended with the phone-wall moves). Same as core's
 * default `ProjectDefaults.transitionCycle`.
 */
export const TR_CYCLE: readonly string[] = ['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak'];
