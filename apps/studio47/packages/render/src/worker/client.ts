// Main-thread side of the render protocol, plus `createRenderer`, which picks the worker path when
// OffscreenCanvas transfer is available and falls back to a main-thread WebGLCompositor otherwise.
import type { Asset, AssetAnalysis, FrameProvider, FrameSource, Id, RenderGraph } from '@s47/core';
import { WebGLCompositor, errMsg, type RenderCompositorOptions, type RenderStats } from '../compositor.ts';
import type { MatteProvider, MatteSource } from '../layers/matte.ts';
import { isRawMatte, matteBytes } from '../layers/matte.ts';
import { cloneableAnalysis, type FromWorker, type MatteBytes, type ToWorker, type WorkerCompositorInit } from './protocol.ts';

/** The renderer surface the Player and the app use; both paths implement it. */
export interface PreviewRenderer {
  readonly width: number; readonly height: number;
  /** 'worker' or 'main' (fallback). */
  readonly kind: 'worker' | 'main';
  render(graph: RenderGraph): Promise<void>;
  resize(width: number, height: number): void;
  /** Last frame as RGBA rows top-to-bottom at render size. */
  readPixels(): Promise<{ pixels: Uint8Array; width: number; height: number }>;
  /** Push project metadata (asset table, analysis) after edits. */
  setMeta(assets?: Record<Id, Asset>, analysis?: Record<Id, AssetAnalysis>): void;
  readonly stats: RenderStats | undefined;
  readonly warnings: string[];
  dispose(): void;
}

export interface WorkerClientOptions {
  /** Worker running `serveRenderWorker` (e.g. `new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })`). */
  worker: Worker;
  /** Main-thread frame source answering the worker's frame requests. */
  frames: FrameProvider;
  matte?: MatteProvider;
  onWarning?: (message: string) => void;
  onContextChange?: (state: 'lost' | 'restored') => void;
}

/**
 * Talks to a render worker. `render()` resolves when the worker has presented the frame. Frame
 * requests from the worker are answered from `frames`: VideoFrames are cloned and transferred,
 * everything else is copied into a transferable ImageBitmap (the provider keeps ownership of what
 * it returned, per the FrameProvider contract).
 */
export class RenderWorkerClient implements PreviewRenderer {
  readonly kind = 'worker' as const;
  width: number; height: number;
  stats: RenderStats | undefined;
  warnings: string[] = [];
  /** Renderer string reported by the worker's GL context. */
  info: { renderer: string; maxTextureSize: number } | null = null;
  private next = 1;
  private pending = new Map<number, { resolve: (m: Extract<FromWorker, { ok: true }>) => void; reject: (e: Error) => void }>();
  private disposed = false;
  readonly ready: Promise<void>;

  constructor(private o: WorkerClientOptions, init: WorkerCompositorInit) {
    this.width = init.width; this.height = init.height;
    o.worker.addEventListener('message', this.onMessage);
    o.worker.addEventListener('error', this.onError);
    const transfer: Transferable[] = init.canvas ? [init.canvas] : [];
    const msg = { ...init, analysis: cloneableAnalysis(init.analysis), hasMatte: init.hasMatte ?? !!o.matte };
    this.ready = this.call({ type: 'init', id: 0, init: msg }, transfer).then((m) => {
      if (m.type === 'ready') this.info = m.info;
    });
    this.ready.catch(() => undefined); // observed by render()/createRenderer; avoid unhandled noise
  }

  private onError = (e: ErrorEvent) => {
    const err = new Error('render worker error: ' + (e.message || 'unknown'));
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  };

