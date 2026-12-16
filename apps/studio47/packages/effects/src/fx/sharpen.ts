// Sharpen: unsharp mask on luminance only (no colour fringes), with a soft threshold that leaves
// flat areas and noise alone.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAmount;
uniform float uRadius;
uniform float uThreshold;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  vec2 o = max(uRadius * pxScale(), 0.5) / uRes;
  // 3x3 Gaussian (1 2 1) at the radius.
  vec3 b = src.rgb * 4.0;
  b += 2.0 * (texture(uTex, vUv + vec2(o.x, 0)).rgb + texture(uTex, vUv - vec2(o.x, 0)).rgb
            + texture(uTex, vUv + vec2(0, o.y)).rgb + texture(uTex, vUv - vec2(0, o.y)).rgb);
  b += texture(uTex, vUv + o).rgb + texture(uTex, vUv - o).rgb
     + texture(uTex, vUv + vec2(o.x, -o.y)).rgb + texture(uTex, vUv + vec2(-o.x, o.y)).rgb;
  b /= 16.0;
  float d = luma(src.rgb) - luma(b);
  float k = smoothstep(uThreshold, uThreshold * 2.0 + 1e-4, abs(d));
  outColor = vec4(clamp(src.rgb + d * uAmount * k, 0.0, 1.0), src.a);
}`);

/** `sharpen`: crisp detail without halos or colour fringes. */
export const sharpenEffect: S47Effect = {
  id: 'sharpen', name: 'Sharpen', hi: 'Tez detail', category: 'finish',
  description: 'Luma unsharp mask with a noise threshold.',
  tags: ['sharpen', 'detail', 'finish'],
  schema: sObj({
    amount: sNum('Amount', 0.6, 0, 3),
    radius: sNum('Radius (px)', 1.2, 0.5, 6, 0.1),
    threshold: sNum('Threshold', 0.01, 0, 0.2, 0.005, 'Ignore tiny differences (noise)'),
  }, 'Sharpen'),
  passes: [{ shader: SHADER, uniforms: (p) => ({ uAmount: num(p.amount, 0.6, 0, 5), uRadius: num(p.radius, 1.2, 0.25, 12), uThreshold: num(p.threshold, 0.01, 0, 0.5) }) }],
};
