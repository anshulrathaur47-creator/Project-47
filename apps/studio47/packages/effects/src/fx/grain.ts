// Film grain: deterministic per (pixel cell, frame, clip seed) via an integer PCG hash, so preview
// and export produce identical noise. Strongest in the midtones like real film.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAmount;
uniform float uSize;
uniform float uColored;
uniform float uFps;
uniform float uSeed;
`, `
float grainAt(vec2 cell, float frame, float ch) {
  float s = floor(uSeed * 65536.0);
  // Sum of two uniforms: a triangular distribution (softer than white noise).
  return hash3(vec3(cell, frame * 3.0 + ch + s * 11.0)) + hash3(vec3(cell + 31.0, frame * 3.0 + ch + 101.0 + s)) - 1.0;
}
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  float size = max(1.0, uSize * pxScale());
  vec2 cell = floor(gl_FragCoord.xy / size);
  float frame = uFps > 0.0 ? floor(uTime * uFps + 1e-4) : 0.0;
  float m = grainAt(cell, frame, 0.0);
  vec3 n = vec3(m);
  if (uColored > 0.0) n = mix(n, vec3(m, grainAt(cell, frame, 1.0), grainAt(cell, frame, 2.0)), uColored);
  float l = luma(src.rgb);
  float resp = 0.3 + 2.8 * l * (1.0 - l);
  outColor = vec4(clamp(src.rgb + n * uAmount * 0.18 * resp, 0.0, 1.0), src.a);
}`);

/** `grain`: organic, deterministic film grain. */
export const grainEffect: S47Effect = {
  id: 'grain', name: 'Film grain', hi: 'Film wala grain', category: 'finish',
  description: 'Deterministic film grain, strongest in the midtones; mono or colour.',
  tags: ['grain', 'film', 'texture', 'finish'],
  schema: sObj({
    amount: sNum('Amount', 0.3, 0, 1),
    size: sNum('Size (px)', 1.6, 1, 8, 0.1),
    colored: sNum('Colour grain', 0, 0, 1),
    fps: sNum('Grain speed (fps)', 24, 0, 60, 1, '0 = frozen grain'),
  }, 'Grain'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({ uAmount: num(p.amount, 0.3, 0, 2), uSize: num(p.size, 1.6, 1, 16), uColored: num(p.colored, 0, 0, 1), uFps: num(p.fps, 24, 0, 120) }),
  }],
};
