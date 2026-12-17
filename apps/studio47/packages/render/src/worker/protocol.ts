// Tiny typed message protocol between the main thread (RenderWorkerClient) and the render worker
// (serveRenderWorker). Comlink-free: every message is a plain object with a `type`, requests carry
// an `id` that the reply echoes. Frames and mattes travel as transferables.
import type { Asset, AssetAnalysis, Hex, Id, RenderGraph, Sec } from '@s47/core';
import type { RenderStats } from '../compositor.ts';

/** Options for the worker compositor that can cross a thread boundary (no functions). */
export interface WorkerCompositorInit {
  width: number; height: number;
  /** Canvas from `canvas.transferControlToOffscreen()`. Omit to render off-screen and get ImageBitmaps back. */
  canvas?: OffscreenCanvas;
  mode?: 'preview' | 'export';
  fps?: number;
  background?: Hex | [number, number, number, number];
  preserveDrawingBuffer?: boolean;
  drawCacheBytes?: number;
  /** Asset records (for AssetResolver.get in the worker). */
  assets?: Record<Id, Asset>;
  /** Per-asset analysis (words, beats, faceTrack...) for DrawCtx.analysis. `peaks` is dropped. */
  analysis?: Record<Id, AssetAnalysis>;
  /** Whether the main thread can answer matte requests. */
  hasMatte?: boolean;
  /** Free-form data handed to the worker's setup hook (e.g. plugin options). */
  extra?: unknown;
}

// ---------------------------------------------------------------- main → worker
export type ToWorker =
  | { type: 'init'; id: number; init: WorkerCompositorInit }
  | { type: 'render'; id: number; graph: RenderGraph; /** return the frame as an ImageBitmap */ bitmap?: boolean }
  | { type: 'resize'; id: number; width: number; height: number }
  | { type: 'meta'; id: number; assets?: Record<Id, Asset>; analysis?: Record<Id, AssetAnalysis> }
  | { type: 'image'; id: number; assetId: Id; image: ImageBitmap | null }
  | { type: 'readPixels'; id: number }
  | { type: 'precompile'; id: number }
  | { type: 'dispose'; id: number }
  /** Answer to a worker → main `need` request. */
  | { type: 'supply'; reqId: number; source: ImageBitmap | VideoFrame | MatteBytes | null; error?: string };

/** Raw matte bytes (transferable buffer). */
export interface MatteBytes { width: number; height: number; data: Uint8Array | Float32Array }

// ---------------------------------------------------------------- worker → main
export type FromWorker =
  | { type: 'ready'; id: number; ok: true; info: { renderer: string; maxTextureSize: number } }
  | { type: 'done'; id: number; ok: true; stats?: RenderStats; warnings?: string[]; bitmap?: ImageBitmap; pixels?: Uint8Array; width?: number; height?: number; result?: unknown }
  | { type: 'error'; id: number; ok: false; error: string }
  /** The worker needs a frame / matte from the main thread (answered with `supply`). */
  | { type: 'need'; reqId: number; kind: 'frame' | 'matte'; assetId: Id; srcTime: Sec; mode: 'preview' | 'export' }
  | { type: 'warning'; message: string }
  | { type: 'contextlost' } | { type: 'contextrestored' };

/** Strip non-cloneable / heavy fields from analysis before posting. */
export function cloneableAnalysis(a: Record<Id, AssetAnalysis> | undefined): Record<Id, AssetAnalysis> | undefined {
  if (!a) return undefined;
  const out: Record<Id, AssetAnalysis> = {};
  for (const [k, v] of Object.entries(a)) { const { peaks: _p, ...rest } = v; out[k] = rest; }
  return out;
}
