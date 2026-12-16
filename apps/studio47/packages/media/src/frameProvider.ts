/**
 * MediaFrameProvider: implements the core `FrameProvider` for video and still-image assets.
 *
 * Preview mode (`'preview'`, scrubbing and playback):
 * - Decodes with mediabunny `CanvasSink` (optionally downscaled to `previewHeight`), keeps an LRU of
 *   `cacheFrames` (24) canvases per asset and decodes `lookAhead` (0.5 s) ahead while playing.
 * - Sequential requests advance one live `canvases()` iterator; a backward seek or a far jump cancels
 *   it (stale iterators are `return()`ed). Random scrubbing uses single `getCanvas()` decodes, and a
 *   request that was overtaken by a newer one for the same asset resolves immediately with the
 *   nearest cached frame instead of decoding (no backlog while dragging the playhead).
 *
 * Export mode (`'export'`, frame-exact):
 * - Returns exactly what `VideoSampleSink.getSample(srcTime)` would: the last frame whose timestamp is
 *   ≤ srcTime (VFR-safe because real timestamps are used; times before the first frame give the first
 *   frame and times past the end give the last frame). For speed it walks up to 3 sequential
 *   `samples()` cursors per asset (so two clips of the same file don't thrash), decoding each packet
 *   once; any non-sequential request starts a fresh cursor.
 * - Rotated sources are drawn upright into a canvas so preview and export agree.
 *
 * Ownership: returned frames belong to the provider. Preview canvases stay valid until evicted from
 * the LRU; export `VideoFrame`s stay valid for the next few (6) calls on the same asset, then are
 * closed. Call `release()` to free everything.
 */
import { ALL_FORMATS, CanvasSink, Input, VideoSampleSink, type InputVideoTrack, type VideoSample, type WrappedCanvas } from 'mediabunny';
import type { Asset, FrameProvider, FrameSource, Id, Sec } from '@s47/core';
import { toSource, type MediaInput } from './source.ts';
import { decodeImage } from './probe.ts';
import { LruMap } from './util/lru.ts';

export interface FrameProviderOptions {
  /** Resolve an asset id to readable media (Blob/File, range-capable URL or bytes). `null` = missing. */
  open(assetId: Id): Promise<MediaInput | null> | MediaInput | null;
  /** Asset kind lookup; when absent or undefined the kind is detected from the media. */
  kind?(assetId: Id): Asset['kind'] | undefined;
  /** Preview LRU size per asset (default 24 frames). */
  cacheFrames?: number;
  /** Preview look-ahead while playing (default 0.5 s). */
  lookAhead?: Sec;
  /** Decode preview frames at this height (aspect kept). Default: native size. */
  previewHeight?: number;
  /** Longest side for decoded still images (default 3840). */
  maxImageSide?: number;
  /** Sequential export decoders per asset (default 3). */
  exportCursors?: number;
  /** Decoder preference passed to mediabunny sinks. */
  hardwareAcceleration?: 'no-preference' | 'prefer-hardware' | 'prefer-software';
}

/** Counters for diagnostics and tests. */
export interface FrameProviderStats {
  previewDecoded: number; previewHits: number; previewStale: number; previewSeeks: number; iteratorStarts: number;
  exportDecoded: number; exportCursorStarts: number;
}

const EPS = 1e-4; // 0.1 ms: absorbs float error in srcTime; real frames are ≥ 4 ms apart.
const SEQ_WINDOW = 1.0; // a forward step within this many seconds continues the live iterator
const EXPORT_SEQ_WINDOW = 2.0;
const HELD_FRAMES = 6;

interface ExportCursor { gen: AsyncGenerator<VideoSample, void, unknown>; cur: VideoSample | null; next: VideoSample | null; done: boolean; lastUsed: number }

interface VideoState {
  kind: 'video';
  input: Input; track: InputVideoTrack; rotation: 0 | 90 | 180 | 270;
  first: Sec; end: Sec; frameDur: Sec;
  canvasSink: CanvasSink;
  cache: LruMap<number, WrappedCanvas>;
  iter: AsyncGenerator<WrappedCanvas, void, unknown> | null; iterLast: Sec; iterDone: boolean;
  lastReqT: Sec; latestReq: number; lock: Promise<unknown>;
  sampleSink: VideoSampleSink; cursors: ExportCursor[]; held: VideoFrame[]; tick: number;
  /** Ring of upright canvases for rotated sources (HELD_FRAMES + 1, reused: no per-frame allocation). */
  rotRing: OffscreenCanvas[]; rotNext: number;
}
interface ImageState { kind: 'image'; bitmap: ImageBitmap }
type AssetState = VideoState | ImageState | { kind: 'none' };

