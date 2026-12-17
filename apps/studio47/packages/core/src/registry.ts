// Studio47 plugin registries. FROZEN CONTRACT (see BRIEF.md §2.3).
import type { Id, Sec, Hex, Rect, Word, Caption, AssetAnalysis, Project, Command, Asset, MediaRef, ProjectDefaults, Easing } from './model.ts';

/** Minimal JSON-schema subset used to auto-generate inspector forms and to validate assistant tool input. */
export interface JSONSchema {
  type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null' | string[];
  title?: string; description?: string; default?: unknown; enum?: unknown[];
  minimum?: number; maximum?: number; step?: number; format?: 'color' | 'font' | 'asset' | 'textarea' | string;
  properties?: Record<string, JSONSchema>; required?: string[]; items?: JSONSchema; additionalProperties?: boolean | JSONSchema;
  [k: string]: unknown;
}

export interface AssetResolver { get(assetId: Id): Asset | undefined; image(assetId: Id): CanvasImageSource | undefined }
export interface FontLoader { ensure(family: string, weight?: number | string): Promise<void>; isLoaded(family: string): boolean }
export interface TexturePool { acquire(w: number, h: number): WebGLTexture; release(t: WebGLTexture): void }

export interface Registry<T extends { id: string }> { register(p: T): void; get(id: string): T; list(): T[] }

export interface DrawCtx { gl: WebGL2RenderingContext; ctx2d: OffscreenCanvasRenderingContext2D; // scratch 2D canvas -> texture
  width: number; height: number; t: Sec; fps: number; seed: number;
  assets: AssetResolver; fonts: FontLoader; textures: TexturePool; analysis: (assetId: Id) => AssetAnalysis | undefined; faceBox?: Rect }

export interface CaptionStyle { id: string; name: string; tags: string[]; fonts: string[];
  defaults: Record<string, unknown>; schema: JSONSchema;                 // inspector UI is auto-generated
  paginate(words: Word[], opts: Record<string, unknown>): Caption[];      // grouping rules (words/page, cps)
  draw(c: DrawCtx, page: Caption, localT: Sec, props: Record<string, unknown>): void; // into ctx2d
  cues?(page: Caption): SfxCue[]; }                                       // pop SFX etc.

export interface Transition { id: string; name: string; defaultDuration: Sec; sfx: string[];
  schema: JSONSchema; shader: string /* GLSL ES 3.0 fragment, uniforms uFrom,uTo,uProgress,uRes + params */;
  progressEase?: Easing; }

export interface Effect { id: string; name: string; category: 'color'|'look'|'blur'|'stylize'|'distort'|'key'|'finish';
  schema: JSONSchema; passes: { shader: string; uniforms(params: Record<string, unknown>, c: DrawCtx): Record<string, unknown> }[];
  needs?: ('matte'|'face'|'lut3d')[]; }

export interface ElementPlugin { id: string; name: string; schema: JSONSchema; defaults: Record<string, unknown>;
  draw(c: DrawCtx, localT: Sec, props: Record<string, unknown>): void; cues?(props: Record<string, unknown>): SfxCue[] }

export interface Template { id: string; name: string; tags: string[]; aspect: Project['format']['aspect'][];
  inputs: JSONSchema;                                                     // form fields (lyrics, title, date ...)
  requires: ('words'|'beats'|'faces'|'matte'|'cuts')[];
  build(input: TemplateInput, api: TemplateApi): Command[]; }             // pure: returns commands, never mutates

export interface AiTool { id: string; name: string; offline: true; platforms: ('android'|'windows'|'web')[];
  models: ModelRef[];                                                     // resolved by platform ModelStore
  run(input: AiInput, ctx: AiCtx, signal: AbortSignal, onProgress: (p: number) => void): Promise<AiOutput>; }

export interface SfxCue { t: Sec; sfxId: string; gain: number }
export interface ModelRef { id: string; file: string; bytes: number; sha256: string; bundled: boolean; url?: string }

/** Back-compat alias used in the brief. */
export type Element = ElementPlugin;

// ---- Template API ----
export interface TemplateInput {
  /** Asset ids the user picked, in order (footage / images). */
  media: Id[];
  /** Main audio (song or VO) asset id. */
  audio?: Id;
  /** Free-form values from the template's `inputs` schema (lyrics, title, date, ...). */
  values: Record<string, unknown>;
}
export interface TemplateApi {
  project: Project;
  analysis(assetId: Id): AssetAnalysis | undefined;
  newId(): Id;
  defaults: ProjectDefaults;
  /** Plan transitions for cut times (implemented by @s47/transitions, injected at runtime). */
  planTransitions?(cuts: Sec[], beats: Sec[], opts?: { maxKinds?: number; cycle?: string[] }): import('./model').TransitionInstance[];
  /** Caption pagination via a caption style (implemented by @s47/text, injected). */
  paginate?(styleId: string, words: Word[]): Caption[];
}

// ---- AI tool API ----
export interface AiInput { assetId?: Id; ref?: MediaRef; range?: [Sec, Sec]; options?: Record<string, unknown> }
export interface AiCtx {
  platform: 'android' | 'windows' | 'web';
  project: Project;
  /** Resolve a model file to a URL/path usable on this platform. */
  modelUrl(ref: ModelRef): Promise<string>;
  /** Open media for reading (Blob or range-capable source). */
  openMedia(ref: MediaRef): Promise<Blob>;
  /** Native bridge (ASR etc.), typed loosely here; see @s47/platform. */
  bridge: unknown;
}
export interface AiOutput { analysis?: Partial<AssetAnalysis>; commands?: Command[]; data?: unknown; warnings?: string[] }

export interface Registries {
  captionStyles: Registry<CaptionStyle>;
  transitions: Registry<Transition>;
  effects: Registry<Effect>;
  elements: Registry<ElementPlugin>;
  templates: Registry<Template>;
  aiTools: Registry<AiTool>;
}

export function createRegistry<T extends { id: string }>(kind: string): Registry<T> {
  const m = new Map<string, T>();
  return {
    register(p) { m.set(p.id, p); },
    get(id) { const p = m.get(id); if (!p) throw new Error(`${kind} not registered: ${id}`); return p; },
    list() { return [...m.values()]; },
  };
}
export function createRegistries(): Registries {
  return {
    captionStyles: createRegistry('caption style'), transitions: createRegistry('transition'), effects: createRegistry('effect'),
    elements: createRegistry('element'), templates: createRegistry('template'), aiTools: createRegistry('ai tool'),
  };
}
// keep Hex/Rect imported for plugin authors
export type { Hex, Rect };
