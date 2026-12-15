// Studio47 runtime interfaces shared between packages (render, media, audio, web).
// FROZEN CONTRACT (added by lead before Round 2). Add optional members only.
import type { Id, Sec, AssetAnalysis, Project, RenderGraph } from './model.ts';
import type { Registries, AssetResolver, FontLoader, SfxCue } from './registry.ts';

export type FrameSource = VideoFrame | ImageBitmap | HTMLCanvasElement | OffscreenCanvas | HTMLImageElement | HTMLVideoElement;

/** Supplies decoded frames for `media` layers. Implemented by @s47/media. */
export interface FrameProvider {
  /** Frame of asset at source time. 'preview' may return nearest cached frame; 'export' must be exact. Caller must NOT close the returned frame; the provider owns it until the next call or release(). */
  getFrame(assetId: Id, srcTime: Sec, mode: 'preview' | 'export'): Promise<FrameSource | null>;
  /** Hint upcoming playback range for look-ahead decoding. */
  prefetch?(assetId: Id, from: Sec, to: Sec): void;
  /** Release decoder resources for an asset (or all). */
  release?(assetId?: Id): void;
}

/** Renders RenderGraphs to a canvas with WebGL2. Implemented by @s47/render. */
export interface Compositor {
  readonly canvas: OffscreenCanvas | HTMLCanvasElement;
  readonly width: number; readonly height: number;
  resize(width: number, height: number): void;
  render(graph: RenderGraph): Promise<void>;
  dispose(): void;
}
export interface CompositorOptions {
  width: number; height: number;
  canvas?: OffscreenCanvas | HTMLCanvasElement;
  registries: Registries;
  frames: FrameProvider;
  assets: AssetResolver;
  fonts: FontLoader;
  analysis: (assetId: Id) => AssetAnalysis | undefined;
  /** Optional per-frame face box lookup for face-aware effects/captions. */
  faceBox?: (t: Sec) => { x: number; y: number; w: number; h: number } | undefined;
}
export type CompositorFactory = (opts: CompositorOptions) => Compositor;

/** Resolves SFX ids and audio assets to decodable URLs/Blobs. Implemented by the app (via @s47/assets + platform). */
export interface AudioSourceResolver {
  sfxUrl(sfxId: string): string | undefined;
  assetBlob(assetId: Id): Promise<Blob | ArrayBuffer>;
}
/** Audio mixing API implemented by @s47/audio, consumed by @s47/media export and the web player. */
export interface AudioMixer {
  buildOfflineMix(project: Project, opts: { sources: AudioSourceResolver; cues?: SfxCue[]; sampleRate?: number; range?: [Sec, Sec] }): Promise<AudioBuffer>;
}
/** Collects SFX cues contributed by transitions/captions/elements for a project (implemented in web boot from registries). */
export type CueCollector = (project: Project) => SfxCue[];