export class MediaFrameProvider implements FrameProvider {
  readonly stats: FrameProviderStats = { previewDecoded: 0, previewHits: 0, previewStale: 0, previewSeeks: 0, iteratorStarts: 0, exportDecoded: 0, exportCursorStarts: 0 };
  private readonly states = new Map<Id, Promise<AssetState>>();
  private readonly cacheFrames: number;
  private readonly lookAhead: Sec;

  constructor(private readonly opts: FrameProviderOptions) {
    this.cacheFrames = Math.max(2, opts.cacheFrames ?? 24);
    this.lookAhead = Math.max(0, opts.lookAhead ?? 0.5);
  }

  async getFrame(assetId: Id, srcTime: Sec, mode: 'preview' | 'export'): Promise<FrameSource | null> {
    const st = await this.state(assetId);
    if (st.kind === 'none') return null;
    if (st.kind === 'image') return st.bitmap;
    const t = Number.isFinite(srcTime) ? srcTime : 0;
    return mode === 'export' ? this.exportFrame(st, t) : this.previewFrame(st, t);
  }

  prefetch(assetId: Id, from: Sec, to: Sec): void {
    void this.state(assetId).then((st) => {
      if (st.kind !== 'video') return;
      const req = st.latestReq;
      return this.locked(st, async () => {
        if (st.latestReq !== req) return;
        const t = clamp(from, st.first, st.end - st.frameDur / 2);
        if (!this.findCached(st, t)) {
          if (!st.iter || st.iterDone || t < st.iterLast - EPS || t - st.iterLast > SEQ_WINDOW) this.startIterator(st, t);
        }
        await this.fill(st, Math.min(to, t + 2 * this.lookAhead + st.frameDur), req);
      });
    }).catch(() => { /* prefetch is best effort */ });
  }

  release(assetId?: Id): void {
    const ids = assetId === undefined ? [...this.states.keys()] : [assetId];
    for (const id of ids) {
      const p = this.states.get(id);
      this.states.delete(id);
      void p?.then((st) => disposeState(st)).catch(() => {});
    }
  }

  // ------------------------------------------------------------------ state
  private state(assetId: Id): Promise<AssetState> {
    let p = this.states.get(assetId);
    if (!p) {
      p = this.createState(assetId);
      this.states.set(assetId, p);
      p.catch(() => this.states.delete(assetId));
    }
    return p;
  }

  private async createState(assetId: Id): Promise<AssetState> {
    const src = await this.opts.open(assetId);
    if (src == null) return { kind: 'none' };
    let kind = this.opts.kind?.(assetId);
    if (kind === 'audio' || kind === 'font' || kind === 'lottie') return { kind: 'none' };
    if (kind === undefined && typeof Blob !== 'undefined' && src instanceof Blob && src.type.startsWith('image/')) kind = 'image';
    if (kind === 'image') return this.imageState(src);
    const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
    if (!(await input.canRead())) {
      input.dispose();
      return this.imageState(src); // unknown container: try it as an image
    }
    const track = await input.getPrimaryVideoTrack();
    if (!track) { input.dispose(); return { kind: 'none' }; }
    const [first, end, stats, rotation] = await Promise.all([
      track.getFirstTimestamp(), track.computeDuration(), track.computePacketStats(60), track.getRotation(),
    ]);
    const frameDur = stats.averagePacketRate > 0 && Number.isFinite(stats.averagePacketRate) ? 1 / stats.averagePacketRate : 1 / 30;
    const decoderOptions = this.opts.hardwareAcceleration ? { hardwareAcceleration: this.opts.hardwareAcceleration } : undefined;
    const canvasSink = new CanvasSink(track, { height: this.opts.previewHeight, poolSize: 0, decoderOptions });
    const st: VideoState = {
      kind: 'video', input, track, rotation, first, end: Math.max(end, first + frameDur), frameDur, canvasSink,
      cache: new LruMap<number, WrappedCanvas>(this.cacheFrames),
      iter: null, iterLast: -Infinity, iterDone: true, lastReqT: NaN, latestReq: 0, lock: Promise.resolve(),
      sampleSink: new VideoSampleSink(track, decoderOptions), cursors: [], held: [], tick: 0, rotRing: [], rotNext: 0,
    };
    return st;
  }

