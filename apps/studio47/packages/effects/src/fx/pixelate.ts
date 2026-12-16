// Pixelate / mosaic: snaps to a cell grid centred on the frame; `shape: dots` draws round LED dots.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sEnum, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uSize;   // px at 1080x1920
uniform int uShape;    // 0 squares, 1 dots
uniform float uAmount;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  float s = uSize * pxScale();
  if (s <= 1.0 || uAmount <= 0.0) { outColor = src; return; }
  vec2 px = vUv * uRes - uRes * 0.5;
  vec2 cell = floor(px / s);
  vec2 centre = (cell + 0.5) * s + uRes * 0.5;
  vec4 c = texture(uTex, centre / uRes);
  if (uShape == 1) {
    float d = length(px - (cell + 0.5) * s) / (s * 0.5);
    c.rgb *= 1.0 - smoothstep(0.78, 0.92, d);
  }
  outColor = mix(src, c, uAmount);
}`);

/** `pixelate`: mosaic blocks or LED dots. */
export const pixelateEffect: S47Effect = {
  id: 'pixelate', name: 'Pixelate', hi: 'Pixel / blur censor', category: 'stylize',
  description: 'Mosaic blocks (censor, retro) or round LED dots.',
  tags: ['pixelate', 'mosaic', 'censor', 'retro'],
  schema: sObj({ size: sNum('Block size (px)', 24, 1, 200, 1), shape: sEnum('Shape', ['squares', 'dots'] as const, 'squares'), amount: sNum('Amount', 1, 0, 1) }, 'Pixelate'),
  passes: [{ shader: SHADER, uniforms: (p) => ({ uSize: num(p.size, 24, 1, 1000), uShape: p.shape === 'dots' ? 1 : 0, uAmount: num(p.amount, 1, 0, 1) }) }],
};
