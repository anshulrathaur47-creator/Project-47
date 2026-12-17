// WebGL2 compositor: renders core RenderGraphs (see README for the full pipeline and contracts).
import { hashString, isHexColor, parseHex } from '@s47/core';
import type {
  AssetResolver, Compositor, CompositorFactory, CompositorOptions, DrawCtx, FontLoader, FrameProvider, FrameSource,
  Hex, JSONSchema, RenderGraph, RenderLayer, ResolvedEffect, Registries,
} from '@s47/core';
import { createGL, Quad, watchContextLoss, type AnyCanvas } from './gl/context.ts';
import { isPixelExact } from './math.ts';
import { bindTarget, blit, screenTarget, setScissor, TargetPool, type Box, type RenderTarget } from './gl/fbo.ts';
import { ShaderCache, UniformBinder, type Program } from './gl/shaderCache.ts';
import { BLEND_FS, COPY_FS, FULLSCREEN_VS, PLACE_FS, PLACE_VS, pluginFragment } from './gl/shaders.ts';
import { isImmutableSource, TexturePool, uploadSource } from './gl/texturePool.ts';
import { BLEND_INDEX, FAST_BLENDS, type Accum, type BlendMode, type EffectInfo, type Placeable } from './engine.ts';
import type { MatteProvider, MatteSource } from './layers/matte.ts';
import { CanvasPool, DrawCache, makeCanvas, type Ctx2D } from './text2d.ts';
import { renderMediaLayer } from './layers/media.ts';
import { renderDrawLayer, drawLayerFonts, type DrawEntry } from './layers/draw.ts';
import { renderTransitionLayer } from './layers/transition.ts';
import { renderAdjustmentLayer } from './layers/adjustment.ts';

/** Options of the WebGL compositor: the core CompositorOptions plus render-only extras. */
export interface RenderCompositorOptions extends CompositorOptions {
  /** 'preview' lets the FrameProvider return the nearest cached frame; 'export' must be exact. Default 'preview'. */
  mode?: 'preview' | 'export';
  /** Project fps (for DrawCtx.fps and draw-cache buckets). Default 30. */
  fps?: number;
  /** Frame background (under every layer). Default opaque black. */
  background?: Hex | [number, number, number, number];
  /** Person matte source for `matte: 'person' | 'invert-person'` media layers. */
  matte?: MatteProvider;
  /** Keep the drawing buffer after present (needed for capture/readback from the canvas). Default true. */
  preserveDrawingBuffer?: boolean;
  /** GPU bytes kept by the draw-layer texture cache. Default 64 MB. */
  drawCacheBytes?: number;
  /** Called once per distinct warning (missing plugin, shader error, missing frame…). */
  onWarning?: (message: string) => void;
  /** Called when the WebGL context is lost / restored (renders are skipped while lost). */
  onContextChange?: (state: 'lost' | 'restored') => void;
}

/** Statistics of the last render. */
export interface RenderStats {
  /** Wall time of the GL part of the last render (ms). */
  gpuSubmitMs: number;
  /** Wall time of the whole last render including frame/font waits (ms). */
  totalMs: number;
  layers: number; passes: number; uploads: number; drawCacheHits: number; drawCacheMisses: number;
}

interface Slot { tex: WebGLTexture; w: number; h: number; src: unknown; used: number; mips: boolean }

/** Shallow-merge `schema.properties[*].default` under explicit params. */
export function withSchemaDefaults(schema: JSONSchema | undefined, params: Record<string, unknown>): Record<string, unknown> {
  const props = schema?.properties;
  if (!props) return params;
  const out: Record<string, unknown> = {};
  for (const [k, s] of Object.entries(props)) if (s && s.default !== undefined) out[k] = s.default;
  return Object.assign(out, params);
}

/** Parse a background option into premultiplied-ready RGBA 0..1. */
export function parseBackground(bg: RenderCompositorOptions['background']): [number, number, number, number] {
  if (Array.isArray(bg) && bg.length === 4) return bg.map((v) => Math.min(1, Math.max(0, Number(v) || 0))) as [number, number, number, number];
  if (typeof bg === 'string' && isHexColor(bg)) { const [r, g, b, a] = parseHex(bg); return [r / 255, g / 255, b / 255, a]; }
  return [0, 0, 0, 1];
}

