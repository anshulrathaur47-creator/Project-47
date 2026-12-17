// Worker side of the render protocol: hosts a WebGLCompositor on a (transferred) OffscreenCanvas.
// Frames and mattes are pulled from the main thread on demand (see protocol.ts); fonts load with
// the FontFace API inside the worker (@s47/assets createFontLoader).
import { createRegistries } from '@s47/core';
import type { Asset, AssetAnalysis, AssetResolver, FontLoader, FrameProvider, FrameSource, Id, Registries, Sec } from '@s47/core';
import { createFontLoader } from '@s47/assets';
import { WebGLCompositor, errMsg } from '../compositor.ts';
import type { MatteProvider, MatteSource } from '../layers/matte.ts';
import type { FromWorker, ToWorker, WorkerCompositorInit } from './protocol.ts';

/** Minimal message port (a DedicatedWorkerGlobalScope, a MessagePort, or a test double). */
export interface PortLike {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  removeEventListener?(type: 'message', fn: (e: MessageEvent) => void): void;
}

/** What a worker setup hook may provide; everything is optional. */
export interface WorkerEnv {
  /** Plugin registries (call each package's registerAll here). Default: empty registries. */
  registries?: Registries;
  fonts?: FontLoader;
  /** Override the frame source (default: ask the main thread). */
  frames?: FrameProvider;
  matte?: MatteProvider;
  faceBox?: (t: Sec) => { x: number; y: number; w: number; h: number } | undefined;
}
/**
 * Called once on `init`. Typical app worker:
 * ```ts
 * import { serveRenderWorker } from '@s47/render/worker/host.ts';
 * serveRenderWorker((reg) => { registerTransitions(reg); registerEffects(reg); registerText(reg); });
 * ```
 */
export type WorkerSetup = (registries: Registries, init: WorkerCompositorInit) => void | WorkerEnv | Promise<void | WorkerEnv>;

/** Frame/matte provider that asks the main thread and owns (closes) what it receives. */
export class RemoteSourceProvider implements FrameProvider, MatteProvider {
  private next = 1;
  private pending = new Map<number, { resolve: (v: unknown) => void }>();
  /** Sources received for the current render (closed by {@link endFrame}). */
  private held: (ImageBitmap | VideoFrame)[] = [];
  constructor(private port: PortLike) {}

  private ask(kind: 'frame' | 'matte', assetId: Id, srcTime: Sec, mode: 'preview' | 'export'): Promise<unknown> {
    const reqId = this.next++;
    return new Promise((resolve) => {
      this.pending.set(reqId, { resolve });
      const msg: FromWorker = { type: 'need', reqId, kind, assetId, srcTime, mode };
      this.port.postMessage(msg);
    });
  }
  /** Feed a `supply` message. */
  supply(reqId: number, source: unknown) {
    const p = this.pending.get(reqId);
    if (!p) { closeSource(source); return; }
    this.pending.delete(reqId);
    if (source && typeof source === 'object' && ('close' in source)) this.held.push(source as ImageBitmap | VideoFrame);
    p.resolve(source ?? null);
  }
  async getFrame(assetId: Id, srcTime: Sec, mode: 'preview' | 'export'): Promise<FrameSource | null> {
    return (await this.ask('frame', assetId, srcTime, mode)) as FrameSource | null;
  }
  async getMatte(assetId: Id, srcTime: Sec, mode: 'preview' | 'export'): Promise<MatteSource | null> {
    return (await this.ask('matte', assetId, srcTime, mode)) as MatteSource | null;
  }
  /** Close every source received for the frame that was just rendered. */
  endFrame() { for (const s of this.held.splice(0)) closeSource(s); }
  /** Resolve all pending requests with null (dispose). */
  cancelAll() { for (const p of this.pending.values()) p.resolve(null); this.pending.clear(); this.endFrame(); }
}

function closeSource(s: unknown) {
  try { (s as { close?: () => void })?.close?.(); } catch { /* already closed */ }
}

/** AssetResolver backed by an asset table and ImageBitmaps pushed from the main thread. */
export class TableAssetResolver implements AssetResolver {
  assets: Record<Id, Asset> = {};
  images = new Map<Id, ImageBitmap>();
  get(assetId: Id) { return this.assets[assetId]; }
  image(assetId: Id) { return this.images.get(assetId); }
  setImage(assetId: Id, img: ImageBitmap | null) {
    const old = this.images.get(assetId);
    if (old && old !== img) closeSource(old);
    if (img) this.images.set(assetId, img); else this.images.delete(assetId);
  }
}

