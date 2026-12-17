// Letterbox: cinematic bars. Ratio presets (2.39:1 scope, 2:1, 1.85:1) or fixed 10% bars; `amount`
// slides the bars in (keyframe it for an animated open).
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, oneOf, rgb, sColor, sEnum, sNum, sObj } from '../util/params.ts';

export const LETTERBOX_MODES = ['2.39', '2.0', '1.85', '10%', 'custom'] as const;

/** Bar height of each bar as a fraction of the frame height. */
export function letterboxBar(mode: string, w: number, h: number, custom = 2.39): number {
  if (mode === '10%') return 0.1;
  const ratio = mode === 'custom' ? custom : Number(mode) || 2.39;
  const visible = Math.min(h, w / Math.max(ratio, 0.1));
  return Math.max(0, (h - visible) / 2 / h);
}

const SHADER = frag(`
uniform float uBar;      // each bar, fraction of height
uniform float uAmount;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uSoft;     // px
uniform float uVertical; // 1 = side bars (pillarbox)
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  float bar = uBar * uAmount;
  if (bar <= 0.0 || uOpacity <= 0.0) { outColor = src; return; }
  float coord = uVertical > 0.5 ? vUv.x : vUv.y;
  float size = uVertical > 0.5 ? uRes.x : uRes.y;
  float d = min(coord, 1.0 - coord) * size;        // px from the nearest edge
  float edge = bar * size;
  float s = max(uSoft * pxScale(), 0.5);
  float w = 1.0 - smoothstep(edge - s, edge + s, d);
  outColor = vec4(mix(src.rgb, uColor, w * uOpacity), max(src.a, w * uOpacity));
}`);

/** `letterbox`: cinema bars (2.39:1 etc. or 10%). */
export const letterboxEffect: S47Effect = {
  id: 'letterbox', name: 'Letterbox bars', hi: 'Cinema patti', category: 'finish',
  description: 'Black cinema bars: 2.39:1, 2:1, 1.85:1 or fixed 10%. Animate amount for a slide-in.',
  tags: ['letterbox', 'bars', 'cinematic'],
  schema: sObj({
    mode: sEnum('Bars', LETTERBOX_MODES, '10%', undefined, ['2.39:1 scope', '2:1', '1.85:1', '10% bars', 'Custom ratio']),
    ratio: sNum('Custom ratio', 2.39, 0.5, 4, 0.01),
    amount: sNum('Amount', 1, 0, 1, 0.01, 'Keyframe 0→1 to slide the bars in'),
    color: sColor('Colour', '#000000'),
    opacity: sNum('Opacity', 1, 0, 1),
    softness: sNum('Edge softness (px)', 0.5, 0, 40, 0.5),
    sides: sEnum('Direction', ['top-bottom', 'left-right'] as const, 'top-bottom'),
  }, 'Letterbox'),
  passes: [{
    shader: SHADER,
    uniforms(p, c) {
      const mode = oneOf(p.mode, LETTERBOX_MODES, '10%');
      const side = p.sides === 'left-right';
      const w = c?.width || 1080, h = c?.height || 1920;
      // Pillarbox uses the same ratio on the other axis.
      const bar = side ? letterboxBar(mode, h, w, num(p.ratio, 2.39, 0.5, 4)) : letterboxBar(mode, w, h, num(p.ratio, 2.39, 0.5, 4));
      return {
        uBar: bar, uAmount: num(p.amount, 1, 0, 1), uColor: rgb(p.color, [0, 0, 0]), uOpacity: num(p.opacity, 1, 0, 1),
        uSoft: num(p.softness, 0.5, 0, 200), uVertical: side ? 1 : 0,
      };
    },
  }],
};
