// evaluate(project, t) → RenderGraph, plus evaluateAudio(project) → audio segments.
// Pure and deterministic. Memoised per (project object identity, frame).
//
// Semantics (shared contract with @s47/render and @s47/audio):
// - `t` is snapped to the frame showing at that time (floor(t·fps)); RenderGraph.t is the snapped time.
// - Tracks are walked bottom (index 0) → top; layers are in draw order. Audio tracks draw nothing.
// - Visibility: hidden tracks are skipped; if any visual track is solo, only solo visual tracks draw.
// - A clip is active on [start, start + duration).
// - Media srcTime = in + (t - start)·speed; reversed clips play [in, in + duration·speed] backwards
//   (srcTime = in + (end - t)·speed); `freezeAt` pins srcTime. srcTime is clamped to the asset
//   ([0, duration - 1 frame]); image assets always give srcTime 0.
// - Keyframes resolve at clip-local time, clamped to [0, duration] (handles hold edge values).
// - Transitions belong to the INCOMING clip B and are centred on the cut: for
//   t ∈ [B.start - d/2, B.start + d/2) the track emits ONE transition layer with
//   progress = (t - (B.start - d/2)) / d (linear; the renderer applies the plugin's progressEase),
//   `from` = layers of the outgoing clip A (the clip ending exactly at B.start, evaluated past its
//   end using source handles) and `to` = layers of B (evaluated before its start). With no A,
//   `from` is empty (transition from transparent).
// - Adjustment tracks emit `{kind:'adjustment'}` layers carrying the active clip's effects; they
//   apply to everything drawn below them.
import type { Clip, Id, MediaClip, Param, Project, RenderGraph, RenderLayer, ResolvedEffect, ResolvedTransform, Sec, Track } from './model.ts';
import { resolveParam, resolveProps } from './params.ts';
import { DEFAULT_TRANSFORM, EPS, clipEnd } from './project.ts';
import { toFrame } from './time.ts';

const CACHE_FRAMES = 240;
const cache = new WeakMap<Project, Map<number, RenderGraph>>();

/** Clip-local time used for params: clamped into the clip. */
function paramTime(c: Clip, localT: Sec): Sec { return Math.min(Math.max(0, localT), Math.max(0, c.duration - 1e-9)); }

export function resolveTransform(c: Clip, lt: Sec): ResolvedTransform {
  const tr = c.transform;
  if (!tr) return { ...DEFAULT_TRANSFORM };
  return {
    x: resolveParam(tr.x, lt, DEFAULT_TRANSFORM.x), y: resolveParam(tr.y, lt, DEFAULT_TRANSFORM.y),
    scale: resolveParam(tr.scale, lt, DEFAULT_TRANSFORM.scale), rotation: resolveParam(tr.rotation, lt, DEFAULT_TRANSFORM.rotation),
    anchorX: tr.anchorX ?? DEFAULT_TRANSFORM.anchorX, anchorY: tr.anchorY ?? DEFAULT_TRANSFORM.anchorY,
    rotX: resolveParam(tr.rotX, lt, 0), rotY: resolveParam(tr.rotY, lt, 0),
  };
}
export function resolveEffects(c: Clip, lt: Sec): ResolvedEffect[] {
  return c.effects.filter((e) => e.enabled).map((e) => ({ id: e.id, effectId: e.effectId, params: resolveProps(e.params, lt) }));
}

/** Source time of a media clip at timeline time t (unclamped; see {@link mediaSrcTime} for the clamped value). */
export function rawSrcTime(c: MediaClip, t: Sec): Sec {
  if (c.freezeAt !== undefined) return c.freezeAt;
  const local = t - c.start;
  return c.reverse ? c.in + (c.duration - local) * c.speed : c.in + local * c.speed;
}
/** Source time clamped to the asset's range (one frame before the end). */
export function mediaSrcTime(p: Project, c: MediaClip, t: Sec): Sec {
  const a = p.assets[c.assetId];
  if (a && (a.kind === 'image' || a.kind === 'lottie' && a.duration === undefined)) return 0;
  let s = rawSrcTime(c, t);
  const fps = a?.fps ?? p.format.fps;
  if (a?.duration !== undefined) s = Math.min(s, Math.max(0, a.duration - 1 / fps));
  return Math.max(0, s);
}

