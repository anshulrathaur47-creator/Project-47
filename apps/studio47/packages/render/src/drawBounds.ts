// Conservative device-space bounds of what a draw plugin paints into a 2D context.
//
// Draw layers render into a frame-sized 2D canvas, but captions and stickers usually cover a small
// part of it. Knowing the painted box lets the compositor upload, cache and composite only that
// box (a full-frame 540x960 upload + pass costs ~5 ms on software GL). The tracker patches the
// drawing methods of ONE pooled context instance (own properties that call the prototype method
// with the real `this`, so `instanceof` and every native behaviour stay intact) and accumulates a
// box that is always a superset of the painted pixels:
//   - path building (moveTo/lineTo/curves/arc/arcTo/ellipse/rect/roundRect) adds the transformed
//     control-point hull of each segment at call time (Bézier curves lie in their hull; arcs are
//     bounded by their transformed bounding square);
//   - fill / stroke add the current path box, stroke grown by half the line width (× miterLimit
//     for miter joins) in device px;
//   - fillRect / strokeRect / drawImage / fillText / strokeText (measureText actual bounds) /
//     putImageData add their own boxes;
//   - shadows grow the box by 2·shadowBlur plus the offset; an active `filter`, a Path2D
//     argument or an unknown image size make the box the whole canvas ("unknown").
// Clearing, clipping and composite modes can only remove pixels, so they never grow the box.

/** Box in device px, [x0, y0, x1, y1). */
export type DeviceBox = [number, number, number, number];

type M = { a: number; b: number; c: number; d: number; e: number; f: number };

/** Mutable bounds accumulator shared by the patched methods of one context. */
export class BoundsTracker {
  /** Painted box so far (x0 > x1 when nothing was painted). */
  x0 = Infinity; y0 = Infinity; x1 = -Infinity; y1 = -Infinity;
  /** True when something was painted whose extent is unknown (the whole canvas counts). */
  unknown = false;
  /** Current path box (device px). */
  px0 = Infinity; py0 = Infinity; px1 = -Infinity; py1 = -Infinity;
  /** Path contains a Path2D-like unknown segment. */
  pathUnknown = false;

  reset() {
    this.x0 = this.y0 = Infinity; this.x1 = this.y1 = -Infinity; this.unknown = false;
    this.resetPath();
  }
  resetPath() { this.px0 = this.py0 = Infinity; this.px1 = this.py1 = -Infinity; this.pathUnknown = false; }
  /** Add a point (device px) to the path box. */
  pathPoint(x: number, y: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) { this.pathUnknown = true; return; }
    if (x < this.px0) this.px0 = x; if (x > this.px1) this.px1 = x;
    if (y < this.py0) this.py0 = y; if (y > this.py1) this.py1 = y;
  }
  /** Union a box (device px) into the painted box. */
  add(x0: number, y0: number, x1: number, y1: number) {
    if (![x0, y0, x1, y1].every(Number.isFinite)) { this.unknown = true; return; }
    if (x1 <= x0 || y1 <= y0) return;
    if (x0 < this.x0) this.x0 = x0; if (y0 < this.y0) this.y0 = y0;
    if (x1 > this.x1) this.x1 = x1; if (y1 > this.y1) this.y1 = y1;
  }
  /** Final box clamped to a w×h canvas and padded; null = whole canvas; [0,0,0,0] = nothing painted. */
  result(w: number, h: number, pad = 2): DeviceBox | null {
    if (this.unknown) return null;
    if (!(this.x1 > this.x0 && this.y1 > this.y0)) return [0, 0, 0, 0];
    const b: DeviceBox = [
      Math.max(0, Math.floor(this.x0 - pad)), Math.max(0, Math.floor(this.y0 - pad)),
      Math.min(w, Math.ceil(this.x1 + pad)), Math.min(h, Math.ceil(this.y1 + pad)),
    ];
    if (b[2] <= b[0] || b[3] <= b[1]) return [0, 0, 0, 0];
    return b;
  }
}

