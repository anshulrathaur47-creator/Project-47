// Shared GLSL + CPU helpers for the transform-like effects (shake, Ken Burns, zoom punch). They warp
// UVs instead of moving the layer, so they work on any layer and stack with other effects.
import { easingFn, type Easing } from '@s47/core';

/** Samples of an easing curve handed to shaders as `uniform float uEase[EASE_SAMPLES]`. */
export const EASE_SAMPLES = 33;
/** Sample a core easing (name, bezier or spring) into EASE_SAMPLES values over 0..1. */
export function easeTable(e: unknown): number[] {
  let fn: (x: number) => number;
  try { fn = easingFn((e ?? 'linear') as Easing); } catch { fn = (x) => x; }
  const out: number[] = [];
  for (let i = 0; i < EASE_SAMPLES; i++) { const v = fn(i / (EASE_SAMPLES - 1)); out.push(Number.isFinite(v) ? v : i / (EASE_SAMPLES - 1)); }
  return out;
}
/** Evaluate an ease table like the shader does (linear between samples). */
export function easeLookup(table: readonly number[], x: number): number {
  const t = Math.min(1, Math.max(0, x)) * (table.length - 1);
  const i = Math.min(Math.floor(t), table.length - 2);
  return table[i] + (table[i + 1] - table[i]) * (t - i);
}

/**
 * GLSL: `sampleXf(vec2 uv, float scale, float angleRad, vec2 offsetPx, vec2 centreUv)` samples uTex
 * as if the image were scaled about `centreUv`, rotated, then moved by `offsetPx` (project px,
 * +y = down). Outside the frame it mirrors, so a small overshoot never shows black corners.
 * Also `easeAt(float x)` over `uEase`.
 */
export const XF_GLSL = `
uniform float uEase[${EASE_SAMPLES}];
float easeAt(float x) {
  float t = clamp(x, 0.0, 1.0) * ${EASE_SAMPLES - 1}.0;
  int i = min(int(floor(t)), ${EASE_SAMPLES - 2});
  return mix(uEase[i], uEase[i + 1], t - float(i));
}
vec4 sampleXf(vec2 uv, float scale, float ang, vec2 offPx, vec2 c) {
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 off = vec2(offPx.x, -offPx.y) * pxScale() / uRes;
  vec2 p = (uv - c - off) * asp;
  float cs = cos(-ang), sn = sin(-ang);
  p = mat2(cs, sn, -sn, cs) * p / max(scale, 1e-4);
  vec2 q = p / asp + c;
  vec2 m = abs(mod(q + 1.0, 2.0) - 1.0); // triangle wave: mirrored repeat
  return texture(uTex, m);
}
`;
