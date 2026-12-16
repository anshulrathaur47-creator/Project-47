// Gaussian blur, separable in two passes (horizontal, then vertical). Up to 24 taps per side with a
// stride that grows with the radius, so large blurs stay cheap; samples are alpha-premultiplied so
// transparent edges (keyed footage, stickers) do not bleed dark fringes.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

/** Taps per side of one pass. */
export const BLUR_TAPS = 24;

/** Normalised 1D Gaussian weights for offsets 0..taps (sigma in tap units). For tests / CPU previews. */
export function gaussianWeights(sigma: number, taps = BLUR_TAPS): number[] {
  const w: number[] = [];
  for (let i = 0; i <= taps; i++) w.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
  const sum = w[0] + 2 * w.slice(1).reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}

const SHADER = frag(`
uniform vec2 uDir;      // (1,0) horizontal pass, (0,1) vertical pass
uniform float uRadius;  // px at 1080x1920
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  float r = uRadius * pxScale();
  if (r < 0.25) { outColor = src; return; }
  float sigma = max(r / 2.0, 0.3);
  float stride = max(1.0, ceil(3.0 * sigma / ${BLUR_TAPS}.0));
  vec2 stepUv = uDir * stride / uRes;
  vec4 acc = premul(src);
  float wsum = 1.0;
  for (int i = 1; i <= ${BLUR_TAPS}; i++) {
    float x = float(i) * stride;
    if (x > 3.0 * sigma + stride) break;
    float w = exp(-(x * x) / (2.0 * sigma * sigma));
    acc += w * (premul(texture(uTex, vUv + stepUv * float(i))) + premul(texture(uTex, vUv - stepUv * float(i))));
    wsum += 2.0 * w;
  }
  outColor = unpremul(acc / wsum);
}`);

const radius = (p: Record<string, unknown>) => num(p.radius, 12, 0, 200);

/** `blur`: smooth Gaussian blur (two passes). */
export const blurEffect: S47Effect = {
  id: 'blur', name: 'Gaussian blur', hi: 'Dhundla karo', category: 'blur',
  description: 'Smooth Gaussian blur, fast even at large radii.',
  tags: ['blur', 'gaussian', 'soft', 'background'],
  schema: sObj({ radius: sNum('Radius (px)', 12, 0, 200, 0.5) }, 'Blur'),
  passes: [
    { shader: SHADER, uniforms: (p) => ({ uDir: [1, 0], uRadius: radius(p) }) },
    { shader: SHADER, uniforms: (p) => ({ uDir: [0, 1], uRadius: radius(p) }) },
  ],
};
/** Alias id used by templates: `gaussian-blur`. */
export const gaussianBlurEffect: S47Effect = { ...blurEffect, id: 'gaussian-blur', name: 'Gaussian blur' };
