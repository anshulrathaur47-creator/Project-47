// Param → uniform values for a transition draw call. Pure; usable from the render worker.
import { hashString, isHexColor, parseHex } from '@s47/core';
import type { TransitionDef, UniformType } from './plugins.ts';

/** One uniform value with its GLSL type (`int` → uniform1i, `float` → uniform1f, vecN → uniformNfv). */
export interface UniformValue { type: UniformType; value: number | number[] }

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Encode one param value for its uniform type. Unknown/invalid values fall back to the schema default. */
export function encodeParam(type: UniformType, value: unknown, fallback: unknown, enumValues?: readonly unknown[]): number | number[] {
  switch (type) {
    case 'int': {
      if (enumValues) {
        const i = enumValues.indexOf(value);
        return i >= 0 ? i : Math.max(0, enumValues.indexOf(fallback));
      }
      return Math.round(num(value, num(fallback, 0)));
    }
    case 'float':
      if (typeof value === 'boolean') return value ? 1 : 0;
      if (typeof fallback === 'boolean' && typeof value !== 'number') return fallback ? 1 : 0;
      return num(value, num(fallback, 0));
    case 'vec2': {
      const v = Array.isArray(value) && value.length >= 2 && value.every((x) => typeof x === 'number' && Number.isFinite(x)) ? value : fallback;
      return Array.isArray(v) ? [Number(v[0]), Number(v[1])] : [0, 0];
    }
    case 'vec3': {
      const v = isHexColor(value) ? value : isHexColor(fallback) ? fallback : '#000000';
      const [r, g, b] = parseHex(v as string);
      return [r / 255, g / 255, b / 255];
    }
  }
}

/**
 * Per-instance seed (0..999): `params.seed` when it is a number, else a stable hash of `params.clipId`
 * (core evaluate puts the incoming clip id there), else 0.
 */
export function transitionSeed(params: Record<string, unknown>): number {
  if (typeof params.seed === 'number' && Number.isFinite(params.seed)) return Math.abs(Math.floor(params.seed)) % 1000;
  if (typeof params.clipId === 'string') return hashString(params.clipId) % 1000;
  return 0;
}

/**
 * All uniforms for one draw of `def` (except the two samplers `uFrom`/`uTo`, which the compositor binds
 * to texture units itself). `progress` is linear 0..1 (clamped here); the shader eases.
 */
export function transitionUniforms(def: TransitionDef, params: Record<string, unknown> | undefined, progress: number, width: number, height: number): Record<string, UniformValue> {
  const p = params ?? {};
  const out: Record<string, UniformValue> = {
    uProgress: { type: 'float', value: Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0)) },
    uRes: { type: 'vec2', value: [width, height] },
    uSeed: { type: 'float', value: transitionSeed(p) },
  };
  for (const u of def.uniforms) out[u.name] = { type: u.type, value: encodeParam(u.type, p[u.param], def.defaults[u.param], u.enum) };
  return out;
}
