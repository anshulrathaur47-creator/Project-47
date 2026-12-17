// Radial blur: `zoom` streaks towards/away from a centre (punch-in energy), `spin` rotates around
// it. Centre is in image coordinates (0,0 = top-left).
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sEnum, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform vec2 uCenter;   // GL uv (y up)
uniform float uAmount;  // zoom: fraction of distance; spin: radians * 0.5
uniform int uMode;      // 0 zoom, 1 spin
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  const int N = 32;
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 p = (vUv - uCenter) * asp;
  vec4 acc = vec4(0.0); float ws = 0.0;
  for (int i = 0; i < N; i++) {
    float t = float(i) / float(N - 1);
    vec2 q;
    if (uMode == 0) q = p * (1.0 - uAmount * t);
    else { float a = (t - 0.5) * uAmount * 0.8; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; }
    float w = 1.0 - t * 0.5;
    acc += w * premul(texture(uTex, q / asp + uCenter));
    ws += w;
  }
  outColor = unpremul(acc / ws);
}`);

/** `radial-blur`: zoom or spin blur around a point. */
export const radialBlurEffect: S47Effect = {
  id: 'radial-blur', name: 'Radial / zoom blur', hi: 'Zoom blur', category: 'blur',
  description: 'Zoom streaks into a point (punch-in energy) or a spin blur around it.',
  tags: ['blur', 'zoom', 'radial', 'spin'],
  schema: sObj({
    mode: sEnum('Mode', ['zoom', 'spin'] as const, 'zoom'),
    amount: sNum('Amount', 0.15, 0, 1),
    centerX: sNum('Centre X', 0.5, 0, 1), centerY: sNum('Centre Y', 0.5, 0, 1, 0.01, '0 = top'),
  }, 'Radial blur'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({ uCenter: [num(p.centerX, 0.5, -1, 2), 1 - num(p.centerY, 0.5, -1, 2)], uAmount: num(p.amount, 0.15, 0, 1), uMode: p.mode === 'spin' ? 1 : 0 }),
  }],
};
