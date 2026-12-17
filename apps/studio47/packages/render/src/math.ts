// Layer geometry: natural layer size and the layer-space → clip-space matrix.
// Pure functions (no GL) so they are unit-tested in node.
import type { Rect, ResolvedTransform } from '@s47/core';

/** Column-major 4×4 matrix. */
export type Mat4 = Float32Array;

export function mat4(): Mat4 { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
/** out = a · b (apply b first). */
export function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
export function translate(x: number, y: number, z = 0): Mat4 { const m = mat4(); m[12] = x; m[13] = y; m[14] = z; return m; }
export function scaling(x: number, y: number, z = 1): Mat4 { const m = mat4(); m[0] = x; m[5] = y; m[10] = z; return m; }
/** Rotation in the screen plane; positive degrees turn clockwise on screen (y points down). */
export function rotZ(deg: number): Mat4 {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = mat4();
  m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m;
}
/** CSS rotateX (top edge tips away for positive degrees). */
export function rotX(deg: number): Mat4 {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = mat4();
  m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m;
}
/** CSS rotateY (right edge tips away for positive degrees). */
export function rotY(deg: number): Mat4 {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), m = mat4();
  m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m;
}
/** CSS perspective(d): w = 1 - z/d (z toward the viewer). */
export function perspective(d: number): Mat4 { const m = mat4(); if (d > 0 && Number.isFinite(d)) m[11] = -1 / d; return m; }
/** Pixel space (origin top-left, y down) of a w×h target → clip space. */
export function pxToClip(w: number, h: number): Mat4 {
  const m = mat4(); m[0] = 2 / w; m[5] = -2 / h; m[10] = 0; m[12] = -1; m[13] = 1; m[14] = 0; return m;
}
/** Apply a matrix to a point, returning homogeneous [x, y, z, w]. */
export function apply(m: Mat4, x: number, y: number, z = 0): [number, number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15],
  ];
}

export const FULL_RECT: Rect = { x: 0, y: 0, w: 1, h: 1 };
/** Clamp a crop rect into [0,1] with a minimum size; invalid input → full frame. */
export function sanitizeCrop(c: Rect | undefined): Rect {
  if (!c || ![c.x, c.y, c.w, c.h].every(Number.isFinite)) return FULL_RECT;
  const x = Math.min(Math.max(c.x, 0), 1), y = Math.min(Math.max(c.y, 0), 1);
  const w = Math.min(Math.max(c.w, 1e-4), 1 - x), h = Math.min(Math.max(c.h, 1e-4), 1 - y);
  if (!(w > 0) || !(h > 0)) return FULL_RECT;
  return { x, y, w, h };
}

/**
 * Natural (scale = 1) size of a media layer in PROJECT px: the cropped source scaled to COVER the
 * frame (core contract: "media: cover the frame").
 */
export function coverSize(srcW: number, srcH: number, crop: Rect, frameW: number, frameH: number): { w: number; h: number } {
  const cw = Math.max(1e-6, srcW * crop.w), ch = Math.max(1e-6, srcH * crop.h);
  const k = Math.max(frameW / cw, frameH / ch);
  return { w: cw * k, h: ch * k };
}

/** Default perspective distance in project px for rotX/rotY: 1200 px at a 1080 px wide frame. */
export const perspectiveFor = (frameW: number, frameH: number) => 1200 * Math.min(frameW, frameH) / 1080;

export interface LayerGeometry {
  /** Layer-space (0..1, top-left origin) → clip-space matrix. */
  mvp: Mat4;
  /** Quad growth in layer units for ≈1 px of anti-aliasing margin. */
  expand: [number, number];
  /** True when the layer has no rotation/perspective (fast-path hints). */
  axisAligned: boolean;
  /** Layer size on the target in px (|scale| applied), for pixel-exactness checks. */
  sizePx: [number, number];
  /** Target px of the layer's top-left corner (meaningful when axisAligned). */
  originPx: [number, number];
}

/**
 * True when `g` maps a srcW×srcH image 1:1 onto whole target pixels (axis-aligned, unflipped,
 * same size, integer offset). Such layers are sampled with texelFetch: cheaper and exact.
 */
