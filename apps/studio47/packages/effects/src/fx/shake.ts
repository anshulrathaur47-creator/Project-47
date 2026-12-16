// Camera shake: handheld wobble from core's seeded fractal noise (deterministic per clip seed and
// timeline time), as a UV transform with automatic overscan so edges never show.
import { fractalNoise1D } from '@s47/core';
import type { DrawCtx } from '@s47/core';
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';
import { easeTable, XF_GLSL } from './transform.ts';

const SHADER = frag(`
uniform vec2 uOffset;   // px (project)
uniform float uAngle;   // radians
uniform float uScale;
${XF_GLSL}`, `
void main() {
  if (uOffset == vec2(0.0) && uAngle == 0.0 && uScale == 1.0) { outColor = texture(uTex, vUv); return; }
  outColor = sampleXf(vUv, uScale, uAngle, uOffset, vec2(0.5));
}`);

/** Shake offset/rotation at time t (CPU; what the shader receives). */
export function shakeAt(t: number, seed: number, p: Record<string, unknown>, w = 1080, h = 1920): { offset: [number, number]; angle: number; scale: number } {
  const amp = num(p.amplitude, 18, 0, 400), rot = num(p.rotation, 1, 0, 30), f = num(p.frequency, 6, 0.1, 60), amount = num(p.amount, 1, 0, 2);
  const s = (seed >>> 0) + Math.round(num(p.seed, 0, 0, 1e6)) * 7919;
  const x = fractalNoise1D(t * f, s + 1, 3) * amp * amount;
  const y = fractalNoise1D(t * f, s + 2, 3) * amp * amount;
  const a = (fractalNoise1D(t * f * 0.8, s + 3, 3) * rot * amount * Math.PI) / 180;
  // Overscan: cover the worst-case offset and the rotated corners.
  const m = Math.min(w, h);
  const rotCover = Math.abs(Math.cos(rot * amount * Math.PI / 180)) + Math.abs(Math.sin(rot * amount * Math.PI / 180)) * (Math.max(w, h) / m);
  const scale = amp * amount === 0 && rot * amount === 0 ? 1 : Math.max(1, rotCover) * (1 + (2 * amp * amount) / m);
  return { offset: [x, y], angle: a, scale: p.overscan === false ? 1 : scale };
}

/** `shake`: handheld / impact camera shake. */
export const shakeEffect: S47Effect = {
  id: 'shake', name: 'Camera shake', hi: 'Camera hilao', category: 'distort',
  description: 'Handheld or impact camera shake, smooth and repeatable (same every render).',
  tags: ['shake', 'camera', 'handheld', 'impact'],
  schema: sObj({
    amount: sNum('Amount', 1, 0, 2, 0.01, 'Keyframe up on hits'),
    amplitude: sNum('Move (px)', 18, 0, 200, 1), rotation: sNum('Rotation (°)', 1, 0, 15, 0.1),
    frequency: sNum('Speed (Hz)', 6, 0.2, 30, 0.1), seed: sNum('Variation', 0, 0, 999, 1),
    overscan: { type: 'boolean', title: 'Auto zoom (hide edges)', default: true },
  }, 'Shake'),
  passes: [{
    shader: SHADER,
    uniforms(p, c: DrawCtx) {
      const s = shakeAt(c?.t ?? 0, c?.seed ?? 0, p, c?.width || 1080, c?.height || 1920);
      return { uOffset: s.offset, uAngle: s.angle, uScale: s.scale, uEase: easeTable('linear') };
    },
  }],
};
