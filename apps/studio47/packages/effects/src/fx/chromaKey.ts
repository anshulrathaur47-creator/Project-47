// Chroma key: alpha from the distance between the pixel's and the key colour's chroma (Cb, Cr in
// BT.709 YCbCr), so brightness changes in the screen (shadows, wrinkles) key evenly. Spill
// suppression desaturates pixels whose chroma still points towards the key colour.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, rgb, sColor, sNum, sObj } from '../util/params.ts';

/** BT.709 chroma (Cb, Cr) of an RGB colour in 0..1. */
export function chroma709(c: readonly number[]): [number, number] {
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return [(c[2] - y) / 1.8556, (c[0] - y) / 1.5748];
}
/** CPU mirror of the key alpha (for tests and UI previews). */
export function keyAlpha(c: readonly number[], key: readonly number[], similarity: number, smoothness: number): number {
  const a = chroma709(c), b = chroma709(key);
  const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const base = d - similarity * 0.5;
  return Math.pow(Math.min(1, Math.max(0, base / Math.max(smoothness * 0.5, 1e-4))), 1.5);
}

const SHADER = frag(`
uniform vec3 uKey;
uniform float uSimilarity;
uniform float uSmoothness;
uniform float uSpill;
uniform float uAmount;
uniform float uShowMatte;
`, `
vec2 cbcr(vec3 c) { float y = luma(c); return vec2((c.b - y) / 1.8556, (c.r - y) / 1.5748); }
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  vec2 k = cbcr(uKey);
  float d = distance(cbcr(src.rgb), k);
  float base = d - uSimilarity * 0.5;
  float a = pow(clamp(base / max(uSmoothness * 0.5, 1e-4), 0.0, 1.0), 1.5);
  vec3 c = src.rgb;
  if (uSpill > 0.0) {
    // Only chroma pointing towards the key spills; desaturate it proportionally.
    vec2 kd = normalize(k + 1e-6);
    float toward = max(dot(cbcr(c), kd), 0.0) / max(length(k), 1e-3);
    float s = clamp(toward * uSpill * 1.5 * (1.0 - a * 0.5), 0.0, 1.0);
    c = mix(c, vec3(luma(c)), s);
  }
  float alpha = mix(1.0, a, uAmount) * src.a;
  if (uShowMatte > 0.5) { outColor = vec4(vec3(alpha), 1.0); return; }
  outColor = vec4(mix(src.rgb, c, uAmount), alpha);
}`);

/** `chroma-key`: remove a green/blue screen. */
export const chromaKeyEffect: S47Effect = {
  id: 'chroma-key', name: 'Chroma key', hi: 'Green screen hatao', category: 'key',
  description: 'Removes a green or blue screen with even keying and spill cleanup.',
  tags: ['key', 'green screen', 'chroma', 'blue screen'],
  schema: sObj({
    keyColor: sColor('Screen colour', '#00b140'),
    similarity: sNum('Similarity', 0.35, 0, 1, 0.005, 'Higher removes more of the screen'),
    smoothness: sNum('Smoothness', 0.12, 0.001, 1, 0.005, 'Soft edge width'),
    spill: sNum('Spill cleanup', 0.5, 0, 1),
    amount: sNum('Amount', 1, 0, 1),
    showMatte: { type: 'boolean', title: 'Show matte (B/W)', default: false },
  }, 'Chroma key'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({
      uKey: rgb(p.keyColor, [0, 0.694, 0.251]), uSimilarity: num(p.similarity, 0.35, 0, 1), uSmoothness: num(p.smoothness, 0.12, 0.001, 1),
      uSpill: num(p.spill, 0.5, 0, 1), uAmount: num(p.amount, 1, 0, 1), uShowMatte: p.showMatte === true ? 1 : 0,
    }),
  }],
};