/** Layer(s) for one clip at timeline time t. */
export function clipLayers(p: Project, c: Clip, t: Sec): RenderLayer[] {
  const local = t - c.start;
  const lt = paramTime(c, local);
  const transform = resolveTransform(c, lt);
  const opacity = resolveParam(c.opacity, lt, 1);
  const effects = resolveEffects(c, lt);
  switch (c.type) {
    case 'media': {
      const layer: RenderLayer = { kind: 'media', clipId: c.id, assetId: c.assetId, srcTime: mediaSrcTime(p, c, t), transform, opacity, effects, blend: c.blend ?? 'normal' };
      if (c.crop !== undefined) layer.crop = resolveParam(c.crop, lt);
      if (c.matte && c.matte !== 'none') layer.matte = c.matte;
      return [layer];
    }
    case 'text':
      return [{ kind: 'draw', clipId: c.id, pluginKind: 'text', pluginId: c.styleId, localT: lt, transform, opacity, effects,
        props: { text: c.text, words: c.words ?? [], keyWords: c.keyWords ?? [], lang: c.lang, ...c.styleOverrides, duration: c.duration, blend: c.blend ?? 'normal' } }];
    case 'captions': {
      const ms = lt * 1000;
      const cueIndex = c.cues.findIndex((q) => q.startMs <= ms && ms < q.endMs);
      return [{ kind: 'draw', clipId: c.id, pluginKind: 'caption', pluginId: c.styleId, localT: lt, transform, opacity, effects,
        props: { cues: c.cues, mode: c.mode, cueIndex, cue: cueIndex >= 0 ? c.cues[cueIndex] : null, sourceAssetId: c.sourceAssetId, duration: c.duration, blend: c.blend ?? 'normal' } }];
    }
    case 'element':
      return [{ kind: 'draw', clipId: c.id, pluginKind: 'element', pluginId: c.elementId, localT: lt, transform, opacity, effects,
        props: { ...resolveProps(c.props as Record<string, unknown>, lt), duration: c.duration, blend: c.blend ?? 'normal' } }];
    case 'scene':
      return [{ kind: 'draw', clipId: c.id, pluginKind: 'scene', pluginId: c.sceneId, localT: lt, transform, opacity, effects,
        props: { ...resolveProps(c.props, lt), duration: c.duration, blend: c.blend ?? 'normal' } }];
  }
}

const isActive = (c: Clip, t: Sec) => c.start <= t + EPS && t < clipEnd(c) - EPS;

/** Transition window of an incoming clip: [start - d/2, start + d/2). */
export function transitionWindow(c: Clip): [Sec, Sec] | null {
  if (!c.transitionIn || !(c.transitionIn.duration > 0)) return null;
  const h = c.transitionIn.duration / 2;
  return [c.start - h, c.start + h];
}

function trackLayers(p: Project, track: Track, t: Sec): RenderLayer[] {
  const out: RenderLayer[] = [];
  if (track.kind === 'adjustment') {
    for (const c of track.clips) if (isActive(c, t)) out.push({ kind: 'adjustment', effects: resolveEffects(c, paramTime(c, t - c.start)) });
    return out;
  }
  const B = track.clips.find((c) => { const w = transitionWindow(c); return !!w && t >= w[0] - EPS && t < w[1] - EPS; });
  let A: Clip | undefined;
  if (B) A = track.clips.find((c) => c.id !== B.id && Math.abs(clipEnd(c) - B.start) < 1e-4);
  for (const c of track.clips) {
    if (B && (c.id === B.id || c.id === A?.id)) {
      if (c.id === B.id) {
        const tr = B.transitionIn!;
        const [w0] = transitionWindow(B)!;
        const progress = Math.min(1, Math.max(0, (t - w0) / tr.duration));
        out.push({ kind: 'transition', transitionId: tr.transitionId, progress, params: { ...tr.params, sfx: tr.sfx, duration: tr.duration, clipId: B.id },
          from: A ? clipLayers(p, A, t) : [], to: clipLayers(p, B, t) });
      }
      continue;
    }
    if (isActive(c, t)) out.push(...clipLayers(p, c, t));
  }
  return out;
}

function compute(p: Project, t: Sec): RenderGraph {
  const visual = p.tracks.filter((tr) => tr.kind !== 'audio');
  const anySolo = visual.some((tr) => tr.solo);
  const layers: RenderLayer[] = [];
  for (const tr of p.tracks) {
    if (tr.kind === 'audio' || tr.hidden || (anySolo && !tr.solo)) continue;
    layers.push(...trackLayers(p, tr, t));
  }
  return { t, width: p.format.width, height: p.format.height, layers };
}