/** Apply an affine canvas matrix to a point. */
function tp(m: M, x: number, y: number): [number, number] { return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; }
/** Largest scale factor of an affine matrix (for line widths). */
function maxScale(m: M): number { return Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)); }

type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
const PATCHED = new WeakMap<object, BoundsTracker>();

/** Size of a drawImage source, or null when unknown. */
function imageSize(img: unknown): { w: number; h: number } | null {
  const o = img as Record<string, unknown>;
  if (!o || typeof o !== 'object') return null;
  if (typeof o.displayWidth === 'number' && typeof o.displayHeight === 'number') return { w: o.displayWidth, h: o.displayHeight };
  if (typeof o.naturalWidth === 'number' && (o.naturalWidth as number) > 0) return { w: o.naturalWidth as number, h: o.naturalHeight as number };
  if (typeof o.videoWidth === 'number' && (o.videoWidth as number) > 0) return { w: o.videoWidth as number, h: o.videoHeight as number };
  if (typeof o.width === 'number' && typeof o.height === 'number') {
    // SVGImageElement exposes animated lengths, not numbers; anything numeric is fine.
    return { w: o.width as number, h: o.height as number };
  }
  return null;
}

/**
 * Patch `ctx` so drawing calls report into the returned tracker. Idempotent per context. The
 * patched methods behave exactly like the originals.
 */
