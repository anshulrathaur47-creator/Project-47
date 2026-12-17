// Halation: film's red-orange glow around bright highlights. A 40-tap golden-angle disc gathers
// bright neighbours (soft threshold) and screens the tinted glow over the image.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, rgb, sColor, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uThreshold;
uniform float uRadius;
uniform float uStrength;
uniform vec3 uTint;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uStrength <= 0.0) { outColor = src; return; }
  float r = uRadius * pxScale();
  const int N = 40;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < N; i++) {
    float a = float(i) * 2.39996323;
    float rr = r * sqrt((float(i) + 0.5) / float(N));
    vec3 s = texture(uTex, vUv + vec2(cos(a), sin(a)) * rr / uRes).rgb;
    acc += s * smoothstep(uThreshold, min(uThreshold + 0.25, 1.0), luma(s));
  }
  vec3 glow = acc / float(N) * uTint * uStrength * 1.6;
  vec3 c = 1.0 - (1.0 - src.rgb) * (1.0 - clamp(glow, 0.0, 1.0)); // screen
  outColor = vec4(c, src.a);
}`);

/** `halation`: warm glow around lights. */
export const halationEffect: S47Effect = {
  id: 'halation', name: 'Halation', hi: 'Lights ke around glow', category: 'finish',
  description: 'Film-style red/orange glow bleeding around bright lights.',
  tags: ['halation', 'glow', 'film', 'bloom'],
  schema: sObj({
    threshold: sNum('Threshold', 0.72, 0, 1), radius: sNum('Radius (px)', 28, 2, 200, 1),
    strength: sNum('Strength', 0.6, 0, 2), tint: sColor('Tint', '#ff4a1a'),
  }, 'Halation'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({ uThreshold: num(p.threshold, 0.72, 0, 1), uRadius: num(p.radius, 28, 0, 500), uStrength: num(p.strength, 0.6, 0, 4), uTint: rgb(p.tint, [1, 0.29, 0.1]) }),
  }],
};
