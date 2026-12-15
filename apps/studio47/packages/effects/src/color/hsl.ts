// HSL secondary: 8 hue bands (reds … magentas), each with hue shift, saturation and luminance.
// Band weights form a partition of unity around the hue circle, so neighbouring bands blend with no
// seams; greys (no saturation) are never touched.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';
import type { JSONSchema } from '@s47/core';

export const HSL_BANDS = [
  { key: 'reds', hue: 0, label: 'Reds', hi: 'Laal' },
  { key: 'oranges', hue: 30, label: 'Oranges', hi: 'Narangi' },
  { key: 'yellows', hue: 60, label: 'Yellows', hi: 'Peela' },
  { key: 'greens', hue: 120, label: 'Greens', hi: 'Hara' },
  { key: 'aquas', hue: 180, label: 'Aquas', hi: 'Aasmani' },
  { key: 'blues', hue: 225, label: 'Blues', hi: 'Neela' },
  { key: 'purples', hue: 270, label: 'Purples', hi: 'Baingani' },
  { key: 'magentas', hue: 315, label: 'Magentas', hi: 'Gulabi' },
] as const;
/** Max hue rotation at ±1 (degrees). */
export const HSL_MAX_SHIFT = 30;

/** Uniforms: band centres (8 floats) and per-band (hue°, sat, lum) adjustments (24 floats). */
export function hslUniforms(p: Record<string, unknown>): { uCenters: number[]; uAdj: number[]; uAmount: number } {
  const uAdj: number[] = [];
  for (const b of HSL_BANDS) uAdj.push(num(p[`${b.key}Hue`], 0, -1, 1) * HSL_MAX_SHIFT, num(p[`${b.key}Sat`], 0, -1, 1), num(p[`${b.key}Lum`], 0, -1, 1));
  return { uCenters: HSL_BANDS.map((b) => b.hue), uAdj, uAmount: num(p.amount, 1, 0, 1) };
}

const SHADER = frag(`
uniform float uCenters[8];
uniform vec3 uAdj[8];
uniform float uAmount;
`, `
// Weight of band i at hue h: linear tent between neighbouring centres (sums to 1), smoothed.
float bandWeight(int i, float h) {
  float c = uCenters[i];
  float prev = uCenters[(i + 7) % 8];
  float next = uCenters[(i + 1) % 8];
  float d = hueDelta(h, c);
  float span = d >= 0.0 ? mod(next - c + 360.0, 360.0) : mod(c - prev + 360.0, 360.0);
  float x = clamp(1.0 - abs(d) / max(span, 1.0), 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 hsv = rgb2hsv(src.rgb);
  float wsum = 0.0;
  vec3 adj = vec3(0.0);
  for (int i = 0; i < 8; i++) { float w = bandWeight(i, hsv.x); wsum += w; adj += w * uAdj[i]; }
  adj /= max(wsum, 1e-5);
  float chroma = smoothstep(0.0, 0.12, hsv.y);
  adj *= chroma * uAmount;
  if (adj == vec3(0.0)) { outColor = src; return; }
  vec3 c = hsv2rgb(vec3(hsv.x + adj.x, clamp(hsv.y * (1.0 + adj.y), 0.0, 1.0), hsv.z));
  // Luminance: scale towards white/black keeping hue; strength follows the band's saturation.
  float l = adj.z;
  c = l >= 0.0 ? mix(c, vec3(1.0), l * 0.5) : c * (1.0 + l * 0.6);
  outColor = vec4(clamp(c, 0.0, 1.0), src.a);
}`);

const props: Record<string, JSONSchema> = { amount: sNum('Amount', 1, 0, 1) };
for (const b of HSL_BANDS) {
  props[`${b.key}Hue`] = sNum(`${b.label} hue`, 0, -1, 1, 0.01, `${b.hi}: hue shift (±${HSL_MAX_SHIFT}°)`);
  props[`${b.key}Sat`] = sNum(`${b.label} saturation`, 0, -1, 1, 0.01, `${b.hi}: saturation`);
  props[`${b.key}Lum`] = sNum(`${b.label} luminance`, 0, -1, 1, 0.01, `${b.hi}: brightness`);
}

/** `hsl`: per-colour hue / saturation / luminance. */
export const hslEffect: S47Effect = {
  id: 'hsl', name: 'HSL', hi: 'Har rang alag', category: 'color', schema: sObj(props, 'HSL'),
  description: 'Shift hue, saturation and brightness of 8 colour bands (e.g. bluer sky, greener leaves).',
  tags: ['color', 'hsl', 'secondary'],
  passes: [{ shader: SHADER, uniforms: (p) => hslUniforms(p) }],
};
