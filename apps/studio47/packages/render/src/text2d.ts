// Scratch 2D canvases for draw layers, and the per-(clip, page, time-bucket) texture cache.

export type Ctx2D = OffscreenCanvasRenderingContext2D;

/** Create a 2D-capable canvas (OffscreenCanvas when available, else a DOM canvas). */
export function makeCanvas(w: number, h: number): OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return c as unknown as OffscreenCanvas;
}

/**
 * Pool of frame-sized 2D canvases. `begin` hands out a canvas whose context is fully reset
 * (identity transform scaled so plugins draw in PROJECT px, cleared, default state).
 */
export class CanvasPool {
  private free: OffscreenCanvas[] = [];
  private ctxs = new WeakMap<OffscreenCanvas, Ctx2D>();
  acquire(w: number, h: number, scaleX: number, scaleY: number): Ctx2D {
    let c = this.free.pop();
    if (!c) c = makeCanvas(w, h);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    let ctx = this.ctxs.get(c);
    if (!ctx) {
      ctx = c.getContext('2d', { alpha: true, willReadFrequently: false }) as Ctx2D;
      this.ctxs.set(c, ctx);
    }
    resetCtx(ctx, w, h);
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    return ctx;
  }
  release(ctx: Ctx2D) { this.free.push(ctx.canvas as OffscreenCanvas); }
  clear() { this.free.length = 0; }
}

/** Reset every piece of 2D state a plugin may have changed, and clear the pixels. */
export function resetCtx(ctx: Ctx2D, w: number, h: number) {
  const anyCtx = ctx as Ctx2D & { reset?: () => void };
  if (typeof anyCtx.reset === 'function') { anyCtx.reset(); return; }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 1; ctx.setLineDash([]); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  ctx.direction = 'inherit'; ctx.font = '10px sans-serif'; ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, w, h);
}

// ---------------------------------------------------------------------------------------------
// Draw cache
// ---------------------------------------------------------------------------------------------

const objIds = new WeakMap<object, number>();
let nextObjId = 1;
/** Stable id for an object reference (identity, not structure). */
export function objectId(o: object): number {
  let id = objIds.get(o);
  if (!id) { id = nextObjId++; objIds.set(o, id); }
  return id;
}

/**
 * Shallow signature of draw-layer props: primitives by value, objects/arrays by IDENTITY. Objects
 * that evaluate() passes through from the project (caption `cues`, words arrays) keep their
 * identity while the project is unchanged, so the signature is stable across frames; anything
 * re-created per frame simply misses the cache (always safe).
 */
export function propsSignature(props: Record<string, unknown>): string {
  const keys = Object.keys(props).sort();
  let s = '';
  for (const k of keys) {
    const v = props[k];
    let enc: string;
    if (v === null || v === undefined) enc = String(v);
    else if (typeof v === 'object') enc = '#' + objectId(v as object);
    else if (typeof v === 'function') enc = 'fn';
    else enc = typeof v === 'string' ? JSON.stringify(v) : String(v);
    s += k + '=' + enc + ';';
  }
  return s;
}

/**
 * Optional, duck-typed hint a CaptionStyle / ElementPlugin may carry (not part of the frozen core
 * type): `cacheBucket` seconds. The draw output is assumed identical for every localT inside one
 * bucket. 0/undefined = one bucket per frame (always safe); Infinity = static per page/props.
 */
export interface DrawCacheHint { cacheBucket?: number }

export interface DrawKeyInput {
  pluginKind: string; pluginId: string; clipId: string; page: number;
  localT: number; fps: number; bucket?: number; width: number; height: number; props: Record<string, unknown>;
}
/** Cache key for a draw-layer render. */
export function drawKey(k: DrawKeyInput): string {
  const b = k.bucket;
  let tb: string;
  if (b === Infinity) tb = 'static';
  else if (b && b > 0) tb = String(Math.floor(k.localT / b + 1e-6));
  else tb = String(Math.round(k.localT * k.fps * 1000) / 1000); // one bucket per (sub)frame
  return `${k.pluginKind}|${k.pluginId}|${k.clipId}|${k.width}x${k.height}|p${k.page}|t${tb}|${propsSignature(k.props)}`;
}

/** Byte-bounded LRU of uploaded draw-layer textures. Evicted textures go back through `onEvict`. */
export class DrawCache {
  private map = new Map<string, { tex: WebGLTexture; bytes: number }>();
  private bytes = 0;
  hits = 0; misses = 0;
  constructor(public maxBytes: number, private onEvict: (t: WebGLTexture) => void) {}
  get(key: string): WebGLTexture | undefined {
    const e = this.map.get(key);
    if (!e) { this.misses++; return undefined; }
    this.map.delete(key); this.map.set(key, e); this.hits++;
    return e.tex;
  }
  set(key: string, tex: WebGLTexture, bytes: number) {
    const old = this.map.get(key);
    if (old) { this.map.delete(key); this.bytes -= old.bytes; if (old.tex !== tex) this.onEvict(old.tex); }
    this.map.set(key, { tex, bytes }); this.bytes += bytes;
    while (this.bytes > this.maxBytes && this.map.size > 1) {
      const [k, e] = this.map.entries().next().value as [string, { tex: WebGLTexture; bytes: number }];
      this.map.delete(k); this.bytes -= e.bytes; this.onEvict(e.tex);
    }
  }
  has(key: string) { return this.map.has(key); }
  get size() { return this.map.size; }
  /** Drop all entries (`lost`: textures are dead, do not hand them back). */
  clear(lost = false) {
    if (!lost) for (const e of this.map.values()) this.onEvict(e.tex);
    this.map.clear(); this.bytes = 0;
  }
}
