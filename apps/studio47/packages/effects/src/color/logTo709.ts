// Camera log → Rec.709 display: decode the published log curve to scene linear, convert the camera
// gamut to Rec.709 primaries (matrix from published chromaticities), filmic tone map, 2.4 gamma.
// APPROXIMATE technical transforms (not manufacturer LUTs): an official .cube via the `lut` effect
// is more accurate when you have one.
import type { S47Effect } from '../types.ts';
import { frag } from '../glsl/common.ts';
import { enumIndex, num, oneOf, sEnum, sNum, sObj } from '../util/params.ts';

export const LOG_PROFILES = ['slog3', 'vlog', 'clog3', 'applelog', 'flog'] as const;
export type LogProfile = (typeof LOG_PROFILES)[number];
export const LOG_LABELS: Record<LogProfile, string> = {
  slog3: 'Sony S-Log3 / S-Gamut3.Cine', vlog: 'Panasonic V-Log / V-Gamut', clog3: 'Canon Log 3 / Cinema Gamut',
  applelog: 'Apple Log (iPhone) / Rec.2020', flog: 'Fujifilm F-Log / F-Gamut',
};

type XY = [number, number];
const D65: XY = [0.3127, 0.329];
const REC709: XY[] = [[0.64, 0.33], [0.30, 0.60], [0.15, 0.06]];
const GAMUTS: Record<LogProfile, XY[]> = {
  slog3: [[0.766, 0.275], [0.225, 0.800], [0.089, -0.087]], // S-Gamut3.Cine
  vlog: [[0.730, 0.280], [0.165, 0.840], [0.100, -0.030]], // V-Gamut
  clog3: [[0.740, 0.270], [0.170, 1.140], [0.080, -0.100]], // Cinema Gamut
  applelog: [[0.708, 0.292], [0.170, 0.797], [0.131, 0.046]], // Rec.2020
  flog: [[0.708, 0.292], [0.170, 0.797], [0.131, 0.046]], // F-Gamut = Rec.2020 primaries
};

type M3 = number[]; // row-major 3x3
const mul = (a: M3, b: M3): M3 => {
  const o: M3 = new Array(9).fill(0);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
  return o;
};
function inv(m: M3): M3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((x) => x / det);
}
/** RGB→XYZ matrix (row-major) for primaries + D65 white. */
export function rgbToXyz(prim: XY[], white: XY = D65): M3 {
  const col = ([x, y]: XY) => [x / y, 1, (1 - x - y) / y];
  const P = [col(prim[0]), col(prim[1]), col(prim[2])]; // columns
  const Pm: M3 = [P[0][0], P[1][0], P[2][0], P[0][1], P[1][1], P[2][1], P[0][2], P[1][2], P[2][2]];
  const W = col(white);
  const Pi = inv(Pm);
  const S = [0, 1, 2].map((r) => Pi[r * 3] * W[0] + Pi[r * 3 + 1] * W[1] + Pi[r * 3 + 2] * W[2]);
  return Pm.map((v, idx) => v * S[idx % 3]);
}
/** Camera gamut → Rec.709 linear (row-major). */
export function gamutTo709(p: LogProfile): M3 { return mul(inv(rgbToXyz(REC709)), rgbToXyz(GAMUTS[p])); }

const ireToCode = (v: number) => (64 + 876 * v) / 1023;
/** Decode one log code value (0..1 file value) to scene-linear (0.18 = mid grey). */
export function decodeLog(p: LogProfile, v: number): number {
  switch (p) {
    case 'slog3': {
      const x = ireToCode(v);
      return x >= 171.2102946929 / 1023 ? Math.pow(10, (x * 1023 - 420) / 261.5) * 0.19 - 0.01 : (x * 1023 - 95) * 0.01125 / (171.2102946929 - 95);
    }
    case 'vlog': {
      const x = ireToCode(v);
      return x < 0.181 ? (x - 0.125) / 5.6 : Math.pow(10, (x - 0.598206) / 0.241514) - 0.00873;
    }
    case 'clog3': {
      const x = v;
      const y = x < 0.097465473 ? -(Math.pow(10, (0.12783901 - x) / 0.36726845) - 1) / 14.98325
        : x <= 0.15277891 ? (x - 0.12512219) / 1.9754798 : (Math.pow(10, (x - 0.12240537) / 0.36726845) - 1) / 14.98325;
      return y * 0.9;
    }
    case 'applelog': {
      const R0 = -0.05641088, Rt = 0.01, c = 47.28711236, b = 0.00964052, g = 0.08550479, be = 0.69336945;
      const Pt = c * (Rt - R0) ** 2;
      return v >= Pt ? Math.pow(2, (v - be) / g) - b : v > 0 ? Math.sqrt(v / c) + R0 : R0;
    }
    case 'flog': {
      const a = 0.555556, b = 0.009468, c = 0.344676, d = 0.790453, e = 8.735631, f = 0.092864;
      return v >= 0.100537775223865 ? (Math.pow(10, (v - d) / c) - b) / a : (v - f) / e;
    }
  }
}
/** Filmic display transform: scene linear → display (2.4 gamma encoded). */
export function filmic(lin: number): number {
  const x = Math.max(lin, 0) * 1.1;
  const y = (x * (1 + x / 16)) / (1 + x);
  return Math.pow(Math.min(1, Math.max(0, y)), 1 / 2.4);
}
/** Full CPU transform of one RGB triplet (for tests and baking LUTs). */
export function logTo709Cpu(p: LogProfile, rgb: readonly number[], exposure = 0): [number, number, number] {
  const lin = rgb.map((v) => decodeLog(p, v) * Math.pow(2, exposure));
  const m = gamutTo709(p);
  const o = [0, 1, 2].map((r) => Math.max(0, m[r * 3] * lin[0] + m[r * 3 + 1] * lin[1] + m[r * 3 + 2] * lin[2]));
  return [filmic(o[0]), filmic(o[1]), filmic(o[2])];
}

