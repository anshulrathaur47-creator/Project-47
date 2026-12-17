// Vignette: darken (or tint) the frame edges. Distance is measured in pixel space so the falloff is
// a true circle on 9:16 at roundness 1 and follows the frame shape at roundness 0.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, rgb, sColor, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAmount;
uniform float uSize;
uniform float uSoftness;
uniform float uRoundness;
uniform vec3 uColor;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  vec2 p = (vUv - 0.5) * 2.0;
  float ax = mix(1.0, uRes.x / max(uRes.y, 1.0), uRoundness);
  vec2 q = p * vec2(ax, 1.0);
  // Rounded-rectangle metric at roundness 0 (super-ellipse), circle at 1.
  float e = mix(6.0, 2.0, uRoundness);
  vec2 aq = abs(q) / vec2(ax, 1.0);
  float d = pow(pow(aq.x, e) + pow(aq.y, e), 1.0 / e);
  d = mix(d, length(q) / length(vec2(ax, 1.0)) * 1.41421356, uRoundness);
  float w = smoothstep(uSize, uSize + max(uSoftness, 1e-3), d) * uAmount;
  outColor = vec4(mix(src.rgb, uColor, w), src.a);
}`);

/** `vignette`: soft dark (or coloured) edges that pull the eye to the centre. */
export const vignetteEffect: S47Effect = {
  id: 'vignette', name: 'Vignette', hi: 'Kinare dark', category: 'finish',
  description: 'Soft darkening towards the edges; round or frame-shaped, any colour.',
  tags: ['vignette', 'finish', 'cinematic'],
  schema: sObj({
    amount: sNum('Amount', 0.35, 0, 1),
    size: sNum('Size', 0.65, 0, 1.5, 0.01, 'Where the darkening starts (0 = centre)'),
    softness: sNum('Softness', 0.6, 0.02, 1.5),
    roundness: sNum('Roundness', 1, 0, 1, 0.01, '1 = circle, 0 = follows the frame'),
    color: sColor('Colour', '#000000'),
  }, 'Vignette'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({
      uAmount: num(p.amount, 0.35, 0, 1), uSize: num(p.size, 0.65, 0, 2), uSoftness: num(p.softness, 0.6, 0.02, 2),
      uRoundness: num(p.roundness, 1, 0, 1), uColor: rgb(p.color, [0, 0, 0]),
    }),
  }],
};
