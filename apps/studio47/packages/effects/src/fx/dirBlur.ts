// Directional (motion) blur: average along a line through the pixel at an angle. Tent-weighted
// samples centred on the pixel, premultiplied.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAngle;   // degrees, 0 = horizontal
uniform float uLength;  // px at 1080x1920 (total streak length)
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  float len = uLength * pxScale();
  if (len < 0.5) { outColor = src; return; }
  float a = radians(uAngle);
  vec2 d = vec2(cos(a), sin(a)) * len / uRes;
  const int N = 32;
  vec4 acc = vec4(0.0); float ws = 0.0;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5) / float(N) - 0.5;
    float w = 1.0 - abs(t) * 1.2;
    acc += w * premul(texture(uTex, vUv + d * t));
    ws += w;
  }
  outColor = unpremul(acc / ws);
}`);

/** `dir-blur`: motion blur in one direction. */
export const dirBlurEffect: S47Effect = {
  id: 'dir-blur', name: 'Directional blur', hi: 'Speed blur', category: 'blur',
  description: 'Motion blur along an angle: speed streaks, whip feel.',
  tags: ['blur', 'motion', 'speed'],
  schema: sObj({ angle: sNum('Angle (°)', 0, -180, 180, 1), length: sNum('Length (px)', 40, 0, 400, 1) }, 'Directional blur'),
  passes: [{ shader: SHADER, uniforms: (p) => ({ uAngle: num(p.angle, 0, -360, 360), uLength: num(p.length, 40, 0, 1000) }) }],
};
