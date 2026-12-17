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
export interface DrawCacheHint {
  cacheBucket?: number;
  /**
   * 'auto' (default): the compositor tracks the painted box (see drawBounds.ts) and uploads and
   * composites only that box. 'full': always the whole frame (for plugins that paint in ways the
   * tracker cannot see, e.g. through `ctx2d.canvas` from another context).
   */
  bounds?: 'auto' | 'full';
}

export interface DrawKeyInput {
  pluginKind: string; pluginId: string; clipId: string; page: number;
  localT: number; fps: number; bucket?: number; width: number; height: number; props: Record<string, unknown>;
}
/** Time-bucket part of a draw-cache key. */
function timeBucket(k: DrawKeyInput): string {
  const b = k.bucket;
  if (b === Infinity) return 'static';
  if (b && b > 0) return String(Math.floor(k.localT / b + 1e-6));
  return String(Math.round(k.localT * k.fps * 1000) / 1000); // one bucket per (sub)frame
}
/** Everything in a draw-cache key except the time bucket: the renders of one clip/page/props. */
export function drawGroup(k: DrawKeyInput): string {
  return `${k.pluginKind}|${k.pluginId}|${k.clipId}|${k.width}x${k.height}|p${k.page}|${propsSignature(k.props)}`;
}
/** Cache key for a draw-layer render. */
export function drawKey(k: DrawKeyInput): string {
  return `t${timeBucket(k)}|${drawGroup(k)}`;
}

/**
 * Byte-bounded LRU of draw-layer renders. Evicted values go back through `onEvict`. Entries may
 * belong to a group (one clip/page/props); a group keeps at most `groupCap` entries, so an
 * animated caption that changes every frame recycles a few textures instead of filling the cache
 * with frames that will not come back (scrubbing back simply re-draws).
 */
export class DrawCache<V = WebGLTexture> {
  private map = new Map<string, { v: V; bytes: number; group?: string }>();
  private groups = new Map<string, string[]>();
  private bytes = 0;
  hits = 0; misses = 0;
  constructor(public maxBytes: number, private onEvict: (v: V) => void, public groupCap = 3) {}
  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) { this.misses++; return undefined; }
    this.map.delete(key); this.map.set(key, e); this.hits++;
    if (e.group) { const g = this.groups.get(e.group)!; g.splice(g.indexOf(key), 1); g.push(key); }
    return e.v;
  }
  set(key: string, v: V, bytes: number, group?: string) {
    if (this.map.has(key)) this.drop(key, this.map.get(key)!.v !== v);
    this.map.set(key, { v, bytes, group }); this.bytes += bytes;
    if (group) {
      let g = this.groups.get(group);
      if (!g) { g = []; this.groups.set(group, g); }
      g.push(key);
      while (g.length > this.groupCap) this.drop(g[0], true);
    }
    while (this.bytes > this.maxBytes && this.map.size > 1) this.drop(this.map.keys().next().value as string, true);
  }
  private drop(key: string, evict: boolean) {
    const e = this.map.get(key);
    if (!e) return;
    this.map.delete(key); this.bytes -= e.bytes;
    if (e.group) {
      const g = this.groups.get(e.group);
      if (g) { const i = g.indexOf(key); if (i >= 0) g.splice(i, 1); if (!g.length) this.groups.delete(e.group); }
    }
    if (evict) this.onEvict(e.v);
  }
  has(key: string) { return this.map.has(key); }
  get size() { return this.map.size; }
  get byteSize() { return this.bytes; }
  /** Drop all entries (`lost`: textures are dead, do not hand them back). */
  clear(lost = false) {
    if (!lost) for (const e of this.map.values()) this.onEvict(e.v);
    this.map.clear(); this.groups.clear(); this.bytes = 0;
  }
}
