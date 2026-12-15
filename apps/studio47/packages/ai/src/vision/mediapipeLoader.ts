// MediaPipe tasks-vision 1.4.0 loader. Everything is local: the WASM folder comes from an option or
// `AiCtx.modelUrl(MEDIAPIPE_WASM_REF)`, models from `AiCtx.modelUrl(ModelRef)` (catalog ids from
// @s47/assets). CDN URLs are refused, so the app keeps working offline.
// The MediaPipe bundle is imported lazily, so importing @s47/ai costs nothing until vision runs.
import type { AiCtx, ModelRef } from '@s47/core';
import type { FaceDetector, ImageSegmenter, PoseLandmarker, WasmFileset } from '@mediapipe/tasks-vision';
import { DEFAULT_WASM_BASE, MEDIAPIPE_WASM_REF } from '../models.ts';

export type Delegate = 'GPU' | 'CPU';
type Vision = typeof import('@mediapipe/tasks-vision');

const BLOCKED_HOSTS = /(^|\.)(cdn\.jsdelivr\.net|unpkg\.com|huggingface\.co|storage\.googleapis\.com|cdnjs\.cloudflare\.com)$/i;

/** Throw for URLs pointing at a CDN/remote model host: Studio47 never loads vision files from the network. */
export function assertLocalUrl(url: string, what = 'MediaPipe file'): string {
  let host = '';
  try { host = new URL(url, 'http://local.invalid/').hostname; } catch { /* relative or exotic scheme */ }
  if (host && BLOCKED_HOSTS.test(host)) throw new Error(`${what} must be local, not ${host} (offline-first): ${url}`);
  return url;
}

let visionMod: Promise<Vision> | null = null;
/** Lazy import of @mediapipe/tasks-vision. */
export function loadVisionModule(): Promise<Vision> {
  blockMediapipeTelemetry();
  return (visionMod ??= import('@mediapipe/tasks-vision'));
}

const TELEMETRY_HOSTS = /(^|\.)(odml\.pa\.googleapis\.com|play\.googleapis\.com|firebaselogging-pa\.googleapis\.com)$/i;
let telemetryBlocked = false;
/**
 * MediaPipe tasks-vision 1.4.0 batches usage telemetry and POSTs it to odml.pa.googleapis.com
 * (every 60 s and on close). Studio47 is offline-first and private, so the first time vision loads
 * we wrap `fetch` (and `navigator.sendBeacon`) in this realm to answer those hosts locally with
 * 204 No Content. Every other request is passed through untouched. Idempotent.
 */
export function blockMediapipeTelemetry(): void {
  if (telemetryBlocked) return;
  telemetryBlocked = true;
  const g = globalThis as { fetch?: typeof fetch; navigator?: Navigator };
  const isTelemetry = (input: unknown) => {
    try {
      const u = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request)?.url;
      return !!u && TELEMETRY_HOSTS.test(new URL(u, 'http://local.invalid/').hostname);
    } catch { return false; }
  };
  const orig = g.fetch;
  if (typeof orig === 'function') {
    g.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      isTelemetry(input) ? Promise.resolve(new Response(null, { status: 204 })) : orig.call(globalThis, input, init)) as typeof fetch;
  }
  const nav = g.navigator as (Navigator & { sendBeacon?: (u: string | URL, d?: BodyInit | null) => boolean }) | undefined;
  if (nav && typeof nav.sendBeacon === 'function') {
    const beacon = nav.sendBeacon.bind(nav);
    try { nav.sendBeacon = (u, d) => (isTelemetry(u) ? true : beacon(u, d)); } catch { /* read-only navigator */ }
  }
}

/** True inside a (module) worker, where classic importScripts loading is unavailable. */
export function inWorker(): boolean {
  return typeof document === 'undefined' && typeof (globalThis as { WorkerGlobalScope?: unknown }).WorkerGlobalScope !== 'undefined';
}

const filesets = new Map<string, Promise<WasmFileset>>();
/**
 * WasmFileset for a local wasm folder (cached per base). `useModule` defaults to true in workers
 * (loads vision_wasm_module_internal.js as an ES module) and false on the main thread.
 */
export function loadFileset(wasmBase: string, useModule = inWorker()): Promise<WasmFileset> {
  const base = assertLocalUrl(wasmBase.replace(/\/+$/, ''), 'MediaPipe wasm folder');
  const key = `${base}|${useModule}`;
  let p = filesets.get(key);
  if (!p) {
    p = loadVisionModule().then((v) => v.FilesetResolver.forVisionTasks(base, useModule));
    p.catch(() => filesets.delete(key));
    filesets.set(key, p);
  }
  return p;
}

