// CRT / retro TV: barrel curvature, scanlines, RGB aperture mask, chroma offset, edge vignette and
// a deterministic brightness flicker.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

const SHADER = frag(`
uniform float uAmount;
uniform float uLines;      // scanline pairs over the frame height
uniform float uScan;       // scanline darkness 0..1
uniform float uCurve;      // barrel amount
uniform float uMask;       // RGB triad strength
uniform float uChroma;     // px of R/B offset
uniform float uFlicker;
uniform float uSeed;
`, `
void main() {
  vec4 orig = texture(uTex, vUv);
  if (uAmount <= 0.0) { outColor = orig; return; }
  vec2 p = vUv * 2.0 - 1.0;
  float k = uCurve * uAmount;
  p *= 1.0 + k * dot(p, p) * 0.25;
  vec2 uv = p * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { outColor = vec4(mix(orig.rgb, vec3(0.0), uAmount), orig.a); return; }
  vec2 off = vec2(uChroma * pxScale() / uRes.x, 0.0) * uAmount;
  vec3 c = vec3(texture(uTex, uv + off).r, texture(uTex, uv).g, texture(uTex, uv - off).b);
  float y = uv.y * uLines;
  float scan = 1.0 - uScan * (0.5 - 0.5 * cos(6.2831853 * y));
  c *= scan * (1.0 + uScan * 0.35);
  float px = floor(gl_FragCoord.x / max(1.0, pxScale() * 3.0));
  vec3 triad = vec3(mod(px, 3.0) == 0.0 ? 1.0 : 0.0, mod(px, 3.0) == 1.0 ? 1.0 : 0.0, mod(px, 3.0) == 2.0 ? 1.0 : 0.0);
  c *= mix(vec3(1.0), 0.65 + triad * 0.7, uMask);
  vec2 e = smoothstep(vec2(0.0), vec2(0.04), uv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - uv);
  c *= e.x * e.y;
  float f = hash3(vec3(floor(uTime * 30.0), 7.0, floor(uSeed * 9973.0)));
  c *= 1.0 - uFlicker * 0.12 * f;
  outColor = vec4(mix(orig.rgb, clamp(c, 0.0, 1.0), uAmount), orig.a);
}`);

/** `crt`: old TV / monitor look. */
export const crtEffect: S47Effect = {
  id: 'crt', name: 'CRT TV', hi: 'Purana TV', category: 'stylize',
  description: 'Scanlines, curved glass, RGB mask and flicker of an old TV.',
  tags: ['crt', 'retro', 'tv', 'scanlines', 'vhs'],
  schema: sObj({
    amount: sNum('Amount', 1, 0, 1), lines: sNum('Scanlines', 320, 60, 1200, 10), scan: sNum('Scanline strength', 0.45, 0, 1),
    curvature: sNum('Curvature', 0.25, 0, 1), mask: sNum('RGB mask', 0.25, 0, 1), chroma: sNum('Colour offset (px)', 3, 0, 20, 0.5),
    flicker: sNum('Flicker', 0.4, 0, 1),
  }, 'CRT'),
  passes: [{
    shader: SHADER,
    uniforms: (p) => ({
      uAmount: num(p.amount, 1, 0, 1), uLines: num(p.lines, 320, 10, 4000), uScan: num(p.scan, 0.45, 0, 1), uCurve: num(p.curvature, 0.25, 0, 1),
      uMask: num(p.mask, 0.25, 0, 1), uChroma: num(p.chroma, 3, 0, 100), uFlicker: num(p.flicker, 0.4, 0, 1),
    }),
  }],
};
