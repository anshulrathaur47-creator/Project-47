// Built-in GLSL ES 3.00 sources used by the compositor, plus the wrappers that turn plugin shader
// snippets (Effect pass / Transition) into complete fragment shaders. See README "Shader contract".

/** Full-screen pass vertex shader: unit quad (0..1) → clip space, vUv in GL convention (0,0 = bottom-left). */
export const FULLSCREEN_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos; gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); }
`;

/**
 * Layer placement vertex shader. aPos is the layer's unit quad in LAYER space (0,0 = top-left of
 * the layer image). The quad is grown by `uExpand` (layer units, ≈1 output px) so the fragment
 * shader can compute analytic edge coverage (anti-aliased edges for rotated / 3D layers).
 */
export const PLACE_VS = `#version 300 es
in vec2 aPos;
uniform mat4 uMVP;
uniform vec2 uExpand;
out vec2 vLocal;
void main() {
  vec2 p = mix(-uExpand, vec2(1.0) + uExpand, aPos);
  vLocal = p;
  gl_Position = uMVP * vec4(p, 0.0, 1.0);
}
`;

/**
 * Layer placement fragment shader. Source textures are uploaded premultiplied with row 0 = image
 * top, so layer-space (u,v) samples them directly. uMode: 0 = premultiplied out, 1 = straight out,
 * 2 = matte (red channel → all channels).
 */
export const PLACE_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
uniform sampler2D uSrc;
uniform vec4 uCrop;      // normalised source rect (x, y, w, h), top-left origin
uniform vec2 uSrcTexel;  // 1 / source size
uniform float uOpacity;
uniform int uMode;
uniform int uNearest;    // 1 = the layer maps 1:1 onto target pixels: exact texel fetch (cheaper, sharper)
out vec4 outColor;
void main() {
  vec2 fw = max(fwidth(vLocal), vec2(1e-6));
  vec2 d = min(vLocal, 1.0 - vLocal) / fw;
  float cov = clamp(min(d.x, d.y) + 0.5, 0.0, 1.0);
  if (cov <= 0.0) discard;
  vec2 lo = uCrop.xy + 0.5 * uSrcTexel;
  vec2 hi = uCrop.xy + uCrop.zw - 0.5 * uSrcTexel;
  vec2 uv = clamp(uCrop.xy + clamp(vLocal, 0.0, 1.0) * uCrop.zw, min(lo, hi), max(lo, hi));
  vec4 c;
  if (uNearest == 1) {
    vec2 sz = vec2(textureSize(uSrc, 0));
    c = texelFetch(uSrc, ivec2(min(floor(uv * sz), sz - 1.0)), 0);
  } else c = texture(uSrc, uv);
  if (uMode == 2) { outColor = vec4(c.r * cov); return; }
  c *= cov * uOpacity;
  if (uMode == 1) c = c.a > 1e-5 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);
  outColor = c;
}
`;

/**
 * Copy a texture (optionally converting straight ↔ premultiplied). uConv: 0 copy, 1 premul→straight,
 * 2 straight→premul. Source and destination always have the same size, so it fetches texels
 * exactly (no filtering).
 */
export const COPY_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform int uConv;
uniform vec4 uTint;      // multiplier applied after conversion (used for opacity), default 1
out vec4 outColor;
void main() {
  vec4 c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0);
  if (uConv == 1) c = c.a > 1e-5 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);
  else if (uConv == 2) { c = clamp(c, 0.0, 1.0); c = vec4(c.rgb * c.a, c.a); }
  outColor = c * uTint;
}
`;

/**
 * Layer → accumulator blend (W3C compositing, separable blend modes). uDst is the premultiplied
 * accumulator, uLayer the layer in STRAIGHT alpha (after effects). uBlend: 0 normal, 1 multiply,
 * 2 screen, 3 add, 4 overlay. uMatteMode: 0 none, 1 keep matte (person), 2 keep 1-matte.
 */
export const BLEND_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uDst;
uniform sampler2D uLayer;
uniform sampler2D uMatte;
uniform int uMatteMode;
uniform int uBlend;
uniform float uOpacity;
out vec4 outColor;
vec3 overlayFn(vec3 cb, vec3 cs) {
  return mix(2.0 * cs * cb, 1.0 - 2.0 * (1.0 - cs) * (1.0 - cb), step(0.5, cb));
}
void main() {
  vec4 d = texture(uDst, vUv);
  vec4 l = texture(uLayer, vUv);
  float as = clamp(l.a, 0.0, 1.0) * uOpacity;
  if (uMatteMode == 1) as *= texture(uMatte, vUv).r;
  else if (uMatteMode == 2) as *= 1.0 - texture(uMatte, vUv).r;
  vec3 cs = clamp(l.rgb, 0.0, 1.0);
  float ab = d.a;
  if (uBlend == 3) { outColor = min(vec4(d.rgb + cs * as, ab + as), vec4(1.0)); return; }
  vec3 cb = ab > 1e-5 ? d.rgb / ab : vec3(0.0);
  vec3 B = cs;
  if (uBlend == 1) B = cs * cb;
  else if (uBlend == 2) B = cs + cb - cs * cb;
  else if (uBlend == 4) B = overlayFn(cb, cs);
  vec3 co = cs * as * (1.0 - ab) + d.rgb * (1.0 - as) + as * ab * B;
  outColor = vec4(co, as + ab * (1.0 - as));
}
`;

