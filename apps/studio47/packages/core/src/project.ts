// Project factory, house defaults and read-only query helpers.
import { customAlphabet } from 'nanoid';
import type { Clip, Id, Project, ProjectDefaults, Sec, Track, ResolvedTransform, ExportSettings, BrandKit } from './model.ts';

/** Time tolerance for edit maths (1 µs). */
export const EPS = 1e-6;
/** Round a time to the microsecond to stop float drift from piling up through edits. */
export const rt = (x: number) => Math.round(x * 1e6) / 1e6;

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nano8 = customAlphabet(alphabet, 8);
/** New 8-character id (nanoid, url-safe alphanumerics). */
export function newId(): Id { return nano8(); }
/** Deterministic id generator for tests and templates: `prefix` + counter. */
export function sequentialIds(prefix = 'id'): () => Id {
  let n = 0;
  return () => `${prefix}${(++n).toString(36).padStart(3, '0')}`;
}

export type Aspect = Project['format']['aspect'];
/** Canvas size per aspect at the house 1080 base. */
export const ASPECT_SIZES: Record<Aspect, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 },
};

export const HOUSE_HANDLE = '@anshul_rathaur47';
/** Default export preset: IG Reels 1080x1920 at 30 fps, 10 Mbps target / 14 Mbps max, AAC 192k. */
export const REELS_EXPORT: ExportSettings = {
  preset: 'reels_1080x1920_30', width: 1080, height: 1920, fps: 30,
  videoBitrate: 10_000_000, maxBitrate: 14_000_000, audioBitrate: 192_000, codec: 'avc',
  filenamePattern: 'YYYY-MM-DD_{project}_v{N}.mp4',
};
/** House defaults from the user's style guide (BRIEF intro and §2.2). */
export const HOUSE_DEFAULTS: ProjectDefaults = {
  handle: HOUSE_HANDLE,
  captionStyle: 'lyric-devanagari',
  transitionCycle: ['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak'],
  safeZone: { top: 220, bottom: 420, right: 130 },
  loudnessLUFS: -14,
  export: REELS_EXPORT,
};
export const HOUSE_BRAND: BrandKit = { handle: HOUSE_HANDLE, colors: ['#FFD400', '#FF3D7F', '#7C4DFF', '#FFFFFF'], font: 'Poppins' };

/**
 * Default transform. Units (shared contract for render / UI / templates):
 * - `x`, `y`: position of the layer's anchor in **normalised frame coordinates** (0..1, 0.5 = centre).
 * - `scale`: 1 = the layer's natural fit (media: cover the frame; draw layers: plugin's own size).
 * - `rotation`, `rotX`, `rotY`: degrees. `anchorX/Y`: normalised point inside the layer (0.5 = centre).
 */
export const DEFAULT_TRANSFORM: Readonly<ResolvedTransform> = {
  x: 0.5, y: 0.5, scale: 1, rotation: 0, anchorX: 0.5, anchorY: 0.5, rotX: 0, rotY: 0,
};

export interface CreateProjectOptions {
  name?: string; aspect?: Aspect; fps?: number; width?: number; height?: number;
  defaults?: Partial<ProjectDefaults>; brand?: Partial<BrandKit>; id?: Id; now?: number;
  /** Add the standard empty tracks (video "Main" magnetic, overlay, text, audio). Default true. */
  withTracks?: boolean; newId?: () => Id;
}