export function trackBounds(ctx: Ctx): BoundsTracker {
  const hit = PATCHED.get(ctx);
  if (hit) return hit;
  const T = new BoundsTracker();
  PATCHED.set(ctx, T);
  const proto = Object.getPrototypeOf(ctx) as Record<string, (...a: unknown[]) => unknown>;
  const self = ctx as unknown as Record<string, unknown>;
  const mat = (): M => ctx.getTransform();
  const pts = (m: M, list: number[]) => { for (let i = 0; i + 1 < list.length; i += 2) { const [x, y] = tp(m, list[i], list[i + 1]); T.pathPoint(x, y); } };
  /** Shadow-aware add of a device box. */
  const paint = (x0: number, y0: number, x1: number, y1: number) => {
    if (ctx.filter && ctx.filter !== 'none') { T.unknown = true; return; }
    T.add(x0, y0, x1, y1);
    const blur = ctx.shadowBlur || 0, ox = ctx.shadowOffsetX || 0, oy = ctx.shadowOffsetY || 0;
    if ((blur > 0 || ox !== 0 || oy !== 0) && !isTransparent(ctx.shadowColor)) {
      const g = 2 * blur + 1;
      T.add(x0 + ox - g, y0 + oy - g, x1 + ox + g, y1 + oy + g);
    }
  };
  const rectBox = (m: M, x: number, y: number, w: number, h: number, grow = 0) => {
    const c = [tp(m, x, y), tp(m, x + w, y), tp(m, x, y + h), tp(m, x + w, y + h)];
    const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
    paint(Math.min(...xs) - grow, Math.min(...ys) - grow, Math.max(...xs) + grow, Math.max(...ys) + grow);
  };
  const strokeGrow = (m: M) => {
    const lw = Math.max(1, ctx.lineWidth || 1) * maxScale(m);
    const k = ctx.lineJoin === 'miter' ? Math.max(1, ctx.miterLimit || 10) : 1;
    return lw / 2 * Math.max(k, ctx.lineCap === 'square' ? Math.SQRT2 : 1) + 1;
  };
  const wrap = (name: string, before: (args: unknown[]) => void) => {
    const orig = proto[name];
    if (typeof orig !== 'function') return;
    self[name] = function (this: unknown, ...args: unknown[]) {
      try { before(args); } catch { T.unknown = true; }
      return orig.apply(this, args);
    };
  };
  const n = (v: unknown) => Number(v);

  wrap('beginPath', () => T.resetPath());
  wrap('moveTo', (a) => pts(mat(), [n(a[0]), n(a[1])]));
  wrap('lineTo', (a) => pts(mat(), [n(a[0]), n(a[1])]));
  wrap('quadraticCurveTo', (a) => pts(mat(), a.slice(0, 4).map(n)));
  wrap('bezierCurveTo', (a) => pts(mat(), a.slice(0, 6).map(n)));
  wrap('arcTo', (a) => pts(mat(), a.slice(0, 4).map(n)));
  wrap('rect', (a) => { const [x, y, w, h] = a.map(n); pts(mat(), [x, y, x + w, y, x, y + h, x + w, y + h]); });
  wrap('roundRect', (a) => { const [x, y, w, h] = a.slice(0, 4).map(n); pts(mat(), [x, y, x + w, y, x, y + h, x + w, y + h]); });
  wrap('arc', (a) => { const [x, y, r] = a.map(n); const R = Math.abs(r); pts(mat(), [x - R, y - R, x + R, y - R, x - R, y + R, x + R, y + R]); });
  wrap('ellipse', (a) => {
    const [x, y, rx, ry] = a.map(n); const R = Math.max(Math.abs(rx), Math.abs(ry));
    pts(mat(), [x - R, y - R, x + R, y - R, x - R, y + R, x + R, y + R]);
  });
  const pathPaint = (a: unknown[], grow: number) => {
    if (a.length && typeof a[0] === 'object' && a[0] !== null) { T.unknown = true; return; } // Path2D
    if (T.pathUnknown) { T.unknown = true; return; }
    if (T.px1 >= T.px0 && T.py1 >= T.py0) paint(T.px0 - grow, T.py0 - grow, T.px1 + grow, T.py1 + grow);
  };
  wrap('fill', (a) => pathPaint(a, 1));
  wrap('stroke', (a) => pathPaint(a, strokeGrow(mat())));
  wrap('fillRect', (a) => { const [x, y, w, h] = a.map(n); rectBox(mat(), x, y, w, h, 1); });
  wrap('strokeRect', (a) => { const m = mat(); const [x, y, w, h] = a.map(n); rectBox(m, x, y, w, h, strokeGrow(m)); });
  const text = (a: unknown[], grow: number) => {
    const m = ctx.measureText(String(a[0]));
    const x = n(a[1]), y = n(a[2]);
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    const left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight;
    // Pad by a share of the line height for glyph overhangs (diacritics, matras) the metrics miss.
    const pad = 0.25 * Math.max(1, asc + desc) + 2;
    rectBox(mat(), x - left - pad, y - asc - pad, left + right + 2 * pad, asc + desc + 2 * pad, grow);
  };
  wrap('fillText', (a) => text(a, 1));
  wrap('strokeText', (a) => text(a, strokeGrow(mat())));
  wrap('drawImage', (a) => {
    const m = mat();
    if (a.length >= 9) { rectBox(m, n(a[5]), n(a[6]), n(a[7]), n(a[8]), 1); return; }
    if (a.length >= 5) { rectBox(m, n(a[1]), n(a[2]), n(a[3]), n(a[4]), 1); return; }
    const s = imageSize(a[0]);
    if (!s) { T.unknown = true; return; }
    rectBox(m, n(a[1]), n(a[2]), s.w, s.h, 1);
  });
  wrap('putImageData', (a) => {
    const img = a[0] as ImageData; const dx = n(a[1]), dy = n(a[2]);
    if (a.length >= 7) T.add(dx + n(a[3]), dy + n(a[4]), dx + n(a[3]) + n(a[5]), dy + n(a[4]) + n(a[6]));
    else T.add(dx, dy, dx + img.width, dy + img.height);
  });
  wrap('drawFocusIfNeeded', () => { T.unknown = true; });
  wrap('reset', () => T.reset());
  return T;
}

/** True for CSS colours that are fully transparent (as canvas serialises them). */
export function isTransparent(c: unknown): boolean {
  if (typeof c !== 'string') return false;
  const s = c.replace(/\s+/g, '').toLowerCase();
  return s === 'transparent' || /^rgba\(\d+,\d+,\d+,0(\.0+)?\)$/.test(s) || /^#[0-9a-f]{6}00$/.test(s);
}