const SHADER = frag(`
uniform int uProfile;
uniform mat3 uGamut;   // camera gamut -> Rec.709 linear
uniform float uExposure;
uniform float uAmount;
uniform int uToneMap;  // 0 filmic, 1 clip (plain 2.4 gamma)
`, `
float ireToCode(float v) { return (64.0 + 876.0 * v) / 1023.0; }
float decodeLog(float v) {
  if (uProfile == 0) {
    float x = ireToCode(v);
    return x >= 171.2102946929 / 1023.0 ? pow(10.0, (x * 1023.0 - 420.0) / 261.5) * 0.19 - 0.01 : (x * 1023.0 - 95.0) * 0.01125 / (171.2102946929 - 95.0);
  } else if (uProfile == 1) {
    float x = ireToCode(v);
    return x < 0.181 ? (x - 0.125) / 5.6 : pow(10.0, (x - 0.598206) / 0.241514) - 0.00873;
  } else if (uProfile == 2) {
    float y = v < 0.097465473 ? -(pow(10.0, (0.12783901 - v) / 0.36726845) - 1.0) / 14.98325
      : v <= 0.15277891 ? (v - 0.12512219) / 1.9754798 : (pow(10.0, (v - 0.12240537) / 0.36726845) - 1.0) / 14.98325;
    return y * 0.9;
  } else if (uProfile == 3) {
    const float R0 = -0.05641088, Rt = 0.01, c = 47.28711236, b = 0.00964052, g = 0.08550479, be = 0.69336945;
    float Pt = c * (Rt - R0) * (Rt - R0);
    return v >= Pt ? exp2((v - be) / g) - b : v > 0.0 ? sqrt(v / c) + R0 : R0;
  }
  const float a = 0.555556, b = 0.009468, c = 0.344676, d = 0.790453, e = 8.735631, f = 0.092864;
  return v >= 0.100537775223865 ? (pow(10.0, (v - d) / c) - b) / a : (v - f) / e;
}
float display(float lin) {
  float x = max(lin, 0.0);
  if (uToneMap == 0) { x *= 1.1; x = x * (1.0 + x / 16.0) / (1.0 + x); }
  return pow(clamp(x, 0.0, 1.0), 1.0 / 2.4);
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 lin = vec3(decodeLog(src.r), decodeLog(src.g), decodeLog(src.b)) * exp2(uExposure);
  vec3 o = max(uGamut * lin, vec3(0.0));
  vec3 c = vec3(display(o.r), display(o.g), display(o.b));
  outColor = vec4(mix(src.rgb, c, uAmount), src.a);
}`);

/** Column-major mat3 for GLSL from a row-major matrix. */
export const colMajor = (m: M3) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** `log-to-709`: convert flat camera log footage to normal-looking Rec.709. */
export const logTo709Effect: S47Effect = {
  id: 'log-to-709', name: 'Log to Rec.709', hi: 'Log footage normal karo', category: 'color',
  description: 'Approximate S-Log3, V-Log, C-Log3, Apple Log and F-Log to Rec.709 conversion with a soft filmic roll-off.',
  tags: ['color', 'log', 'camera', 'input transform'],
  schema: sObj({
    profile: sEnum('Camera log', LOG_PROFILES, 'applelog', 'Which log curve the footage was shot in', LOG_PROFILES.map((p) => LOG_LABELS[p])),
    exposure: sNum('Exposure (stops)', 0, -3, 3, 0.05),
    toneMap: sEnum('Highlights', ['filmic', 'clip'] as const, 'filmic', 'Filmic rolls off highlights softly'),
    amount: sNum('Amount', 1, 0, 1),
  }, 'Log to Rec.709'),
  passes: [{
    shader: SHADER,
    uniforms(p) {
      const prof = oneOf(p.profile, LOG_PROFILES, 'applelog');
      return {
        uProfile: LOG_PROFILES.indexOf(prof), uGamut: colMajor(gamutTo709(prof)), uExposure: num(p.exposure, 0, -6, 6),
        uAmount: num(p.amount, 1, 0, 1), uToneMap: enumIndex(p.toneMap, ['filmic', 'clip']),
      };
    },
  }],
};
