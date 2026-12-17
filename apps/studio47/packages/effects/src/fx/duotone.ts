// Duotone: map luminance onto a two-colour (optionally three-colour) gradient.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, rgb, sColor, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform vec3 uShadow;
uniform vec3 uHighlight;
uniform vec3 uMid;
uniform float uUseMid;
uniform float uContrast;
uniform float uAmount;
`, `
void main() {
  vec4 src = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = src; return; }
  float l = clamp(luma(src.rgb), 0.0, 1.0);
  l = clamp((l - 0.5) * (1.0 + uContrast) + 0.5, 0.0, 1.0);
  vec3 c = uUseMid > 0.5 ? (l < 0.5 ? mix(uShadow, uMid, l * 2.0) : mix(uMid, uHighlight, l * 2.0 - 1.0)) : mix(uShadow, uHighlight, l);
  outColor = vec4(mix(src.rgb, c, uAmount), src.a);
}`);

/** `duotone`: poster-style two-colour image. */
export const duotoneEffect: S47Effect = {
  id: 'duotone', name: 'Duotone', hi: 'Do rang poster', category: 'stylize',
  description: 'Maps brightness to two (or three) colours, Spotify-poster style.',
  tags: ['duotone', 'poster', 'stylize'],
  schema: sObj({
    shadow: sColor('Shadow colour', '#1b0b4f'), highlight: sColor('Highlight colour', '#ff8a3d'),
    mid: sColor('Mid colour', '#d6336c'), useMid: { type: 'boolean', title: 'Use mid colour', default: false },
    contrast: sNum('Contrast', 0.15, -1, 2), amount: sNum('Amount', 1, 0, 1),
  }, 'Duotone'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({
      uShadow: rgb(p.shadow, [0.106, 0.043, 0.31]), uHighlight: rgb(p.highlight, [1, 0.54, 0.24]), uMid: rgb(p.mid, [0.84, 0.2, 0.42]),
      uUseMid: p.useMid === true ? 1 : 0, uContrast: num(p.contrast, 0.15, -1, 4), uAmount: num(p.amount, 1, 0, 1),
    }),
  }],
};