/**
 * Evaluate the project at time `t` (snapped to its frame). Same project object + same frame →
 * the same (cached, frozen-by-convention) RenderGraph object. Do not mutate the result.
 */
export function evaluate(project: Project, t: Sec): RenderGraph {
  const fps = project.format.fps;
  const f0 = toFrame(t, fps);
  const frame = f0 > 0 ? f0 : 0; // negative and NaN times show frame 0
  let m = cache.get(project);
  if (!m) { m = new Map(); cache.set(project, m); }
  const hit = m.get(frame);
  if (hit) { m.delete(frame); m.set(frame, hit); return hit; }
  const g = compute(project, frame / fps);
  m.set(frame, g);
  if (m.size > CACHE_FRAMES) m.delete(m.keys().next().value as number);
  return g;
}
/** Evaluate at a frame index. */
export function evaluateFrame(project: Project, frame: number): RenderGraph {
  return evaluate(project, frame / project.format.fps);
}

// ---------------------------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------------------------

export interface AudioSegment {
  clipId: Id; assetId: Id; trackId: Id;
  /** Timeline start (s). */
  start: Sec;
  /** Source in-point (s). For reversed clips the segment plays [srcIn, srcIn + duration·speed] backwards. */
  srcIn: Sec;
  /** Timeline duration (s). */
  duration: Sec;
  speed: number;
  reverse: boolean;
  /** Clip gain in dB: a number or `{kf}` keyframes in clip-local seconds. */
  gainDb: Param<number>;
  /** Track gain in dB (static). */
  trackGainDb: number;
  fadeIn: Sec; fadeOut: Sec;
  /** Duration of the incoming video transition, if any (audio may crossfade over it, centred on start). */
  crossfadeIn?: Sec;
}

/**
 * Every audible media segment in the project, sorted by start. Includes audio assets and video
 * assets with audio (hasAudio !== false). Muted tracks are skipped; if any track is solo, only solo
 * tracks play. Freeze frames are silent.
 */
export function evaluateAudio(project: Project): AudioSegment[] {
  const anySolo = project.tracks.some((t) => t.solo && t.kind !== 'text' && t.kind !== 'adjustment');
  const out: AudioSegment[] = [];
  for (const tr of project.tracks) {
    if (tr.muted || (anySolo && !tr.solo)) continue;
    for (const c of tr.clips) {
      if (c.type !== 'media' || c.freezeAt !== undefined) continue;
      const a = project.assets[c.assetId];
      if (!a || !(a.kind === 'audio' || (a.kind === 'video' && a.hasAudio !== false))) continue;
      const seg: AudioSegment = {
        clipId: c.id, assetId: c.assetId, trackId: tr.id, start: c.start, srcIn: c.in, duration: c.duration, speed: c.speed,
        reverse: !!c.reverse, gainDb: c.gainDb ?? 0, trackGainDb: tr.gainDb ?? 0, fadeIn: c.fadeIn ?? 0, fadeOut: c.fadeOut ?? 0,
      };
      if (c.transitionIn) seg.crossfadeIn = c.transitionIn.duration;
      out.push(seg);
    }
  }
  return out.sort((x, y) => x.start - y.start || (x.clipId < y.clipId ? -1 : 1));
}

/** Linear gain of a segment at timeline time t (clip gain keyframes, track gain and fades). */
export function segmentGain(seg: AudioSegment, t: Sec): number {
  const local = t - seg.start;
  if (local < 0 || local > seg.duration) return 0;
  const db = resolveParam(seg.gainDb, local, 0) + seg.trackGainDb;
  let g = Math.pow(10, db / 20);
  if (seg.fadeIn > 0 && local < seg.fadeIn) g *= local / seg.fadeIn;
  if (seg.fadeOut > 0 && local > seg.duration - seg.fadeOut) g *= (seg.duration - local) / seg.fadeOut;
  return g;
}

export interface TransitionCue { t: Sec; clipId: Id; transitionId: string; duration: Sec; sfx: string }
/** One cue per transition with an SFX (`sfx !== 'none'`) at the start of its window, for the audio mix. */
export function transitionCues(project: Project): TransitionCue[] {
  const out: TransitionCue[] = [];
  for (const tr of project.tracks) {
    if (tr.hidden) continue;
    for (const c of tr.clips) {
      const w = transitionWindow(c);
      if (!w || c.transitionIn!.sfx === 'none') continue;
      out.push({ t: Math.max(0, w[0]), clipId: c.id, transitionId: c.transitionIn!.transitionId, duration: c.transitionIn!.duration, sfx: c.transitionIn!.sfx });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}
