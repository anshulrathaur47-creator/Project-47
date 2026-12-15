// Studio47 core data model. FROZEN CONTRACT (see BRIEF.md §2.2). Do not change field names; add optional fields only.
export type Id = string;                 // nanoid(8)
export type Sec = number;                // seconds, timeline time
export type Hex = `#${string}`;

export interface Project {
  schema: 1; id: Id; name: string; createdAt: number; updatedAt: number;
  format: { width: number; height: number; fps: number; aspect: '9:16'|'16:9'|'1:1'|'4:5' };
  defaults: ProjectDefaults;
  assets: Record<Id, Asset>;
  tracks: Track[];                        // index 0 = bottom
  markers: Marker[];
  analysis: Record<Id, AssetAnalysis>;    // keyed by asset id
  brand: BrandKit;
  version: number;                        // export counter for _vN
}
export interface ProjectDefaults {
  handle: string; captionStyle: string; transitionCycle: string[];
  safeZone: { top: number; bottom: number; right: number };  // px: 220, 420, 130
  loudnessLUFS: number; export: ExportSettings;
}
export interface Asset {
  id: Id; kind: 'video'|'audio'|'image'|'font'|'lottie';
  name: string; uri: MediaRef; duration?: Sec; width?: number; height?: number;
  fps?: number; hasAudio?: boolean; fingerprint: string; bundled?: boolean;
}
export type MediaRef = { scheme: 'opfs'|'content'|'file'|'bundled'|'blob'; path: string };

export type TrackKind = 'video'|'audio'|'text'|'overlay'|'adjustment';
export interface Track { id: Id; kind: TrackKind; name: string; clips: Clip[];
  muted?: boolean; solo?: boolean; locked?: boolean; hidden?: boolean; gainDb?: number; magnetic?: boolean; }

export interface ClipBase {
  id: Id; start: Sec; duration: Sec;     // timeline placement
  effects: EffectInstance[];
  transform?: Transform;                  // keyframeable
  opacity?: Param<number>; blend?: 'normal'|'screen'|'multiply'|'add'|'overlay';
  transitionIn?: TransitionInstance;      // transition owned by the INCOMING clip
  link?: Id;                              // A/V link group
  meta?: Record<string, unknown>;
}
export interface MediaClip extends ClipBase { type: 'media'; assetId: Id; in: Sec; speed: number;
  reverse?: boolean; freezeAt?: Sec; gainDb?: Param<number>; fadeIn?: Sec; fadeOut?: Sec;
  crop?: Param<Rect>; matte?: 'none'|'person'|'invert-person'; }
export interface TextClip extends ClipBase { type: 'text'; text: string; styleId: string;
  styleOverrides?: Record<string, unknown>; words?: Word[]; lang?: 'hi'|'en'|'hinglish'; keyWords?: string[]; }
export interface CaptionClip extends ClipBase { type: 'captions'; sourceAssetId?: Id; styleId: string;
  cues: Caption[]; mode: 'word'|'line'|'karaoke'; }
export interface ElementClip extends ClipBase { type: 'element'; elementId: string; props: Record<string, Param<unknown>>; }
export interface SceneClip extends ClipBase { type: 'scene'; sceneId: string; props: Record<string, unknown>; } // 3D/procedural (L)
export type Clip = MediaClip | TextClip | CaptionClip | ElementClip | SceneClip;

export interface Word { w: string; t: Sec; e: Sec; conf?: number; key?: boolean; sign?: string }
export interface Caption { text: string; startMs: number; endMs: number; timestampMs?: number; confidence?: number; words?: Word[] }
export interface Line { start: Sec; end: Sec; text: string; words: Word[] }

export interface Transform { x: Param<number>; y: Param<number>; scale: Param<number>; rotation: Param<number>;
  anchorX?: number; anchorY?: number; rotX?: Param<number>; rotY?: Param<number>; }
export type Rect = { x: number; y: number; w: number; h: number };   // normalised 0-1

export type Easing = 'linear'|'hold'|'easeIn'|'easeOut'|'easeInOut'|'back'|'pop'|{ bezier: [number,number,number,number] }|{ spring: { damping: number; stiffness: number; mass: number } };
export interface Keyframe<T> { t: Sec /* clip-local */; v: T; ease: Easing }
export type Param<T> = T | { kf: Keyframe<T>[] };

export interface EffectInstance { id: Id; effectId: string; enabled: boolean; params: Record<string, Param<unknown>> }
export interface TransitionInstance { transitionId: string; duration: Sec; params: Record<string, unknown>; sfx: 'auto'|'none'|string }
export interface Marker { id: Id; t: Sec; kind: 'beat'|'downbeat'|'cut'|'note'|'chapter'; label?: string }

export interface AssetAnalysis {
  words?: Word[]; lang?: string; beats?: Sec[]; downbeats?: Sec[]; bpm?: number;
  silences?: [Sec, Sec][]; cuts?: Sec[]; faceTrack?: { t: Sec; box: Rect }[]; loudnessLUFS?: number;
  palette?: Hex[]; peaks?: Float32Array /* not serialised: kept in a cache */;
}
export interface BrandKit { handle: string; colors: Hex[]; logo?: Id; font?: string }
export interface ExportSettings { preset: string; width: number; height: number; fps: number;
  videoBitrate: number; maxBitrate: number; audioBitrate: number; codec: 'avc'|'hevc'; filenamePattern: string }

// Commands (all mutations go through here)
export interface Command { type: string; payload: unknown; label: string }
export interface CommandResult { ok: boolean; changedIds: Id[]; warnings?: string[];
  /** Optional (added by WP01): error message when ok is false. */ error?: string;
  /** Optional (added by WP01): ids of entities created by the command(s). */ createdIds?: Id[] }
export interface EditorStore {
  get(): Project; dispatch(cmd: Command | Command[], opts?: { batchId?: string }): CommandResult;
  undo(): void; redo(): void; undoBatch(batchId: string): void; subscribe(fn: (p: Project) => void): () => void;
}

// ---- Render graph (output of evaluate) ----
export interface RenderGraph { t: Sec; width: number; height: number; layers: RenderLayer[]; audio?: never }
export type RenderLayer =
 | { kind: 'media'; clipId: Id; assetId: Id; srcTime: Sec; transform: ResolvedTransform; opacity: number; crop?: Rect; matte?: string; effects: ResolvedEffect[]; blend: string }
 | { kind: 'draw'; clipId: Id; pluginKind: 'caption'|'element'|'text'|'scene'; pluginId: string; localT: Sec; props: Record<string, unknown>; transform: ResolvedTransform; opacity: number; effects: ResolvedEffect[] }
 | { kind: 'transition'; transitionId: string; progress: number; params: Record<string, unknown>; from: RenderLayer[]; to: RenderLayer[] }
 | { kind: 'adjustment'; effects: ResolvedEffect[] };

export interface ResolvedTransform { x: number; y: number; scale: number; rotation: number; anchorX: number; anchorY: number; rotX: number; rotY: number }
export interface ResolvedEffect { id: Id; effectId: string; params: Record<string, unknown> }