  private async imageState(src: MediaInput): Promise<AssetState> {
    const max = this.opts.maxImageSide ?? 3840;
    let bmp = await decodeImage(src);
    const long = Math.max(bmp.width, bmp.height);
    if (long > max) {
      const s = max / long;
      const resized = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * s), resizeHeight: Math.round(bmp.height * s), resizeQuality: 'high' });
      bmp.close();
      bmp = resized;
    }
    return { kind: 'image', bitmap: bmp };
  }

  private locked<T>(st: VideoState, fn: () => Promise<T>): Promise<T> {
    const run = st.lock.then(fn, fn);
    st.lock = run.catch(() => {});
    return run;
  }

  // ------------------------------------------------------------------ preview
  private findCached(st: VideoState, t: Sec): WrappedCanvas | undefined {
    for (const w of st.cache.values()) {
      const dur = w.duration > 0 ? w.duration : st.frameDur;
      if (w.timestamp <= t + EPS && t + EPS < w.timestamp + dur) return w;
    }
    return undefined;
  }

  private nearestCached(st: VideoState, t: Sec): WrappedCanvas | undefined {
    let best: WrappedCanvas | undefined; let bd = Infinity;
    for (const w of st.cache.values()) {
      const d = Math.abs(w.timestamp - t);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }

  private put(st: VideoState, w: WrappedCanvas): void {
    st.cache.set(Math.round(w.timestamp * 1e6), w);
    this.stats.previewDecoded++;
  }

  private startIterator(st: VideoState, t: Sec): void {
    void st.iter?.return(undefined).catch(() => {});
    st.iter = st.canvasSink.canvases(t);
    st.iterLast = -Infinity;
    st.iterDone = false;
    this.stats.iteratorStarts++;
  }

  /** Advance the live iterator until it has produced a frame at or beyond `until` (or ends / is overtaken). */
  private async fill(st: VideoState, until: Sec, req?: number): Promise<void> {
    while (st.iter && !st.iterDone && st.iterLast < until - EPS) {
      if (req !== undefined && st.latestReq !== req) return; // a newer request wants the decoder
      const r = await st.iter.next();
      if (r.done) { st.iterDone = true; return; }
      st.iterLast = r.value.timestamp;
      this.put(st, r.value);
    }
  }

  private async previewFrame(st: VideoState, srcTime: Sec): Promise<FrameSource | null> {
    const t = clamp(srcTime, st.first, st.end - Math.min(st.frameDur / 2, 1e-3));
    const hit = this.findCached(st, t);
    if (hit) {
      this.stats.previewHits++;
      st.cache.get(Math.round(hit.timestamp * 1e6));
      const prev = st.lastReqT; st.lastReqT = t;
      if (st.iter && !st.iterDone && t >= prev - EPS) this.scheduleLookAhead(st, t);
      return hit.canvas;
    }
    const req = ++st.latestReq;
    return this.locked(st, async () => {
      const again = this.findCached(st, t);
      if (again) { st.lastReqT = t; this.stats.previewHits++; return again.canvas; }
      if (req !== st.latestReq) {
        // Overtaken while waiting (fast scrubbing): answer with what we have, skip the decode.
        const near = this.nearestCached(st, t);
        if (near) { this.stats.previewStale++; return near.canvas; }
      }
      const prev = st.lastReqT;
      st.lastReqT = t;
      const sequential = st.iter && !st.iterDone && t >= st.iterLast - EPS && t - st.iterLast <= SEQ_WINDOW;
      const playingForward = Number.isFinite(prev) && t > prev && t - prev <= SEQ_WINDOW / 2;
      if (sequential || playingForward) {
        if (!sequential) this.startIterator(st, t);
        await this.fill(st, t);
        const f = this.findCached(st, t) ?? (st.iterDone ? this.lastFrame(st) : undefined);
        if (f) { this.scheduleLookAhead(st, t); return f.canvas; }
      }
      // Random access (scrub / seek): one exact decode, iterator cancelled.
      this.stats.previewSeeks++;
      if (st.iter) { void st.iter.return(undefined).catch(() => {}); st.iter = null; st.iterDone = true; }
      const w = (await st.canvasSink.getCanvas(t)) ?? (await st.canvasSink.getCanvas(st.first));
      if (!w) return null;
      this.put(st, w);
      return w.canvas;
    });
  }

  private lastFrame(st: VideoState): WrappedCanvas | undefined {
    let best: WrappedCanvas | undefined;
    for (const w of st.cache.values()) if (!best || w.timestamp > best.timestamp) best = w;
    return best;
  }

  private scheduleLookAhead(st: VideoState, t: Sec): void {
    if (!st.iter || st.iterDone || this.lookAhead <= 0) return;
    const target = Math.min(t + this.lookAhead, st.end);
    if (st.iterLast >= target - EPS) return;
    const req = st.latestReq;
    void this.locked(st, () => this.fill(st, target, req)).catch(() => {});
  }

  // ------------------------------------------------------------------ export
  private async exportFrame(st: VideoState, srcTime: Sec): Promise<FrameSource | null> {
    return this.locked(st, async () => {
      const t = Math.max(srcTime, st.first);
      st.tick++;
      // Pick the cursor positioned at or before t (closest), within the sequential window.
      let cur: ExportCursor | undefined;
      for (const c of st.cursors) {
        if (!c.cur || c.cur.timestamp > t + EPS || t - c.cur.timestamp > EXPORT_SEQ_WINDOW) continue;
        if (!cur || c.cur.timestamp > cur.cur!.timestamp) cur = c;
      }
      if (!cur) cur = await this.newCursor(st, t);
      cur.lastUsed = st.tick;
      while (cur.next && cur.next.timestamp <= t + EPS) {
        cur.cur?.close();
        cur.cur = cur.next;
        cur.next = await this.pull(cur);
      }
      const sample = cur.cur;
      if (!sample) return null;
      return this.hold(st, this.toFrame(st, sample));
    });
  }

  private async pull(c: ExportCursor): Promise<VideoSample | null> {
    if (c.done) return null;
    const r = await c.gen.next();
    if (r.done) { c.done = true; return null; }
    this.stats.exportDecoded++;
    return r.value;
  }

  private async newCursor(st: VideoState, t: Sec): Promise<ExportCursor> {
    const max = this.opts.exportCursors ?? 3;
    if (st.cursors.length >= max) {
      st.cursors.sort((a, b) => a.lastUsed - b.lastUsed);
      closeCursor(st.cursors.shift()!);
    }
    this.stats.exportCursorStarts++;
    // samples(t) starts at the frame that contains t (last frame with timestamp ≤ t), like getSample.
    const c: ExportCursor = { gen: st.sampleSink.samples(t), cur: null, next: null, done: false, lastUsed: st.tick };
    c.cur = await this.pull(c);
    if (c.cur && c.cur.timestamp > t + EPS && t > st.first + EPS) {
      // Defensive: if the iterator started after t, fall back to the exact lookup for this frame.
      const exact = await st.sampleSink.getSample(t);
      if (exact) { c.next = c.cur; c.cur = exact; this.stats.exportDecoded++; }
    } else {
      c.next = await this.pull(c);
    }
    st.cursors.push(c);
    return c;
  }

  private toFrame(st: VideoState, s: VideoSample): FrameSource {
    if (st.rotation === 0 && !s.rotation && !s.flip) return s.toVideoFrame();
    // displayWidth/displayHeight already include rotation and flip (mediabunny ≥ 1.60), and
    // drawWithFit applies the sample's own rotation + flip: the canvas is the upright display size.
    const rw = s.displayWidth, rh = s.displayHeight;
    // Reuse a ring of HELD_FRAMES + 1 canvases: the frame returned now stays intact for as long as a
    // VideoFrame would (the next HELD_FRAMES calls), without allocating 8 MB per exported frame.
    const slot = st.rotNext++ % (HELD_FRAMES + 1);
    let c = st.rotRing[slot];
    if (!c) c = st.rotRing[slot] = new OffscreenCanvas(rw, rh);
    else if (c.width !== rw || c.height !== rh) { c.width = rw; c.height = rh; }
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, rw, rh);
    s.drawWithFit(ctx, { fit: 'fill' });
    return c;
  }

  private hold(st: VideoState, f: FrameSource): FrameSource {
    if (typeof VideoFrame !== 'undefined' && f instanceof VideoFrame) {
      st.held.push(f);
      while (st.held.length > HELD_FRAMES) st.held.shift()!.close();
    }
    return f;
  }
}

function closeCursor(c: ExportCursor): void {
  c.cur?.close(); c.next?.close(); c.cur = c.next = null; c.done = true;
  void c.gen.return(undefined).catch(() => {});
}

function disposeState(st: AssetState): void {
  if (st.kind === 'image') st.bitmap.close();
  if (st.kind !== 'video') return;
  void st.iter?.return(undefined).catch(() => {});
  st.cursors.forEach(closeCursor);
  st.held.forEach((f) => f.close());
  st.cache.clear();
  st.rotRing.length = 0;
  st.input.dispose();
}

function clamp(x: number, lo: number, hi: number): number { return Math.min(Math.max(x, lo), Math.max(lo, hi)); }
