// Shared GLSL ES 3.00 building blocks for every effect shader of this package.
//
// Shader contract (see README "Shader contract"): each pass is a COMPLETE fragment shader with
//   in vec2 vUv; out vec4 outColor; uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime;
// plus its own uniforms. vUv is in GL convention (0,0 = bottom-left). Input and output colours
// are straight (non-premultiplied) alpha, display-referred (sRGB-encoded) RGB.
// Optional uniforms the Studio47 renderer also provides and some passes read:
//   uOriginal (input of the effect's first pass), uMatte, uSeed (0..1 per clip).

/** Header with the contract declarations. */
export const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
`;

/** Library functions (unused ones cost nothing after compilation). */
export const LIB = `
const vec3 LUMA709 = vec3(0.2126, 0.7152, 0.0722);
float luma(vec3 c) { return dot(c, LUMA709); }
vec3 saturateColor(vec3 c, float s) { float l = luma(c); return vec3(l) + (c - vec3(l)) * s; }

// sRGB transfer (piecewise, exact inverse pair).
vec3 toLinear(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 toSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

// HSV with hue in DEGREES [0, 360).
vec3 rgb2hsv(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float d = mx - mn;
  float h = 0.0;
  if (d > 1e-6) {
    if (mx == c.r) h = mod((c.g - c.b) / d, 6.0);
    else if (mx == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
  }
  return vec3(h * 60.0, mx > 1e-6 ? d / mx : 0.0, mx);
}
vec3 hsv2rgb(vec3 hsv) {
  float h = mod(hsv.x, 360.0) / 60.0;
  float s = clamp(hsv.y, 0.0, 1.0);
  float v = hsv.z;
  vec3 k = clamp(abs(mod(h + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
/** Signed shortest hue distance in degrees (-180..180]. */
float hueDelta(float h, float c) { return mod(h - c + 540.0, 360.0) - 180.0; }
/** Smooth 0..1 weight for hues within +-width degrees of centre. */
float hueWeight(float h, float centre, float width) {
  if (width <= 0.0) return 0.0;
  float x = clamp(1.0 - abs(hueDelta(h, centre)) / width, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}
/**
 * Skin-tone weight: hue band 0..50 deg (soft edges -12 / 62), saturation 0.15..0.75, not near black.
 * Matches skinMask() in src/looks/math.ts.
 */
float skinMask(vec3 c) {
  vec3 hsv = rgb2hsv(c);
  float h = hueDelta(hsv.x, 25.0); // -180..180 around 25 deg
  float wh = 1.0 - smoothstep(25.0, 37.0, abs(h));
  float ws = smoothstep(0.10, 0.17, hsv.y) * (1.0 - smoothstep(0.72, 0.88, hsv.y));
  float wv = smoothstep(0.10, 0.24, hsv.z);
  return wh * ws * wv;
}

// Deterministic integer hash (PCG), identical on every GPU.
uint pcgHash(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float hash3u(uvec3 p) { return float(pcgHash(p.x ^ pcgHash(p.y ^ pcgHash(p.z)))) * (1.0 / 4294967295.0); }
float hash3(vec3 p) { return hash3u(uvec3(ivec3(floor(p)) + ivec3(1 << 20))); }
/** Smooth value noise in 2D (0..1). */
float vnoise(vec2 p, float seed) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash3(vec3(i, seed)), b = hash3(vec3(i + vec2(1, 0), seed));
  float c = hash3(vec3(i + vec2(0, 1), seed)), d = hash3(vec3(i + vec2(1, 1), seed));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
/** Px per project px: sizes in params are given at 1080x1920; this scales them to the pass size. */
float pxScale() { return max(max(uRes.x, uRes.y), 1.0) / 1920.0; }
vec4 premul(vec4 c) { return vec4(c.rgb * c.a, c.a); }
vec4 unpremul(vec4 c) { return c.a > 1e-5 ? vec4(c.rgb / c.a, c.a) : vec4(0.0); }
`;

/**
 * Build a complete fragment shader: header + library + extra declarations + body (with main).
 * The library comes first so declarations may include helper functions that use it.
 */
export function frag(decls: string, body: string): string {
  return `${HEADER}${LIB}\n${decls}\n${body}\n`;
}

/** Vertex shader matching the renderer's full-screen pass (unit quad 0..1, attribute aPos). */
export const FULLSCREEN_VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos; gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); }
`;
