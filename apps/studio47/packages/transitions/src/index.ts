// @s47/transitions: the 14 v1 transitions (GLSL ES 3.00), the transition planner and SFX auto-cues.
// No side effects on import; call registerAll(registries) at boot.
import type { Registries } from '@s47/core';
import { TRANSITIONS } from './plugins.ts';

export {
  TRANSITIONS, TRANSITION_IDS, TR_CYCLE, getTransition,
  type TransitionDef, type ParamSchema, type UniformSpec, type UniformType, type TransitionCueSpec,
} from './plugins.ts';
export { SHADER_PRELUDE, SHADER_BODIES, TRANSITION_VERTEX_SHADER, buildTransitionShader } from './shaders.ts';
export { transitionUniforms, transitionSeed, encodeParam, type UniformValue } from './uniforms.ts';
export {
  planTransitions, planKinds, snapCuts, applyTransitionPlan, applyTransitionPlanDetailed, trackCuts,
  FALLBACK_DURATION, MIN_DURATION,
  type PlanOptions, type SnapOptions, type PlannedCut, type TransitionPlan, type ApplyOptions, type ApplyResult,
} from './planner.ts';
export { cuesForProject, cuesForTransition, cueTime, sfxPeak, SFX_TIMING, CUSTOM_SFX_GAIN, type CueOptions } from './sfxCue.ts';
export { cpuTransition, CPU_TRANSITIONS, type CpuTransitionId, type Pixels } from './cpu.ts';
export { settleWobble, SETTLE_DURATION } from './settle.ts';
export * as transitionEasing from './easing.ts';

/** Register the 14 v1 transitions. */
export function registerAll(reg: Registries): void {
  for (const t of TRANSITIONS) reg.transitions.register(t);
}