/**
 * WebGL2 RenderGraph compositor. One instance per canvas. `render()` calls are serialised; each
 * one fetches frames/mattes/fonts first (async), then runs the GL passes synchronously and
 * presents to the canvas. It never throws for content problems (missing plugins, broken shaders,
 * missing frames); those become warnings and the layer is skipped or falls back.
 */
export class WebGLCompositor implements Compositor {
  readonly canvas: OffscreenCanvas | HTMLCanvasElement;
  width: number; height: number;
  /** @internal */ gl!: WebGL2RenderingContext;
  /** @internal */ quad!: Quad;
  /** @internal */ shaders!: ShaderCache;
  /** @internal */ binder!: UniformBinder;
  /** @internal */ textures!: TexturePool;
  /** @internal */ targets!: TargetPool;
  /** @internal */ drawCache!: DrawCache<DrawEntry>;
  /** @internal */ canvases = new CanvasPool();
  /** @internal */ readonly opts: RenderCompositorOptions;
  /** @internal */ registries: Registries;
  /** @internal */ frames: FrameProvider;
  /** @internal */ assets: AssetResolver;
  /** @internal */ fonts: FontLoader;
  /** @internal per-render state */ graph: RenderGraph = { t: 0, width: 1, height: 1, layers: [] };
  /** @internal */ frameMap = new Map<RenderLayer, FrameSource | null>();
  /** @internal */ matteMap = new Map<RenderLayer, MatteSource | null>();
  /** @internal */ stats: RenderStats = { gpuSubmitMs: 0, totalMs: 0, layers: 0, passes: 0, uploads: 0, drawCacheHits: 0, drawCacheMisses: 0 };
  /** Warnings produced by the last render. */
  warnings: string[] = [];
  /** True while the WebGL context is lost (renders are skipped until it is restored). */
  contextLost = false;

  private bg: [number, number, number, number];
  private top: Accum | null = null;
  private slots = new Map<string, Slot>();
  private slotUse = new Map<string, number>();
  private renderNo = 0;
  private seenWarnings = new Set<string>();
  private queue: Promise<void> = Promise.resolve();
  private disposed = false;
  private ownsCanvas: boolean;
  private unwatch: () => void;
  private uniformTex = new WeakMap<object, WebGLTexture>();
  private scratch: Ctx2D | null = null;
  private progPlace!: Program; private progCopy!: Program; private progBlend!: Program;

  constructor(opts: RenderCompositorOptions) {
    this.opts = opts;
    this.width = Math.max(1, Math.round(opts.width));
    this.height = Math.max(1, Math.round(opts.height));
    this.ownsCanvas = !opts.canvas;
    this.canvas = opts.canvas ?? makeCanvas(this.width, this.height);
    if (this.canvas.width !== this.width) this.canvas.width = this.width;
    if (this.canvas.height !== this.height) this.canvas.height = this.height;
    this.registries = opts.registries; this.frames = opts.frames; this.assets = opts.assets; this.fonts = opts.fonts;
    this.bg = parseBackground(opts.background);
    this.unwatch = watchContextLoss(this.canvas as AnyCanvas, () => this.onLost(), () => this.onRestored());
    this.initGL();
  }

  // ------------------------------------------------------------------------------------------
  // Lifecycle
  // ------------------------------------------------------------------------------------------

  private initGL() {
    const gl = this.gl ?? createGL(this.canvas as AnyCanvas, { preserveDrawingBuffer: this.opts.preserveDrawingBuffer });
    this.gl = gl;
    this.quad = new Quad(gl);
    this.shaders = new ShaderCache(gl);
    this.textures = new TexturePool(gl);
    this.targets = new TargetPool(gl, this.textures);
    this.binder = new UniformBinder(gl, (v) => this.resolveUniformTexture(v));
    this.drawCache = new DrawCache<DrawEntry>(this.opts.drawCacheBytes ?? 64 * 1024 * 1024, (d) => { if (d.tex) this.textures.release(d.tex); });
    this.uniformTex = new WeakMap();
    this.progPlace = this.shaders.get(PLACE_VS, PLACE_FS);
    this.progCopy = this.shaders.get(FULLSCREEN_VS, COPY_FS);
    this.progBlend = this.shaders.get(FULLSCREEN_VS, BLEND_FS);
    for (const p of [this.progPlace, this.progCopy, this.progBlend]) if (!p.program && !gl.isContextLost()) throw new Error('Studio47 compositor shader failed: ' + p.error);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    this.top = null;
  }
  private onLost() {
    this.contextLost = true;
    this.slots.clear(); this.slotUse.clear(); this.top = null;
    this.drawCache?.clear(true); this.targets?.clear(true); this.textures?.clear(true); this.shaders?.reset(false); this.binder?.resetDummies(true);
    try { this.opts.onContextChange?.('lost'); } catch { /* ignore */ }
  }
  private onRestored() {
    this.contextLost = false;
    this.initGL();
    try { this.opts.onContextChange?.('restored'); } catch { /* ignore */ }
  }