/**
 * Serve the render protocol on `port` (default: the worker global scope). Returns a disposer.
 * Exactly one compositor per worker; `init` may be sent again to replace it (e.g. after the
 * canvas changed).
 */
export function serveRenderWorker(setup?: WorkerSetup, port: PortLike = globalThis as unknown as PortLike): () => void {
  let comp: WebGLCompositor | null = null;
  let remote: RemoteSourceProvider | null = null;
  const assets = new TableAssetResolver();
  let analysis: Record<Id, AssetAnalysis> = {};
  // Serialise every request so init/render/resize keep their order even though init is async.
  let chain: Promise<void> = Promise.resolve();

  const post = (m: FromWorker, transfer: Transferable[] = []) => port.postMessage(m, transfer);
  const fail = (id: number, e: unknown) => post({ type: 'error', id, ok: false, error: errMsg(e) });

  async function handle(m: ToWorker) {
    switch (m.type) {
      case 'init': {
        comp?.dispose(); remote?.cancelAll();
        const init = m.init;
        const registries = createRegistries();
        const env = (await setup?.(registries, init)) || {};
        remote = new RemoteSourceProvider(port);
        assets.assets = init.assets ?? {};
        analysis = init.analysis ?? {};
        comp = new WebGLCompositor({
          width: init.width, height: init.height, canvas: init.canvas,
          registries: env.registries ?? registries,
          frames: env.frames ?? remote,
          matte: env.matte ?? (init.hasMatte ? remote : undefined),
          assets, fonts: env.fonts ?? createFontLoader(),
          analysis: (id) => analysis[id],
          faceBox: env.faceBox,
          mode: init.mode, fps: init.fps, background: init.background,
          preserveDrawingBuffer: init.preserveDrawingBuffer, drawCacheBytes: init.drawCacheBytes,
          onWarning: (message) => post({ type: 'warning', message }),
          onContextChange: (s) => post(s === 'lost' ? { type: 'contextlost' } : { type: 'contextrestored' }),
        });
        const gl = comp.gl;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        post({ type: 'ready', id: m.id, ok: true, info: { renderer, maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number } });
        return;
      }
      case 'render': {
        if (!comp) throw new Error('render worker: not initialised');
        try { await comp.render(m.graph); } finally { remote?.endFrame(); }
        let bitmap: ImageBitmap | undefined;
        if (m.bitmap && comp.canvas instanceof OffscreenCanvas) {
          // A copy (not transferToImageBitmap) so the canvas keeps its drawing buffer for readback.
          bitmap = await createImageBitmap(comp.canvas);
        }
        post({ type: 'done', id: m.id, ok: true, stats: { ...comp.stats }, warnings: comp.warnings.slice(), bitmap }, bitmap ? [bitmap] : []);
        return;
      }
      case 'resize':
        if (!comp) throw new Error('render worker: not initialised');
        comp.resize(m.width, m.height);
        post({ type: 'done', id: m.id, ok: true, width: comp.width, height: comp.height });
        return;
      case 'meta':
        if (m.assets) assets.assets = m.assets;
        if (m.analysis) analysis = m.analysis;
        post({ type: 'done', id: m.id, ok: true });
        return;
      case 'image':
        assets.setImage(m.assetId, m.image);
        post({ type: 'done', id: m.id, ok: true });
        return;
      case 'readPixels': {
        if (!comp) throw new Error('render worker: not initialised');
        const pixels = comp.readPixels();
        post({ type: 'done', id: m.id, ok: true, pixels, width: comp.width, height: comp.height }, [pixels.buffer]);
        return;
      }
      case 'precompile':
        if (!comp) throw new Error('render worker: not initialised');
        post({ type: 'done', id: m.id, ok: true, result: comp.precompile() });
        return;
      case 'dispose':
        comp?.dispose(); comp = null; remote?.cancelAll();
        for (const id of [...assets.images.keys()]) assets.setImage(id, null);
        post({ type: 'done', id: m.id, ok: true });
        return;
    }
  }

  const onMessage = (e: MessageEvent) => {
    const m = e.data as ToWorker;
    if (!m || typeof m !== 'object') return;
    // `supply` answers must not wait behind the render that is waiting for them.
    if (m.type === 'supply') { remote?.supply(m.reqId, m.source); return; }
    chain = chain.then(() => handle(m)).catch((err) => fail((m as { id: number }).id, err));
  };
  port.addEventListener('message', onMessage);
  return () => { port.removeEventListener?.('message', onMessage); comp?.dispose(); remote?.cancelAll(); };
}
