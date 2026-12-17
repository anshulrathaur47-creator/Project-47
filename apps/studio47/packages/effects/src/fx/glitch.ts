// Digital glitch: horizontal band tearing, block displacement and RGB split, re-rolled `speed`
// times per second from a deterministic hash of (time slot, clip seed). Bursty by design: only some
// slots glitch, more of them as `amount` rises.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAmount;
uniform float uSplit;   // px
uniform float uBlock;   // px block size
uniform float uSpeed;   // re-rolls per second
uniform float uSeed;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  float slot = floor(uTime * uSpeed + 1e-4);
  float sd = floor(uSeed * 65536.0);
  float burst = step(1.0 - uAmount * 0.85, hash3(vec3(slot, 3.0, sd))); // does this slot glitch?
  vec2 uv = vUv;
  float s = pxScale();
  // Band tearing: random band heights, random x shift.
  float bands = 6.0 + 18.0 * hash3(vec3(slot, 5.0, sd));
  float band = floor(uv.y * bands);
  float hb = hash3(vec3(band, slot, sd + 9.0));
  if (hb < 0.35 * uAmount * burst) uv.x += (hash3(vec3(band, slot, sd + 13.0)) - 0.5) * 0.25 * uAmount;
  // Block displacement.
  vec2 blk = floor(vUv * uRes / max(uBlock * s, 2.0));
  float hk = hash3(vec3(blk, slot + sd * 3.0));
  if (hk < 0.08 * uAmount * burst) uv += (vec2(hash3(vec3(blk, slot + 1.0)), hash3(vec3(blk, slot + 2.0))) - 0.5) * 0.08;
  float split = uSplit * s / uRes.x * (0.35 + burst) * uAmount;
  vec4 c = texture(uTex, uv);
  c.r = texture(uTex, uv + vec2(split, 0.0)).r;
  c.b = texture(uTex, uv - vec2(split, 0.0)).b;
  // Occasional colour-inverted block.
  if (hk > 1.0 - 0.02 * uAmount * burst) c.rgb = 1.0 - c.rgb;
  outColor = c;
}`);

/** `glitch`: RGB split, band tearing and block shifts. */
export const glitchEffect: S47Effect = {
  id: 'glitch', name: 'Glitch', hi: 'Glitch / signal kharab', category: 'distort',
  description: 'Digital glitch bursts: RGB split, tearing bands and shifted blocks (deterministic).',
  tags: ['glitch', 'distort', 'rgb split', 'datamosh'],
  schema: sObj({
    amount: sNum('Amount', 0.5, 0, 1), split: sNum('RGB split (px)', 14, 0, 80, 0.5),
    block: sNum('Block size (px)', 64, 8, 400, 1), speed: sNum('Changes per second', 12, 1, 60, 1),
  }, 'Glitch'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({ uAmount: num(p.amount, 0.5, 0, 1), uSplit: num(p.split, 14, 0, 400), uBlock: num(p.block, 64, 2, 2000), uSpeed: num(p.speed, 12, 0.1, 120) }),
  }],
};