export function isPixelExact(g: LayerGeometry, srcW: number, srcH: number, eps = 1e-3): boolean {
  if (!g.axisAligned) return false;
  const [w, h] = g.sizePx, [x, y] = g.originPx;
  return Math.abs(w - srcW) < eps && Math.abs(h - srcH) < eps
    && Math.abs(x - Math.round(x)) < eps && Math.abs(y - Math.round(y)) < eps;
}

/**
 * Build the placement matrix. Units follow core's DEFAULT_TRANSFORM contract: x/y are the anchor's
 * position in normalised frame coordinates, anchorX/Y a normalised point inside the layer, angles
 * in degrees. `layerW/H` are the layer's natural size in project px; `targetW/H` the render target
 * size in px; `frameW/H` the project frame size (render scale = targetW / frameW).
 * Order (applied to the layer): size → move anchor to origin → scale → rotX → rotY → rotZ →
 * perspective → move to (x, y).
 */
export function layerMatrix(t: ResolvedTransform, layerW: number, layerH: number, frameW: number, frameH: number,
  targetW: number, targetH: number, perspectivePx = perspectiveFor(frameW, frameH)): LayerGeometry {
  const r = targetW / frameW, ry = targetH / frameH;
  const lw = layerW * r, lh = layerH * ry;
  const s = Number.isFinite(t.scale) ? t.scale : 1;
  let m = scaling(lw, lh);
  m = mul(translate(-t.anchorX * lw, -t.anchorY * lh), m);
  m = mul(scaling(s, s, s), m);
  const has3d = (t.rotX % 360) !== 0 || (t.rotY % 360) !== 0;
  if (t.rotX) m = mul(rotX(t.rotX), m);
  if (t.rotY) m = mul(rotY(t.rotY), m);
  if (t.rotation) m = mul(rotZ(t.rotation), m);
  if (has3d) m = mul(perspective(perspectivePx * r), m);
  m = mul(translate(t.x * targetW, t.y * targetH), m);
  m = mul(pxToClip(targetW, targetH), m);
  const ex = Math.min(1 / Math.max(1e-6, Math.abs(s) * lw), 0.5), ey = Math.min(1 / Math.max(1e-6, Math.abs(s) * lh), 0.5);
  const axisAligned = !has3d && (t.rotation % 360) === 0 && s > 0;
  const originPx: [number, number] = [t.x * targetW - t.anchorX * lw * s, t.y * targetH - t.anchorY * lh * s];
  return { mvp: m, expand: [ex, ey], axisAligned, sizePx: [Math.abs(s) * lw, Math.abs(s) * lh], originPx };
}

/**
 * Screen-space bounding box (render px, top-left origin, [x0, y0, x1, y1)) of a placed layer,
 * padded by `pad` px and clamped to the target. Null when the layer covers (nearly) the whole
 * target or a corner is behind the perspective eye (no useful box); an empty box (x1 <= x0) when
 * it is entirely off-screen.
 */
export function layerBox(g: LayerGeometry, targetW: number, targetH: number, pad = 2): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [u, v] of [[-g.expand[0], -g.expand[1]], [1 + g.expand[0], -g.expand[1]], [-g.expand[0], 1 + g.expand[1]], [1 + g.expand[0], 1 + g.expand[1]]]) {
    const [cx, cy, , cw] = apply(g.mvp, u, v);
    if (!(cw > 1e-6)) return null;
    const px = (cx / cw + 1) / 2 * targetW, py = (1 - cy / cw) / 2 * targetH;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  const b: [number, number, number, number] = [
    Math.max(0, Math.floor(x0 - pad)), Math.max(0, Math.floor(y0 - pad)),
    Math.min(targetW, Math.ceil(x1 + pad)), Math.min(targetH, Math.ceil(y1 + pad)),
  ];
  if (b[2] <= b[0] || b[3] <= b[1]) return [0, 0, 0, 0];
  if ((b[2] - b[0]) * (b[3] - b[1]) > 0.85 * targetW * targetH) return null;
  return b;
}