/** Create a new empty project with the house defaults (9:16 1080x1920 30 fps unless overridden). */
export function createProject(opts: CreateProjectOptions = {}): Project {
  const id = opts.newId ?? newId;
  const aspect = opts.aspect ?? '9:16';
  const size = ASPECT_SIZES[aspect];
  const fps = opts.fps ?? 30;
  const width = opts.width ?? size.width, height = opts.height ?? size.height;
  const now = opts.now ?? Date.now();
  const d = opts.defaults ?? {};
  const defaults: ProjectDefaults = {
    ...HOUSE_DEFAULTS, ...d,
    safeZone: { ...HOUSE_DEFAULTS.safeZone, ...d.safeZone },
    transitionCycle: [...(d.transitionCycle ?? HOUSE_DEFAULTS.transitionCycle)],
    export: { ...HOUSE_DEFAULTS.export, width, height, fps, ...d.export },
  };
  if (aspect !== '9:16' && !d.export?.preset) defaults.export.preset = `custom_${width}x${height}_${fps}`;
  const tracks: Track[] = opts.withTracks === false ? [] : [
    { id: id(), kind: 'video', name: 'Main', clips: [], magnetic: true },
    { id: id(), kind: 'overlay', name: 'Overlay', clips: [] },
    { id: id(), kind: 'text', name: 'Text', clips: [] },
    { id: id(), kind: 'audio', name: 'Audio', clips: [] },
  ];
  return {
    schema: 1, id: opts.id ?? id(), name: opts.name ?? 'Untitled', createdAt: now, updatedAt: now,
    format: { width, height, fps, aspect },
    defaults, assets: {}, tracks, markers: [], analysis: {},
    brand: { ...HOUSE_BRAND, handle: defaults.handle, ...opts.brand },
    version: 0,
  };
}

/** End time of a clip. */
export const clipEnd = (c: Pick<Clip, 'start' | 'duration'>): Sec => rt(c.start + c.duration);

/** Timeline length: the end of the last clip on any track (0 for an empty project). */
export function projectDuration(p: Project): Sec {
  let d = 0;
  for (const tr of p.tracks) for (const c of tr.clips) d = Math.max(d, c.start + c.duration);
  return rt(d);
}

export interface ClipLocation<C extends Clip = Clip> { clip: C; track: Track; trackIndex: number; clipIndex: number }
/** Find a clip anywhere in the project. */
export function findClip(p: Project, clipId: Id): ClipLocation | undefined {
  for (let ti = 0; ti < p.tracks.length; ti++) {
    const track = p.tracks[ti];
    const ci = track.clips.findIndex((c) => c.id === clipId);
    if (ci >= 0) return { clip: track.clips[ci], track, trackIndex: ti, clipIndex: ci };
  }
  return undefined;
}
export function findTrack(p: Project, trackId: Id): { track: Track; index: number } | undefined {
  const index = p.tracks.findIndex((t) => t.id === trackId);
  return index >= 0 ? { track: p.tracks[index], index } : undefined;
}
/** All clips covering time t (start <= t < end), bottom track first. */
export function clipsAt(p: Project, t: Sec, opts: { trackIds?: Id[] } = {}): ClipLocation[] {
  const out: ClipLocation[] = [];
  p.tracks.forEach((track, trackIndex) => {
    if (opts.trackIds && !opts.trackIds.includes(track.id)) return;
    track.clips.forEach((clip, clipIndex) => {
      if (clip.start <= t + EPS && t < clip.start + clip.duration - EPS) out.push({ clip, track, trackIndex, clipIndex });
    });
  });
  return out;
}
/** Every clip in the project with its location. */
export function allClips(p: Project): ClipLocation[] {
  const out: ClipLocation[] = [];
  p.tracks.forEach((track, trackIndex) => track.clips.forEach((clip, clipIndex) => out.push({ clip, track, trackIndex, clipIndex })));
  return out;
}
/** Clips that share a link group with `clipId` (excluding itself). */
export function linkedClips(p: Project, clipId: Id): ClipLocation[] {
  const loc = findClip(p, clipId);
  if (!loc?.clip.link) return [];
  return allClips(p).filter((l) => l.clip.link === loc.clip.link && l.clip.id !== clipId);
}

/** Export file name from the pattern, e.g. `2026-12-15_toba_v3.mp4`. */
export function exportFileName(p: Project, date: Date, version = p.version + 1): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const slug = p.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'project';
  return p.defaults.export.filenamePattern
    .replace('YYYY', String(date.getFullYear())).replace('MM', pad(date.getMonth() + 1)).replace('DD', pad(date.getDate()))
    .replace('{project}', slug).replace('{N}', String(version));
}