/** Fallback transition when a transition plugin is missing or fails to compile. */
export const FALLBACK_TRANSITION = `vec4 transition(vec2 uv) { return mix(getFromColor(uv), getToColor(uv), progress); }`;

const HAS_MAIN = /\bvoid\s+main\s*\(/;
const VERSION_RE = /^[ \t]*#version[^\n]*\n?/m;
const PRECISION_FLOAT = /\bprecision\s+(lowp|mediump|highp)\s+float\s*;/;

/** True when a plugin shader is a complete fragment shader (has its own `void main`). */
export function isFullShader(src: string): boolean { return HAS_MAIN.test(src); }

/** Normalise a complete fragment shader: force `#version 300 es` first and add default precision. */
export function normalizeFullShader(src: string): string {
  let body = src.replace(VERSION_RE, '');
  let head = '#version 300 es\n';
  if (!PRECISION_FLOAT.test(body)) head += 'precision highp float;\nprecision highp int;\n';
  // Keep line numbers of the original roughly aligned for error logs.
  return head + body;
}

/** Standard header for function-style EFFECT snippets (`vec4 effect(vec2 uv)`). */
export const EFFECT_HEADER = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;       // straight-alpha input of this pass
uniform sampler2D uOriginal;  // straight-alpha input of the effect's first pass
uniform sampler2D uMatte;     // frame-space person matte (r), when available
uniform float uHasMatte;
uniform vec4 uFace;           // face box (x, y, w, h) normalised, top-left origin
uniform float uHasFace;
uniform vec2 uRes;            // pass size in px
uniform vec2 uTexel;          // 1 / uRes
uniform float uTime;          // timeline seconds
uniform float uLocalTime;     // clip-local seconds (draw layers), else timeline seconds
uniform float uRenderScale;   // render px per project px (0.5 at half-res preview)
uniform float uSeed;          // per-clip seed in [0, 1)
uniform int uPass;            // pass index inside this effect
vec4 getColor(vec2 uv) { return texture(uTex, uv); }
`;
/** Wrap a function-style effect snippet into a complete shader. */
export function wrapEffect(src: string): string {
  return `${EFFECT_HEADER}\n#line 1\n${src}\nvoid main() { outColor = effect(vUv); }\n`;
}

/** Standard header for function-style TRANSITION snippets (gl-transitions compatible). */
export const TRANSITION_HEADER = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uFrom;      // premultiplied outgoing stack
uniform sampler2D uTo;        // premultiplied incoming stack
uniform float uProgress;      // eased progress 0..1
uniform float uLinearProgress;
uniform vec2 uRes;
uniform vec2 uTexel;
uniform float uTime;
uniform float uRenderScale;
uniform float uSeed;          // per-instance seed, integer-valued 0..999
#define progress uProgress
#define ratio (uRes.x / uRes.y)
vec4 getFromColor(vec2 uv) { return texture(uFrom, uv); }
vec4 getToColor(vec2 uv) { return texture(uTo, uv); }
`;
/** Wrap a function-style transition snippet (`vec4 transition(vec2 uv)`) into a complete shader. */
export function wrapTransition(src: string): string {
  return `${TRANSITION_HEADER}\n#line 1\n${src}\nvoid main() { outColor = transition(vUv); }\n`;
}

/** Build the final fragment source for a plugin shader of a given kind. */
export function pluginFragment(src: string, kind: 'effect' | 'transition'): string {
  if (isFullShader(src)) return normalizeFullShader(src);
  return kind === 'effect' ? wrapEffect(src) : wrapTransition(src);
}
