// @s47/effects: colour, 39-look library, .cube LUTs, finishing/stylize FX (GLSL ES 3.00 passes) and
// 24 Canvas2D overlay elements. No side effects on import: call registerAll(reg).
import type { Registries } from '@s47/core';
import { COLOR_EFFECTS } from './color/index.ts';
import { lookEffect } from './looks/index.ts';
import { lutEffect } from './lut/effect.ts';
import { FX_EFFECTS } from './fx/index.ts';
import { ELEMENTS } from './elements/index.ts';
import type { S47Effect } from './types.ts';

export * from './types.ts';
export * from './color/index.ts';
export * from './looks/index.ts';
export * from './lut/cubeParser.ts';
export * from './lut/effect.ts';
export * from './fx/index.ts';
export * from './elements/index.ts';
export { HEADER as SHADER_HEADER, LIB as SHADER_LIB, frag, FULLSCREEN_VERTEX } from './glsl/common.ts';
export { textureFromSpec, uploadSpec, validateSpec, glFormat, formatChannels, hashFloats, TEXTURE_CACHE_LIMIT } from './util/gpu.ts';
export { withDefaults, schemaDefaults } from './util/params.ts';

/** Every effect plugin of this package (colour, look, LUT, FX). */
export const EFFECTS: readonly S47Effect[] = [...COLOR_EFFECTS, lookEffect, lutEffect, ...FX_EFFECTS];

/** Register every effect and element of this package. Idempotent (same ids overwrite). */
export function registerAll(reg: Registries): void {
  for (const e of EFFECTS) reg.effects.register(e);
  for (const el of ELEMENTS) reg.elements.register(el);
}
