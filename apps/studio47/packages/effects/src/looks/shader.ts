// The single look shader. Every one of the 39 looks is a uniform set for this program (see defs.ts
// and math.ts, which mirrors this GLSL line by line).
import { frag } from '../glsl/common.ts';

export const LOOK_SHADER = frag(`
uniform mat3 uMix;
uniform vec3 uWb;
uniform float uBleach;
uniform float uMono;
uniform vec3 uBlack;
uniform vec3 uWhite;
uniform vec3 uGamma;
uniform vec2 uShoulder;
uniform vec3 uCurve;
uniform float uPivot;
uniform vec3 uShadows;
uniform vec3 uMids;
uniform vec3 uHighs;
uniform vec4 uHueQ[4];   // centre, width, shift, saturation x
uniform float uHueV[4];  // value x
uniform vec2 uKeep;      // centre, width (0 = off)
uniform float uSat;
uniform vec3 uMul;
uniform vec3 uAdd;
uniform float uIntensity;
uniform float uProtect;
uniform float uGrain;
uniform float uGrainSize;
uniform float uHalation;
uniform vec3 uHalationTint;
uniform float uSeed;
`, `
float scurve(float x, float k, float p) {
  x = clamp(x, 0.0, 1.0);
  if (k == 0.0) return x;
  const float PI = 3.141592653589793;
  if (x < p) { float t = x / p; return x - sin(PI * t) * p * k / PI; }
  float t = (x - p) / (1.0 - p);
  return x + sin(PI * t) * (1.0 - p) * k / PI;
}
vec3 lookCore(vec3 cin) {
  vec3 c = uMix * cin; // uMix arrives column-major (GLSL layout) from the row-major def
  c *= uWb;
  if (uBleach > 0.0) {
    float l = luma(c);
    vec3 ov = mix(2.0 * c * l, 1.0 - 2.0 * (1.0 - c) * (1.0 - l), step(0.5, c));
    c = c + (ov - c) * 0.6 * uBleach;
  }
  if (uMono > 0.0) c = mix(c, vec3(luma(c)), uMono);
  c = uBlack + (uWhite - uBlack) * pow(clamp(c, 0.0, 1.0), uGamma);
  if (uShoulder.y > 0.0) {
    vec3 x = clamp(c, 0.0, 1.0);
    vec3 u = max(x - uShoulder.x, 0.0);
    c = x - uShoulder.y * u * u / (2.0 * (1.0 - uShoulder.x));
  }
  c = vec3(scurve(c.r, uCurve.r, uPivot), scurve(c.g, uCurve.g, uPivot), scurve(c.b, uCurve.b, uPivot));
  {
    float l = clamp(luma(c), 0.0, 1.0);
    float ws = (1.0 - l) * (1.0 - l), wh = l * l, wm = 1.0 - ws - wh;
    c += ws * uShadows + wh * uHighs + wm * uMids;
  }
  for (int i = 0; i < 4; i++) {
    vec4 q = uHueQ[i];
    if (q.y <= 0.0) continue;
    vec3 hsv = rgb2hsv(c);
    float w = hueWeight(hsv.x, q.x, q.y) * clamp(hsv.y * 4.0, 0.0, 1.0);
    c = hsv2rgb(vec3(hsv.x + q.z * w, hsv.y * (1.0 + (q.w - 1.0) * w), hsv.z * (1.0 + (uHueV[i] - 1.0) * w)));
  }
  if (uKeep.y > 0.0) {
    vec3 hsv = rgb2hsv(c);
    float w = hueWeight(hsv.x, uKeep.x, uKeep.y) * clamp((hsv.y - 0.2) / 0.2, 0.0, 1.0);
    c = saturateColor(c, w);
  }
  c = saturateColor(c, uSat);
  return clamp(c * uMul + uAdd, 0.0, 1.0);
}
// Highlight halation: a ring of taps around the pixel picks up bright neighbours and adds a warm glow.
vec3 halation(vec3 base) {
  float r = 14.0 * pxScale();
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996323; // golden angle
    float rr = r * sqrt((float(i) + 0.5) / 16.0);
    vec2 o = vec2(cos(a), sin(a)) * rr / uRes;
    vec3 s = texture(uTex, vUv + o).rgb;
    float b = smoothstep(0.62, 0.95, luma(s));
    acc += s * b; wsum += 1.0;
  }
  vec3 glow = acc / wsum;
  return base + glow * uHalationTint * uHalation * 0.9 * (1.0 - base * 0.5);
}
void main() {
  vec4 src = texture(uTex, vUv);
  vec3 cin = clamp(src.rgb, 0.0, 1.0);
  if (uIntensity <= 0.0) { outColor = src; return; }
  vec3 look = lookCore(cin);
  if (uHalation > 0.0) look = clamp(halation(look), 0.0, 1.0);
  float w = uIntensity * (1.0 - skinMask(cin) * clamp(uProtect, 0.0, 1.0));
  vec3 c = mix(cin, look, w);
  if (uGrain > 0.0) {
    float size = max(1.0, uGrainSize * pxScale());
    float frame = floor(uTime * 24.0);
    vec2 cell = floor(gl_FragCoord.xy / size);
    float n = hash3(vec3(cell, frame + floor(uSeed * 65536.0) * 7.0)) + hash3(vec3(cell + 17.0, frame + 3.0)) - 1.0;
    float l = luma(c);
    c += n * uGrain * uIntensity * 0.16 * (0.35 + 2.6 * l * (1.0 - l));
  }
  outColor = vec4(clamp(c, 0.0, 1.0), src.a);
}`);