  private onMessage = (e: MessageEvent) => {
    const m = e.data as FromWorker;
    if (!m || typeof m !== 'object') return;
    switch (m.type) {
      case 'need': void this.answer(m); return;
      case 'warning': try { this.o.onWarning?.(m.message); } catch { /* ignore */ } return;
      case 'contextlost': this.o.onContextChange?.('lost'); return;
      case 'contextrestored': this.o.onContextChange?.('restored'); return;
      default: {
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.ok) p.resolve(m); else p.reject(new Error(m.error));
      }
    }
  };

  private call(msg: ToWorker, transfer: Transferable[] = []): Promise<Extract<FromWorker, { ok: true }>> {
    if (this.disposed) return Promise.reject(new Error('render worker disposed'));
    const id = this.next++;
    (msg as { id: number }).id = id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.o.worker.postMessage(msg, transfer);
    });
  }

  private async answer(m: Extract<FromWorker, { type: 'need' }>) {
    let source: ImageBitmap | VideoFrame | MatteBytes | null = null;
    let error: string | undefined;
    try {
      if (m.kind === 'frame') source = await toTransferable(await this.o.frames.getFrame(m.assetId, m.srcTime, m.mode));
      else if (this.o.matte) source = await matteToTransferable(await this.o.matte.getMatte(m.assetId, m.srcTime, m.mode, null));
    } catch (e) { error = errMsg(e); source = null; }
    const transfer: Transferable[] = [];
    if (source) {
      if ('data' in source && !(typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap)) transfer.push((source as MatteBytes).data.buffer as ArrayBuffer);
      else transfer.push(source as Transferable);
    }
    if (this.disposed) { for (const t of transfer) (t as { close?: () => void }).close?.(); return; }
    const msg: ToWorker = { type: 'supply', reqId: m.reqId, source, error };
    this.o.worker.postMessage(msg, transfer);
  }

  async render(graph: RenderGraph): Promise<void> {
    await this.ready;
    const r = await this.call({ type: 'render', id: 0, graph });
    if (r.type === 'done') { this.stats = r.stats; this.warnings = r.warnings ?? []; }
  }
  /** Render and get the frame back as an ImageBitmap (for drawing into a 2D canvas or export). */
  async renderToBitmap(graph: RenderGraph): Promise<ImageBitmap> {
    await this.ready;
    const r = await this.call({ type: 'render', id: 0, graph, bitmap: true });
    if (r.type !== 'done' || !r.bitmap) throw new Error('render worker returned no bitmap');
    this.stats = r.stats; this.warnings = r.warnings ?? [];
    return r.bitmap;
  }
  resize(width: number, height: number) {
    width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
    if (width === this.width && height === this.height) return;
    this.width = width; this.height = height;
    void this.ready.then(() => this.call({ type: 'resize', id: 0, width, height })).catch(() => undefined);
  }
  setMeta(assets?: Record<Id, Asset>, analysis?: Record<Id, AssetAnalysis>) {
    void this.ready.then(() => this.call({ type: 'meta', id: 0, assets, analysis: cloneableAnalysis(analysis) })).catch(() => undefined);
  }
  /** Give the worker a still image for an asset (used when the frame provider has none). */
  async setImage(assetId: Id, image: ImageBitmap | null) {
    await this.ready;
    await this.call({ type: 'image', id: 0, assetId, image }, image ? [image] : []);
  }
  async readPixels() {
    await this.ready;
    const r = await this.call({ type: 'readPixels', id: 0 });
    if (r.type !== 'done' || !r.pixels) throw new Error('readPixels failed');
    return { pixels: r.pixels, width: r.width!, height: r.height! };
  }
  async precompile() {
    await this.ready;
    const r = await this.call({ type: 'precompile', id: 0 });
    return (r.type === 'done' ? r.result : []) as ReturnType<WebGLCompositor['precompile']>;
  }
  dispose() {
    if (this.disposed) return;
    try { this.o.worker.postMessage({ type: 'dispose', id: -1 } satisfies ToWorker); } catch { /* ignore */ }
    this.disposed = true;
    for (const p of this.pending.values()) p.reject(new Error('render worker disposed'));
    this.pending.clear();
    this.o.worker.removeEventListener('message', this.onMessage);
    this.o.worker.removeEventListener('error', this.onError);
  }
}

/** Copy/clone a provider-owned frame into something we may transfer (and the worker may close). */
export async function toTransferable(f: FrameSource | null): Promise<ImageBitmap | VideoFrame | null> {
  if (!f) return null;
  if (typeof VideoFrame !== 'undefined' && f instanceof VideoFrame) return f.clone();
  return createImageBitmap(f as ImageBitmapSource);
}
async function matteToTransferable(m: MatteSource | null): Promise<ImageBitmap | VideoFrame | MatteBytes | null> {
  if (!m) return null;
  if (isRawMatte(m)) {
    const data = m.data instanceof Float32Array ? m.data.slice() : matteBytes(m.data).slice();
    return { width: m.width, height: m.height, data };
  }
  if (typeof ImageData !== 'undefined' && m instanceof ImageData) return createImageBitmap(m);
  return toTransferable(m as FrameSource);
}

