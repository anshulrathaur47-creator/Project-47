// Primary colour correction: exposure, white balance, contrast, highlights/shadows, lift/gamma/gain
// colour wheels, vibrance and saturation in one pass.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { num, sNum, sObj } from '../util/params.ts';

/** Pure hue (0..360 deg) as a zero-luminance RGB offset: the direction a colour wheel pushes. */
export function wheelOffset(hueDeg: number, amount: number): [number, number, number] {
  const h = (((hueDeg % 360) + 360) % 360) / 60;
  const k = (n: number) => Math.min(1, Math.max(0, Math.abs(((h + n) % 6) - 3) - 1));
  const r = k(0), g = k(4), b = k(2);
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [(r - l) * amount, (g - l) * amount, (b - l) * amount];
}

const SHADER = frag(`
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uVibrance;
uniform vec3 uWhite;      // linear-light white-balance multipliers (temperature + tint), luminance-normalised
uniform float uHighlights;
uniform float uShadows;
uniform vec3 uLift;       // per-channel lift (master + wheel)
uniform vec3 uGammaExp;   // per-channel gamma exponent (1 = neutral)
uniform vec3 uGain;       // per-channel gain (1 = neutral)
`, `
vec3 contrastCurve(vec3 c, float k) {
  if (k >= 0.0) {
    vec3 x = c * 2.0 - 1.0;
    vec3 y = sign(x) * (1.0 - pow(1.0 - min(abs(x), 1.0), vec3(1.0 + 2.0 * k)));
    return mix(c, y * 0.5 + 0.5, step(0.0, c) * step(c, vec3(1.0)));
  }
  return 0.5 + (c - 0.5) * (1.0 + k);
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 c = src.rgb;
  // Scene-ish edits in linear light.
  if (uExposure != 0.0 || uWhite != vec3(1.0)) {
    vec3 lin = toLinear(c) * exp2(uExposure) * uWhite;
    c = toSrgb(lin);
  }
  if (uContrast != 0.0) c = contrastCurve(c, uContrast);
  if (uHighlights != 0.0 || uShadows != 0.0) {
    float l = clamp(luma(c), 0.0, 1.0);
    float ws = 1.0 - smoothstep(0.0, 0.6, l);
    float wh = smoothstep(0.4, 1.0, l);
    float dl = uShadows * 0.32 * ws * ws + uHighlights * 0.32 * wh * wh;
    vec3 dir = mix(vec3(1.0), c / max(l, 1e-3), smoothstep(0.02, 0.12, l));
    c += dl * dir;
  }
  if (uLift != vec3(0.0) || uGain != vec3(1.0) || uGammaExp != vec3(1.0)) {
    c = uGain * (c + uLift * (1.0 - c));
    c = pow(max(c, vec3(0.0)), uGammaExp);
  }
  if (uVibrance != 0.0) {
    vec3 hsv = rgb2hsv(c);
    float protect = 1.0 - 0.6 * skinMask(c);
    c = saturateColor(c, 1.0 + uVibrance * (1.0 - hsv.y) * protect);
  }
  if (uSaturation != 1.0) c = saturateColor(c, uSaturation);
  outColor = vec4(clamp(c, 0.0, 1.0), src.a);
}`);

const schema = sObj({
  exposure: sNum('Exposure (stops)', 0, -4, 4, 0.05, 'Brightness in camera stops'),
  contrast: sNum('Contrast', 0, -1, 1, 0.01),
  highlights: sNum('Highlights', 0, -1, 1, 0.01, 'Negative brings back bright sky'),
  shadows: sNum('Shadows', 0, -1, 1, 0.01, 'Positive opens dark areas'),
  temperature: sNum('Temperature', 0, -1, 1, 0.01, 'Negative = cool/blue, positive = warm/orange'),
  tint: sNum('Tint', 0, -1, 1, 0.01, 'Negative = green, positive = magenta'),
  vibrance: sNum('Vibrance', 0, -1, 1, 0.01, 'Boosts dull colours, protects skin'),
  saturation: sNum('Saturation', 1, 0, 2, 0.01),
  lift: sNum('Lift (shadows level)', 0, -0.5, 0.5, 0.005),
  gamma: sNum('Gamma (midtones)', 0, -1, 1, 0.01, 'Positive brightens mids'),
  gain: sNum('Gain (highlights level)', 0, -1, 1, 0.01),
  liftHue: sNum('Lift wheel hue', 210, 0, 360, 1),
  liftAmount: sNum('Lift wheel amount', 0, 0, 1, 0.01),
  gammaHue: sNum('Gamma wheel hue', 30, 0, 360, 1),
  gammaAmount: sNum('Gamma wheel amount', 0, 0, 1, 0.01),
  gainHue: sNum('Gain wheel hue', 40, 0, 360, 1),
  gainAmount: sNum('Gain wheel amount', 0, 0, 1, 0.01),
}, 'Colour');

/** Uniforms of the colour pass (exported for tests / CPU previews). */
export function colorUniforms(p: Record<string, unknown>): Record<string, unknown> {
  const temp = num(p.temperature, 0, -1, 1), tint = num(p.tint, 0, -1, 1);
  // Temperature/tint as linear-light channel gains, normalised to keep luminance.
  let w: [number, number, number] = [1 + 0.32 * temp, 1 - 0.18 * tint, 1 - 0.32 * temp];
  w = [w[0] * (1 + 0.06 * tint), w[1], w[2] * (1 + 0.06 * tint)];
  const wl = 0.2126 * w[0] + 0.7152 * w[1] + 0.0722 * w[2];
  const white = temp === 0 && tint === 0 ? [1, 1, 1] : w.map((x) => x / wl);
  const lw = wheelOffset(num(p.liftHue, 210), num(p.liftAmount, 0, 0, 1) * 0.12);
  const gw = wheelOffset(num(p.gammaHue, 30), num(p.gammaAmount, 0, 0, 1) * 0.5);
  const hw = wheelOffset(num(p.gainHue, 40), num(p.gainAmount, 0, 0, 1) * 0.35);
  const lift = num(p.lift, 0, -0.5, 0.5), gamma = num(p.gamma, 0, -1, 1), gain = num(p.gain, 0, -1, 1);
  return {
    uExposure: num(p.exposure, 0, -8, 8),
    uContrast: num(p.contrast, 0, -1, 1),
    uSaturation: num(p.saturation, 1, 0, 4),
    uVibrance: num(p.vibrance, 0, -1, 1),
    uWhite: white,
    uHighlights: num(p.highlights, 0, -1, 1),
    uShadows: num(p.shadows, 0, -1, 1),
    uLift: lw.map((x) => x + lift),
    // Positive gamma brightens mids: exponent < 1. Wheel offsets tilt per channel.
    uGammaExp: gw.map((x) => Math.pow(2, -(gamma + x))),
    uGain: hw.map((x) => Math.max(0, 1 + gain + x)),
  };
}

/** `color`: the main primary-correction effect. */
export const colorEffect: S47Effect = {
  id: 'color', name: 'Colour correction', hi: 'Rang theek karo', category: 'color', schema,
  description: 'Exposure, white balance, contrast, highlights/shadows, colour wheels, vibrance and saturation.',
  tags: ['color', 'grade', 'exposure', 'white balance', 'saturation'],
  passes: [{ shader: SHADER, uniforms: (p) => colorUniforms(p) }],
};
/** `grade`: alias of `color` (older templates and the core fixtures use this id). */
export const gradeEffect: S47Effect = { ...colorEffect, id: 'grade', name: 'Grade (colour)' };
