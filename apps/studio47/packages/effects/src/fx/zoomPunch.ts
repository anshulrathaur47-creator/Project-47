// Zoom punch: a fast scale pulse at given times (beats, hits). Each hit ramps up over `attack` and
// settles over `decay` through the chosen easing; overlapping hits take the max. Optional radial
// motion blur on the way in sells the impact.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, nums, sNum, sObj, sEnum } from '../util/params.ts';
import { easeLookup, easeTable, XF_GLSL } from './transform.ts';

export const MAX_PUNCHES = 32;

const SHADER = frag(`
uniform float uLocalTime;
uniform float uTimes[${MAX_PUNCHES}];
uniform int uCount;
uniform float uTimeline;   // 1 = times are timeline seconds (uTime)
uniform float uScale;
uniform float uAttack;
uniform float uDecay;
uniform vec2 uCenter;      // GL uv
uniform float uBlur;
${XF_GLSL}`, `
float env(float dt) {
  if (dt < -uAttack || dt > uDecay) return 0.0;
  if (dt < 0.0) { float a = 1.0 + dt / max(uAttack, 1e-4); return a * a; }
  return 1.0 - easeAt(dt / max(uDecay, 1e-4));
}
void main() {
  float t = uTimeline > 0.5 ? uTime : uLocalTime;
  float k = 0.0;
  for (int i = 0; i < ${MAX_PUNCHES}; i++) { if (i >= uCount) break; k = max(k, env(t - uTimes[i])); }
  float s = 1.0 + uScale * k;
  if (s == 1.0) { outColor = texture(uTex, vUv); return; }
  if (uBlur <= 0.0) { outColor = sampleXf(vUv, s, 0.0, vec2(0.0), uCenter); return; }
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 8; j++) {
    float f = float(j) / 7.0;
    acc += premul(sampleXf(vUv, s * (1.0 - uBlur * uScale * k * 0.5 * f), 0.0, vec2(0.0), uCenter));
  }
  outColor = unpremul(acc / 8.0);
}`);

/** Punch scale factor at time t (CPU mirror of the shader envelope). */
export function punchScale(t: number, p: Record<string, unknown>): number {
  const times = nums(p.times).slice(0, MAX_PUNCHES), sc = num(p.scale, 0.12, 0, 2), att = num(p.attack, 0.05, 0, 2), dec = num(p.decay, 0.35, 0.01, 5);
  const table = easeTable(p.ease ?? 'easeOut');
  let k = 0;
  for (const ti of times) {
    const dt = t - ti;
    if (dt < -att || dt > dec) continue;
    k = Math.max(k, dt < 0 ? (1 + dt / Math.max(att, 1e-4)) ** 2 : 1 - easeLookup(table, dt / dec));
  }
  return 1 + sc * k;
}

/** `zoom-punch`: scale pulse on beats / hits. */
export const zoomPunchEffect: S47Effect = {
  id: 'zoom-punch', name: 'Zoom punch', hi: 'Beat pe zoom jhatka', category: 'distort',
  description: 'Quick zoom pulses at chosen times (beats, hits, punchlines).',
  tags: ['zoom', 'punch', 'beat', 'impact'],
  schema: sObj({
    times: { type: 'array', title: 'Hit times (s)', items: { type: 'number', minimum: 0 }, default: [0], description: `Up to ${MAX_PUNCHES} times` },
    timeBase: sEnum('Times are', ['clip', 'timeline'] as const, 'clip', 'Clip-local seconds or timeline seconds'),
    scale: sNum('Zoom amount', 0.12, 0, 1), attack: sNum('Attack (s)', 0.05, 0, 0.5, 0.01), decay: sNum('Settle (s)', 0.35, 0.02, 2, 0.01),
    ease: sEnum('Settle easing', ['easeOut', 'pop', 'back', 'linear', 'easeInOut'] as const, 'easeOut'),
    centerX: sNum('Centre X', 0.5, 0, 1), centerY: sNum('Centre Y', 0.45, 0, 1, 0.01, '0 = top'),
    blur: sNum('Impact blur', 0.5, 0, 1),
  }, 'Zoom punch'),
  passes: [{
    shader: SHADER,
    uniforms(p) {
      const times = nums(p.times).slice(0, MAX_PUNCHES);
      const arr = new Array(MAX_PUNCHES).fill(-1e6);
      times.forEach((t, i) => { arr[i] = t; });
      return {
        uTimes: arr, uCount: times.length, uTimeline: p.timeBase === 'timeline' ? 1 : 0, uScale: num(p.scale, 0.12, 0, 2),
        uAttack: num(p.attack, 0.05, 0, 2), uDecay: num(p.decay, 0.35, 0.01, 5), uCenter: [num(p.centerX, 0.5, 0, 1), 1 - num(p.centerY, 0.45, 0, 1)],
        uBlur: num(p.blur, 0.5, 0, 1), uEase: easeTable(p.ease ?? 'easeOut'),
      };
    },
  }],
};