/** Main-thread fallback wrapping a WebGLCompositor in the PreviewRenderer surface. */
export class MainThreadRenderer implements PreviewRenderer {
  readonly kind = 'main' as const;
  readonly compositor: WebGLCompositor;
  private table: { assets: Record<Id, Asset>; analysis: Record<Id, AssetAnalysis> };
  constructor(opts: RenderCompositorOptions) {
    const table = this.table = { assets: {} as Record<Id, Asset>, analysis: {} as Record<Id, AssetAnalysis> };
    const baseAssets = opts.assets, baseAnalysis = opts.analysis;
    this.compositor = new WebGLCompositor({
      ...opts,
      assets: { get: (id) => table.assets[id] ?? baseAssets.get(id), image: (id) => baseAssets.image(id) },
      analysis: (id) => table.analysis[id] ?? baseAnalysis(id),
    });
  }
  get width() { return this.compositor.width; }
  get height() { return this.compositor.height; }
  get stats() { return this.compositor.stats; }
  get warnings() { return this.compositor.warnings; }
  render(graph: RenderGraph) { return this.compositor.render(graph); }
  resize(w: number, h: number) { this.compositor.resize(w, h); }
  async readPixels() { return { pixels: this.compositor.readPixels(), width: this.compositor.width, height: this.compositor.height }; }
  setMeta(assets?: Record<Id, Asset>, analysis?: Record<Id, AssetAnalysis>) {
    if (assets) this.table.assets = assets;
    if (analysis) this.table.analysis = analysis;
  }
  dispose() { this.compositor.dispose(); }
}

export interface CreateRendererOptions extends RenderCompositorOptions {
  /** Visible canvas. With a worker it is transferred (it can then only be drawn by the worker). */
  canvas: HTMLCanvasElement;
  /** Worker factory; omit (or return null) to force the main-thread path. */
  worker?: () => Worker | null;
  /** Data the worker's setup hook receives as `init.extra`. */
  workerExtra?: unknown;
  /** Asset table / analysis for the worker (functions cannot cross threads). */
  assetTable?: Record<Id, Asset>;
  analysisTable?: Record<Id, AssetAnalysis>;
}

/**
 * Build the preview renderer: a render worker on a transferred OffscreenCanvas when the platform
 * supports it (Chromium, Electron, Android WebView), otherwise a main-thread WebGLCompositor on
 * the same canvas. A worker that fails to initialise also falls back (the canvas is then
 * unusable for WebGL on the main thread, so a fresh canvas replaces it in the DOM).
 */
export async function createRenderer(o: CreateRendererOptions): Promise<PreviewRenderer> {
  const canTransfer = typeof (o.canvas as HTMLCanvasElement & { transferControlToOffscreen?: unknown }).transferControlToOffscreen === 'function'
    && typeof OffscreenCanvas !== 'undefined';
  let worker: Worker | null = null;
  if (canTransfer && o.worker) { try { worker = o.worker(); } catch { worker = null; } }
  if (worker) {
    o.canvas.width = Math.max(1, Math.round(o.width)); o.canvas.height = Math.max(1, Math.round(o.height));
    const off = o.canvas.transferControlToOffscreen();
    const client = new RenderWorkerClient(
      { worker, frames: o.frames, matte: o.matte, onWarning: o.onWarning, onContextChange: o.onContextChange },
      { width: o.width, height: o.height, canvas: off, mode: o.mode, fps: o.fps, background: o.background,
        preserveDrawingBuffer: o.preserveDrawingBuffer, drawCacheBytes: o.drawCacheBytes,
        assets: o.assetTable, analysis: o.analysisTable, hasMatte: !!o.matte, extra: o.workerExtra },
    );
    try { await client.ready; return client; }
    catch (e) {
      client.dispose(); worker.terminate();
      o.onWarning?.(`render worker failed (${errMsg(e)}); using the main thread`);
      const fresh = o.canvas.cloneNode(false) as HTMLCanvasElement;
      o.canvas.replaceWith(fresh);
      return new MainThreadRenderer({ ...o, canvas: fresh });
    }
  }
  return new MainThreadRenderer(o);
}