  resize(width: number, height: number): void {
    width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
    if (width === this.width && height === this.height) return;
    this.width = width; this.height = height;
    this.canvas.width = width; this.canvas.height = height;
    if (this.top) { this.targets.release(this.top.cur); this.top = null; }
    this.drawCache.clear();
    this.targets.trim(width, height);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unwatch();
    if (!this.gl.isContextLost()) {
      for (const s of this.slots.values()) this.gl.deleteTexture(s.tex);
      this.drawCache.clear(); this.targets.clear(); this.textures.clear(); this.shaders.reset(true); this.binder.resetDummies(false); this.quad.dispose();
      // Free the GL context right away when we created the canvas (browsers cap live contexts at ~16).
      if (this.ownsCanvas) this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    this.slots.clear();
    this.canvases.clear();
  }

  // ------------------------------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------------------------------

  /** Render a graph and present it to the canvas. Calls are serialised in order. */
  render(graph: RenderGraph): Promise<void> {
    const run = this.queue.then(() => this.renderNow(graph));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async renderNow(graph: RenderGraph): Promise<void> {
    if (this.disposed) return;
    const t0 = now();
    this.warnings = [];
    this.stats = { gpuSubmitMs: 0, totalMs: 0, layers: 0, passes: 0, uploads: 0, drawCacheHits: 0, drawCacheMisses: 0 };
    const h0 = this.drawCache.hits, m0 = this.drawCache.misses;
    await this.prepare(graph);
    if (this.disposed) return;
    if (this.contextLost || this.gl.isContextLost()) { this.warn('WebGL context lost: frame skipped'); return; }
    const t1 = now();
    this.graph = graph;
    this.renderNo++;
    const gl = this.gl;
    // With a preserved drawing buffer the frame is composited straight into the canvas (no
    // accumulator texture, no present pass); otherwise into a texture that is then presented, so
    // readPixels() keeps working after the browser swaps the canvas.
    const direct = this.opts.preserveDrawingBuffer !== false;
    if (!this.top || !!this.top.cur.screen !== direct || this.top.cur.w !== this.width || this.top.cur.h !== this.height) {
      if (this.top) this.targets.release(this.top.cur);
      this.top = { cur: direct ? screenTarget(this.width, this.height) : this.targets.acquire(this.width, this.height) };
    }
    const acc = this.top;
    bindTarget(gl, acc.cur);
    gl.disable(gl.SCISSOR_TEST);
    const [r, g, b, a] = this.bg;
    gl.clearColor(r * a, g * a, b * a, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 0);
    this.renderStack(graph.layers, acc);
    if (!acc.cur.screen) this.present(acc.cur);
    else gl.flush();
    this.gcSlots();
    this.frameMap.clear(); this.matteMap.clear();
    this.stats.drawCacheHits = this.drawCache.hits - h0; this.stats.drawCacheMisses = this.drawCache.misses - m0;
    this.stats.gpuSubmitMs = now() - t1; this.stats.totalMs = now() - t0;
  }

  /** Fetch frames, mattes and fonts for every layer (including transition sub-stacks) in parallel. */
  private async prepare(graph: RenderGraph): Promise<void> {
    const mode = this.opts.mode ?? 'preview';
    const jobs: Promise<unknown>[] = [];
    const fontJobs = new Map<string, Promise<void>>();
    const walk = (layers: RenderLayer[]) => {
      for (const L of layers) {
        if (L.kind === 'media') {
          if (!(L.opacity > 0)) continue;
          jobs.push((async () => {
            let f: FrameSource | null = null;
            try { f = await this.frames.getFrame(L.assetId, L.srcTime, mode); }
            catch (e) { this.warn(`frame error for asset ${L.assetId}: ${errMsg(e)}`); }
            if (!f) {
              const img = this.assets.image(L.assetId);
              if (img) f = img as FrameSource;
            }
            if (!f) this.warn(`no frame for asset ${L.assetId} at ${L.srcTime.toFixed(3)}s`);
            this.frameMap.set(L, f);
            if (L.matte && (L.matte === 'person' || L.matte === 'invert-person')) {
              if (!this.opts.matte) { this.warn(`matte '${L.matte}' requested but no MatteProvider is set`); this.matteMap.set(L, null); return; }
              try { this.matteMap.set(L, (await this.opts.matte.getMatte(L.assetId, L.srcTime, mode, f)) ?? null); }
              catch (e) { this.warn(`matte error for asset ${L.assetId}: ${errMsg(e)}`); this.matteMap.set(L, null); }
              if (!this.matteMap.get(L)) this.warn(`no matte for asset ${L.assetId} at ${L.srcTime.toFixed(3)}s`);
            }
          })());
        } else if (L.kind === 'draw') {
          for (const fam of drawLayerFonts(this, L)) {
            if (fontJobs.has(fam) || this.fonts.isLoaded(fam)) continue;
            fontJobs.set(fam, Promise.resolve(this.fonts.ensure(fam)).catch((e) => this.warn(`font '${fam}' failed: ${errMsg(e)}`)));
          }
        } else if (L.kind === 'transition') { walk(L.from); walk(L.to); }
      }
    };
    walk(graph.layers);
    await Promise.all([...jobs, ...fontJobs.values()]);
  }

  /** @internal Render a list of layers onto an accumulator. */
  renderStack(layers: RenderLayer[], acc: Accum) {
    for (const L of layers) {
      this.stats.layers++;
      try {
        switch (L.kind) {
          case 'media': renderMediaLayer(this, L, acc); break;
          case 'draw': renderDrawLayer(this, L, acc); break;
          case 'transition': renderTransitionLayer(this, L, acc); break;
          case 'adjustment': renderAdjustmentLayer(this, L, acc); break;
        }
      } catch (e) {
        this.warn(`${L.kind} layer failed: ${errMsg(e)}`);
        this.gl.disable(this.gl.BLEND); this.gl.disable(this.gl.SCISSOR_TEST);
      }
    }
  }

  // ------------------------------------------------------------------------------------------
  // Pass helpers (internal API used by the layer renderers)
  // ------------------------------------------------------------------------------------------

  /** @internal Record a warning (deduplicated for onWarning). */
  warn(msg: string) {
    this.warnings.push(msg);
    if (!this.seenWarnings.has(msg)) {
      this.seenWarnings.add(msg);
      if (this.seenWarnings.size > 500) this.seenWarnings.clear();
      try { this.opts.onWarning?.(msg); } catch { /* ignore */ }
    }
  }

  /** @internal Render scale (render px per project px), per axis. */
  get scaleX() { return this.width / Math.max(1, this.graph.width); }
  get scaleY() { return this.height / Math.max(1, this.graph.height); }
  get fps() { return this.opts.fps ?? 30; }

  /** @internal New sub-stack accumulator cleared to transparent. */
  newAccum(): Accum {
    const acc = { cur: this.targets.acquire(this.width, this.height) };
    this.clearTarget(acc.cur);
    return acc;
  }
  releaseAccum(acc: Accum) { this.targets.release(acc.cur); }
  /** @internal Acquire a frame-sized target, cleared to transparent (only inside `box` when given). */
  acquireClear(box: Box | null = null): RenderTarget { const rt = this.targets.acquire(this.width, this.height); this.clearTarget(rt, box); return rt; }
  clearTarget(rt: RenderTarget, box: Box | null = null) {
    const gl = this.gl;
    bindTarget(gl, rt);
    setScissor(gl, box, rt.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
  }
  /** @internal Texture holding the current content of `rt` (blits the canvas when rt is the screen). Release with releaseReadable. */
  readable(rt: RenderTarget, box: Box | null = null): RenderTarget {
    if (!rt.screen) return rt;
    const copy = this.targets.acquire(this.width, this.height);
    blit(this.gl, rt, copy, box);
    this.stats.passes++;
    return copy;
  }
  releaseReadable(rt: RenderTarget, orig: RenderTarget) { if (rt !== orig) this.targets.release(rt); }

  /** @internal Upload a source into a per-clip texture slot (re-used across frames). */
  uploadToSlot(key: string, src: FrameSource | CanvasImageSource, mips: boolean): { tex: WebGLTexture; w: number; h: number } {
    let n = this.slotUse.get(key) ?? 0;
    this.slotUse.set(key, n + 1);
    const k = n ? `${key}#${n}` : key;
    let s = this.slots.get(k);
    if (s && s.src === src && s.mips === mips && isImmutableSource(src)) { s.used = this.renderNo; return s; }
    if (!s) { s = { tex: this.textures.create(0, 0, false), w: 0, h: 0, src: null, used: 0, mips: false }; this.slots.set(k, s); }
    const sz = uploadSource(this.gl, s.tex, src as FrameSource, s.w ? s : undefined, mips);
    this.stats.uploads++;
    s.w = sz.w; s.h = sz.h; s.src = src; s.used = this.renderNo; s.mips = mips;
    return s;
  }
  private gcSlots() {
    this.slotUse.clear();
    for (const [k, s] of this.slots) {
      if (this.renderNo - s.used > 2) { this.gl.deleteTexture(s.tex); this.textures.liveCount--; this.slots.delete(k); }
    }
  }

  /** @internal Draw a placeable into the currently bound target. uMode: 0 premul, 1 straight, 2 matte. */
  place(p: Placeable, mode: 0 | 1 | 2, opacity: number) {
    const gl = this.gl, prog = this.progPlace;
    gl.useProgram(prog.program);
    this.binder.begin();
    const b = this.binder;
    b.set(prog, 'uSrc', { texture: p.tex });
    b.set(prog, 'uMVP', p.geom.mvp);
    b.set(prog, 'uExpand', p.geom.expand);
    b.set(prog, 'uCrop', [p.crop.x, p.crop.y, p.crop.w, p.crop.h]);
    b.set(prog, 'uSrcTexel', [1 / Math.max(1, p.srcW), 1 / Math.max(1, p.srcH)]);
    b.set(prog, 'uOpacity', opacity);
    b.set(prog, 'uMode', mode);
    b.set(prog, 'uNearest', isPixelExact(p.geom, p.srcW * p.crop.w, p.srcH * p.crop.h) ? 1 : 0);
    this.quad.draw();
    this.stats.passes++;
  }

  /** @internal Place directly onto the accumulator using fixed-function blending (normal/add/screen). */
  placeBlended(p: Placeable, acc: Accum, blend: BlendMode, opacity: number) {
    const gl = this.gl;
    bindTarget(gl, acc.cur);
    this.fixedBlend(blend);
    this.place(p, 0, opacity);
    gl.disable(gl.BLEND);
  }
  /** Enable GL blending reproducing `blend` for PREMULTIPLIED sources (normal / add / screen). */
  private fixedBlend(blend: BlendMode) {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    if (blend === 'add') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);
    else if (blend === 'screen') gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** @internal Copy/convert `src` into `dst` (no blending unless `blendOver`). */
  copy(src: WebGLTexture, dst: RenderTarget | null, conv: 0 | 1 | 2, blendOver = false, tint = 1) {
    const gl = this.gl;
    bindTarget(gl, dst, this.width, this.height);
    if (blendOver) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    this.drawCopy(src, conv, tint);
    if (blendOver) gl.disable(gl.BLEND);
  }
  /** Full-screen copy pass into the bound target with the current blend/scissor state. */
  private drawCopy(src: WebGLTexture, conv: 0 | 1 | 2, tint: number) {
    const gl = this.gl, prog = this.progCopy;
    gl.useProgram(prog.program);
    this.binder.begin();
    this.binder.set(prog, 'uTex', { texture: src });
    this.binder.set(prog, 'uConv', conv);
    this.binder.set(prog, 'uTint', [tint, tint, tint, tint]);
    this.quad.draw();
    this.stats.passes++;
  }

  /**
   * @internal Composite a STRAIGHT-alpha layer target onto the accumulator, only inside `box`.
   * normal/add/screen without a matte use GL blending (one pass); multiply/overlay and matted
   * layers snapshot the destination box (blit) and run the shader blender into the accumulator.
   */
  blendLayer(acc: Accum, layer: RenderTarget, blend: BlendMode, opacity: number, matte: RenderTarget | null, matteMode: 0 | 1 | 2, box: Box | null = null) {
    const gl = this.gl;
    if (!matte && FAST_BLENDS.has(blend)) {
      bindTarget(gl, acc.cur);
      setScissor(gl, box, acc.cur.h);
      this.fixedBlend(blend);
      this.drawCopy(layer.tex, 2, opacity);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      return;
    }
    const snap = this.targets.acquire(this.width, this.height);
    blit(gl, acc.cur, snap, box);
    bindTarget(gl, acc.cur);
    setScissor(gl, box, acc.cur.h);
    const prog = this.progBlend;
    gl.useProgram(prog.program);
    const b = this.binder;
    b.begin();
    b.set(prog, 'uDst', { texture: snap.tex });
    b.set(prog, 'uLayer', { texture: layer.tex });
    b.set(prog, 'uMatte', { texture: (matte ?? layer).tex });
    b.set(prog, 'uMatteMode', matte ? matteMode : 0);
    b.set(prog, 'uBlend', BLEND_INDEX[blend]);
    b.set(prog, 'uOpacity', opacity);
    this.quad.draw();
    this.stats.passes += 2;
    gl.disable(gl.SCISSOR_TEST);
    this.targets.release(snap);
  }

  /** @internal Run effect passes on a STRAIGHT-alpha target. Takes ownership of `input`; returns the output (caller releases it). */
  runEffects(input: RenderTarget, effects: ResolvedEffect[], info: EffectInfo): RenderTarget {
    let cur = input;
    for (const fx of effects) {
      let plugin;
      try { plugin = this.registries.effects.get(fx.effectId); }
      catch { this.warn(`effect not registered: ${fx.effectId}`); continue; }
      const params = withSchemaDefaults(plugin.schema, fx.params);
      const effectIn = cur;
      for (let i = 0; i < plugin.passes.length; i++) {
        const pass = plugin.passes[i];
        const prog = this.shaders.get(FULLSCREEN_VS, pluginFragment(pass.shader, 'effect'));
        if (!prog.program) { this.warn(`effect ${fx.effectId} pass ${i} shader error: ${prog.error}`); continue; }
        let uniforms: Record<string, unknown> = {};
        try { uniforms = pass.uniforms(params, info.drawCtx()) ?? {}; }
        catch (e) { this.warn(`effect ${fx.effectId} uniforms() failed: ${errMsg(e)}`); continue; }
        const out = this.targets.acquire(this.width, this.height);
        const gl = this.gl;
        bindTarget(gl, out);
        setScissor(gl, info.box ?? null, out.h);
        gl.useProgram(prog.program);
        const b = this.binder;
        b.begin();
        b.set(prog, 'uTex', { texture: cur.tex });
        b.set(prog, 'uOriginal', { texture: effectIn.tex });
        b.set(prog, 'uMatte', { texture: (info.matte ?? cur).tex });
        b.set(prog, 'uHasMatte', info.matte ? 1 : 0);
        const face = this.opts.faceBox?.(this.graph.t);
        b.set(prog, 'uFace', face ? [face.x, face.y, face.w, face.h] : [0, 0, 0, 0]);
        b.set(prog, 'uHasFace', face ? 1 : 0);
        b.set(prog, 'uRes', [this.width, this.height]);
        b.set(prog, 'uTexel', [1 / this.width, 1 / this.height]);
        b.set(prog, 'uTime', this.graph.t);
        b.set(prog, 'uLocalTime', info.localT);
        b.set(prog, 'uRenderScale', this.scaleX);
        b.set(prog, 'uSeed', (info.seed % 100000) / 100000);
        b.set(prog, 'uPass', i);
        b.setAll(prog, uniforms, plugin.schema);
        b.finish(prog);
        this.quad.draw();
        gl.disable(gl.SCISSOR_TEST);
        this.stats.passes++;
        const prev = cur;
        cur = out;
        if (prev !== effectIn) this.targets.release(prev);
      }
      if (effectIn !== cur) this.targets.release(effectIn);
    }
    return cur;
  }

  /** @internal Build a DrawCtx for plugins (effects' uniforms(), draw plugins). */
  drawCtx(ctx2d: Ctx2D | null, seed: number): DrawCtx {
    if (!ctx2d) {
      if (!this.scratch) this.scratch = makeCanvas(4, 4).getContext('2d') as Ctx2D;
      ctx2d = this.scratch;
    }
    const g = this.graph;
    return {
      gl: this.gl, ctx2d, width: g.width, height: g.height, t: g.t, fps: this.fps, seed,
      assets: this.assets, fonts: this.fonts, textures: this.textures, analysis: this.opts.analysis,
      faceBox: this.opts.faceBox?.(g.t),
    };
  }
  /** @internal Per-clip deterministic seed. */
  seedFor(clipId: string) { return hashString(clipId); }

  /** Upload (and cache by identity) image-like uniform values; pass WebGLTexture through. */
  private resolveUniformTexture(v: unknown): WebGLTexture | null {
    if (typeof WebGLTexture !== 'undefined' && v instanceof WebGLTexture) return v;
    if (!v || typeof v !== 'object') return null;
    const isImg = (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap) || (typeof ImageData !== 'undefined' && v instanceof ImageData)
      || (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) || (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement)
      || (typeof HTMLImageElement !== 'undefined' && v instanceof HTMLImageElement) || (typeof VideoFrame !== 'undefined' && v instanceof VideoFrame);
    if (!isImg) return null;
    let tex = this.uniformTex.get(v);
    const mutable = !isImmutableSource(v) && !(typeof ImageData !== 'undefined' && v instanceof ImageData);
    if (tex && !mutable) return tex;
    if (!tex) { tex = this.textures.create(0, 0, false); this.uniformTex.set(v, tex); }
    uploadSource(this.gl, tex, v as FrameSource, undefined, false);
    this.stats.uploads++;
    return tex;
  }

  /** Draw the accumulator to the canvas. */
  private present(src: RenderTarget) {
    this.copy(src.tex, null, 0);
    this.gl.flush();
  }

  // ------------------------------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------------------------------

  /**
   * Read the last rendered frame as RGBA bytes, rows top-to-bottom (render resolution). Reads the
   * canvas (preserved drawing buffer) or the internal accumulator, so it also works in workers.
   */
  readPixels(): Uint8Array {
    const gl = this.gl, w = this.width, h = this.height;
    const out = new Uint8Array(w * h * 4);
    if (!this.top || gl.isContextLost()) return out;
    bindTarget(gl, this.top.cur, w, h);
    const raw = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const row = w * 4;
    for (let y = 0; y < h; y++) out.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    return out;
  }

  /**
   * Compile every registered effect pass and transition shader now (avoids first-use hitches).
   * Returns one entry per shader with its error, if any.
   */
  precompile(): { kind: 'effect' | 'transition'; id: string; pass?: number; ok: boolean; error?: string }[] {
    const out: { kind: 'effect' | 'transition'; id: string; pass?: number; ok: boolean; error?: string }[] = [];
    for (const e of this.registries.effects.list()) e.passes.forEach((p, i) => {
      const prog = this.shaders.get(FULLSCREEN_VS, pluginFragment(p.shader, 'effect'));
      out.push({ kind: 'effect', id: e.id, pass: i, ok: !!prog.program, error: prog.error });
    });
    for (const t of this.registries.transitions.list()) {
      const prog = this.shaders.get(FULLSCREEN_VS, pluginFragment(t.shader, 'transition'));
      out.push({ kind: 'transition', id: t.id, ok: !!prog.program, error: prog.error });
    }
    return out;
  }

  /** Resource counters (for tests and the debug HUD). */
  debugInfo() {
    return { programs: this.shaders.size, textures: this.textures.liveCount, targets: this.targets.count, slots: this.slots.size, drawCache: this.drawCache.size };
  }
}

function now(): number { return typeof performance !== 'undefined' ? performance.now() : 0; }
export function errMsg(e: unknown): string { return e instanceof Error ? e.message : String(e); }

/** CompositorFactory for @s47/media's export pipeline and the app. */
export const createCompositor: CompositorFactory = (opts) => new WebGLCompositor(opts as RenderCompositorOptions);

/**
 * Compile-check a plugin shader (effect pass or transition) on a WebGL2 context, exactly as the
 * compositor wraps it. Handy for @s47/effects and @s47/transitions tests.
 */
export function checkShader(gl: WebGL2RenderingContext, source: string, kind: 'effect' | 'transition'): { ok: boolean; error?: string; fragment: string } {
  const fragment = pluginFragment(source, kind);
  const cache = new ShaderCache(gl);
  const p = cache.get(FULLSCREEN_VS, fragment);
  cache.reset(true);
  return { ok: !!p.program, error: p.error, fragment };
}
