// Studio47 transition prelude. Prepended (after `#version 300 es`) to every transition body.
//
// Contract
//   in  vec2 vUv            0..1, origin bottom-left, pixel centres (gl_FragCoord.xy / uRes)
//   out vec4 outColor       premultiplied RGBA
//   uniform sampler2D uFrom outgoing frame (premultiplied, sampled with vUv as-is)
//   uniform sampler2D uTo   incoming frame
//   uniform float uProgress LINEAR 0..1. The compositor does not ease; each shader applies its own easing.
//   uniform vec2  uRes      output size in px
//   uniform float uSeed     per-instance seed (glitch / leak / noise patterns); 0..1000
// Every transition returns exactly uFrom at uProgress = 0 and exactly uTo at uProgress = 1.
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform float uProgress;
uniform vec2 uRes;
uniform float uSeed;

#define PI 3.141592653589793

float sat(float x) { return clamp(x, 0.0, 1.0); }
vec2 sat2(vec2 v) { return clamp(v, 0.0, 1.0); }

// ---------------------------------------------------------------- easings (match @s47/transitions easing.ts)
float easeInCubic(float x) { x = sat(x); return x * x * x; }
float easeOutCubic(float x) { x = 1.0 - sat(x); return 1.0 - x * x * x; }
float easeInOutCubic(float x) { x = sat(x); return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) * 0.5; }
float easeInOutQuint(float x) { x = sat(x); return x < 0.5 ? 16.0 * x * x * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 5.0) * 0.5; }
/** Normalised speed of easeInOutQuint: 0 at the ends, 1 at x = 0.5. */
float velInOutQuint(float x) { x = sat(x); float y = min(x, 1.0 - x) * 2.0; return y * y * y * y; }
/** Normalised speed of easeInOutCubic: 0 at the ends, 1 at x = 0.5. */
float velInOutCubic(float x) { x = sat(x); float y = min(x, 1.0 - x) * 2.0; return y * y; }
float easeOutBack(float x, float s) { x = sat(x) - 1.0; return 1.0 + (s + 1.0) * x * x * x + s * x * x; }
/** sin(pi x) bump that is exactly 0 at and outside the ends. */
float bump(float x) { return (x <= 0.0 || x >= 1.0) ? 0.0 : sin(PI * x); }

// ---------------------------------------------------------------- sampling
/** 1 inside the half-open unit square [0,1)^2, else 0 (so tiled frames never double-count a seam). */
float inside01(vec2 uv) { vec2 s = step(vec2(0.0), uv) * (vec2(1.0) - step(vec2(1.0), uv)); return s.x * s.y; }
vec4 fromClamp(vec2 uv) { return textureLod(uFrom, sat2(uv), 0.0); }
vec4 toClamp(vec2 uv) { return textureLod(uTo, sat2(uv), 0.0); }
/** Transparent outside the frame. */
vec4 fromAt(vec2 uv) { return fromClamp(uv) * inside01(uv); }
vec4 toAt(vec2 uv) { return toClamp(uv) * inside01(uv); }
vec2 mirrorUv(vec2 uv) { vec2 m = mod(uv, 2.0); return mix(m, 2.0 - m, step(1.0, m)); }
/** Mirror-tiled outside the frame (seamless when a clip is scaled below 1). */
vec4 fromMirror(vec2 uv) { return textureLod(uFrom, sat2(mirrorUv(uv)), 0.0); }
vec4 toMirror(vec2 uv) { return textureLod(uTo, sat2(mirrorUv(uv)), 0.0); }
/** Unit vector of a direction enum: 0 left, 1 right, 2 up, 3 down (in vUv space, +y is up). */
vec2 dirVec(int d) { return d == 0 ? vec2(-1.0, 0.0) : d == 1 ? vec2(1.0, 0.0) : d == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0); }
/** Screen blend of a premultiplied colour with an additive light (rgb, strength 0..1). */
vec4 screenAdd(vec4 c, vec3 light) { light = clamp(light, 0.0, 1.0); return vec4(c.rgb + light * (1.0 - c.rgb), max(c.a, max(light.r, max(light.g, light.b)))); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Reference scale: 1.0 at 1080 px wide, so pixel-sized params look the same at preview resolution. */
float pxScale() { return uRes.x / 1080.0; }

// ---------------------------------------------------------------- deterministic hash + noise (no random)
uint pcgHash(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float hash3i(ivec3 p) { uint h = pcgHash(uint(p.x) + pcgHash(uint(p.y) + pcgHash(uint(p.z)))); return float(h) * (1.0 / 4294967295.0); }
float seedI() { return floor(uSeed); }
float hash2(vec2 cell, float salt) { return hash3i(ivec3(int(cell.x), int(cell.y), int(salt + seedI() * 131.0))); }
float valueNoise(vec2 x, float salt) {
  vec2 i = floor(x), f = fract(x); vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash2(i, salt), b = hash2(i + vec2(1.0, 0.0), salt), c = hash2(i + vec2(0.0, 1.0), salt), d = hash2(i + vec2(1.0, 1.0), salt);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
/** 4-octave fBm, normalised to 0..1. */
float fbm(vec2 x, float salt) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 4; i++) { s += a * valueNoise(x, salt + float(i) * 17.0); n += a; x = x * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s / n;
}