/** Resolve the wasm base: `options.wasmBase` → ctx.modelUrl(MEDIAPIPE_WASM_REF) → './assets/mediapipe/wasm'. */
export async function resolveWasmBase(ctx: Pick<AiCtx, 'modelUrl'> | undefined, options?: Record<string, unknown>): Promise<string> {
  if (typeof options?.wasmBase === 'string' && options.wasmBase) return options.wasmBase;
  if (ctx) {
    try { const u = await ctx.modelUrl(MEDIAPIPE_WASM_REF); if (u) return u; } catch { /* fall through */ }
  }
  return DEFAULT_WASM_BASE;
}

/** Resolve a model URL through the context (or an explicit `options.modelUrls[id]`). */
export async function resolveModelUrl(ctx: Pick<AiCtx, 'modelUrl'> | undefined, ref: ModelRef, options?: Record<string, unknown>): Promise<string> {
  const explicit = (options?.modelUrls as Record<string, string> | undefined)?.[ref.id];
  if (explicit) return assertLocalUrl(explicit, `model ${ref.id}`);
  if (!ctx) throw new Error(`no AiCtx to resolve model ${ref.id}`);
  return assertLocalUrl(await ctx.modelUrl(ref), `model ${ref.id}`);
}

/**
 * In a module worker MediaPipe loads `vision_wasm_module_internal.js` with `import()`, which runs the
 * module only once, while each task creation clears `self.ModuleFactory` afterwards. The second task
 * (e.g. pose after face) would fail with "ModuleFactory not set", so restore it from the cached module.
 */
async function ensureModuleFactory(fileset: WasmFileset): Promise<void> {
  const g = globalThis as { ModuleFactory?: unknown };
  if (g.ModuleFactory || !/module_internal\.js$/.test(String(fileset.wasmLoaderPath))) return;
  const m = (await import(/* @vite-ignore */ String(fileset.wasmLoaderPath))) as { default?: unknown };
  if (m.default && !g.ModuleFactory) g.ModuleFactory = m.default;
}

/** Try the GPU delegate first and fall back to CPU when WebGL is unavailable or the task fails to init. */
async function withDelegate<T>(pref: Delegate | 'auto' | undefined, make: (d: Delegate) => Promise<T>): Promise<{ task: T; delegate: Delegate }> {
  if (pref === 'CPU') return { task: await make('CPU'), delegate: 'CPU' };
  try { return { task: await make('GPU'), delegate: 'GPU' }; } catch (e) {
    if (pref === 'GPU') throw e;
    return { task: await make('CPU'), delegate: 'CPU' };
  }
}

export interface TaskOptions { delegate?: Delegate | 'auto'; canvas?: HTMLCanvasElement | OffscreenCanvas }

/** BlazeFace short-range detector in VIDEO mode. */
export async function createFaceDetector(fileset: WasmFileset, modelUrl: string, o: TaskOptions & { minDetectionConfidence?: number; minSuppressionThreshold?: number } = {}): Promise<{ task: FaceDetector; delegate: Delegate }> {
  const v = await loadVisionModule();
  return withDelegate(o.delegate, async (delegate) => { await ensureModuleFactory(fileset); return v.FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate }, runningMode: 'VIDEO',
    minDetectionConfidence: o.minDetectionConfidence ?? 0.5, minSuppressionThreshold: o.minSuppressionThreshold ?? 0.3,
    ...(o.canvas ? { canvas: o.canvas } : {}),
  }); });
}

/** Pose landmarker lite (fallback when no face is found: head box from the face landmarks 0–10). */
export async function createPoseLandmarker(fileset: WasmFileset, modelUrl: string, o: TaskOptions & { numPoses?: number } = {}): Promise<{ task: PoseLandmarker; delegate: Delegate }> {
  const v = await loadVisionModule();
  return withDelegate(o.delegate, async (delegate) => { await ensureModuleFactory(fileset); return v.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate }, runningMode: 'VIDEO', numPoses: o.numPoses ?? 2,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5, outputSegmentationMasks: false,
    ...(o.canvas ? { canvas: o.canvas } : {}),
  }); });
}

/** Selfie / landscape / multiclass segmenter in VIDEO mode with confidence masks. */
export async function createSegmenter(fileset: WasmFileset, modelUrl: string, o: TaskOptions = {}): Promise<{ task: ImageSegmenter; delegate: Delegate }> {
  const v = await loadVisionModule();
  return withDelegate(o.delegate, async (delegate) => { await ensureModuleFactory(fileset); return v.ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate }, runningMode: 'VIDEO',
    outputConfidenceMasks: true, outputCategoryMask: false,
    ...(o.canvas ? { canvas: o.canvas } : {}),
  }); });
}
