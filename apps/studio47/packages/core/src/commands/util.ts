// Shared, pure helpers for command handlers. Nothing here mutates its inputs.
import type { Asset, CaptionClip, Clip, Id, MediaClip, Project, Sec, TextClip, Track, TrackKind, Word, Caption } from '../model.ts';
import { EPS, rt, clipEnd } from '../project.ts';
import { trimParam, mapClipParams } from '../params.ts';
import type { Param } from '../model.ts';

export class CommandError extends Error {
  constructor(msg: string) { super(msg); this.name = 'CommandError'; }
}
export function fail(msg: string): never { throw new CommandError(msg); }

/** Per-dispatch context: clock, id source and collected result info. */
export interface Ctx {
  now: number;
  newId: () => Id;
  warnings: string[];
  changed: Set<Id>;
  created: Id[];
}

export const minDur = (p: Project): Sec => 1 / p.format.fps;

// ---------------------------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------------------------

export function trackIndex(p: Project, id: Id): number {
  const i = p.tracks.findIndex((t) => t.id === id);
  if (i < 0) fail(`track not found: ${id}`);
  return i;
}
export function locate(p: Project, clipId: Id): { ti: number; ci: number; clip: Clip; track: Track } {
  for (let ti = 0; ti < p.tracks.length; ti++) {
    const ci = p.tracks[ti].clips.findIndex((c) => c.id === clipId);
    if (ci >= 0) return { ti, ci, clip: p.tracks[ti].clips[ci], track: p.tracks[ti] };
  }
  fail(`clip not found: ${clipId}`);
}
export function assertUnlocked(t: Track): void { if (t.locked) fail(`track "${t.name}" is locked`); }
export function assetOf(p: Project, c: Clip): Asset | undefined {
  return c.type === 'media' ? p.assets[c.assetId] : undefined;
}
/** Source duration available for a media clip (Infinity for images / unknown). */
export function sourceDuration(p: Project, c: Clip): Sec {
  const a = assetOf(p, c);
  if (!a || a.kind === 'image' || a.kind === 'lottie' || a.duration === undefined) return Infinity;
  return a.duration;
}

// ---------------------------------------------------------------------------------------------
// Immutable updates
// ---------------------------------------------------------------------------------------------

export const sortClips = (clips: Clip[]): Clip[] => [...clips].sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
export function withTracks(p: Project, tracks: Track[]): Project { return { ...p, tracks }; }
export function replaceTrack(p: Project, ti: number, track: Track): Project {
  const tracks = p.tracks.slice();
  tracks[ti] = track;
  return { ...p, tracks };
}
export function setTrackClips(t: Track, clips: Clip[]): Track { return { ...t, clips: sortClips(clips) }; }
export function updateClipIn(p: Project, clipId: Id, fn: (c: Clip, track: Track) => Clip, ctx: Ctx): Project {
  const { ti, ci, clip, track } = locate(p, clipId);
  assertUnlocked(track);
  const next = fn(clip, track);
  if (next === clip) return p;
  const clips = track.clips.slice();
  clips[ci] = next;
  ctx.changed.add(clipId);
  return replaceTrack(p, ti, setTrackClips(track, clips));
}

// ---------------------------------------------------------------------------------------------
// Track compatibility & placement
// ---------------------------------------------------------------------------------------------

/** Track kinds a clip may live on, most preferred first. */
export function compatibleKinds(p: Project, c: { type: Clip['type']; assetId?: string }): TrackKind[] {
  switch (c.type) {
    case 'media': {
      const a = c.assetId ? p.assets[c.assetId] : undefined;
      if (a?.kind === 'audio') return ['audio'];
      return ['video', 'overlay'];
    }
    case 'text': case 'captions': return ['text', 'overlay'];
    case 'element': return ['overlay', 'text', 'adjustment', 'video'];
    case 'scene': return ['video', 'overlay'];
  }
  return ['overlay'];
}
export function isCompatible(p: Project, track: Track, c: Clip): boolean {
  if (track.kind === 'adjustment') return true; // adjustment clips are carriers for effects
  return compatibleKinds(p, c).includes(track.kind);
}
/** True if [start, end) is free on the track (ignoring `exclude` ids). */
export function regionFree(track: Track, start: Sec, end: Sec, exclude: Set<Id> = new Set()): boolean {
  return track.clips.every((c) => exclude.has(c.id) || c.start >= end - EPS || clipEnd(c) <= start + EPS);
}
export function trackEnd(track: Track): Sec {
  return track.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0);
}
export function prevNeighbour(track: Track, c: Clip): Clip | undefined {
  return track.clips.find((x) => x.id !== c.id && Math.abs(clipEnd(x) - c.start) < EPS * 10);
}
export function nextNeighbour(track: Track, c: Clip): Clip | undefined {
  return track.clips.find((x) => x.id !== c.id && Math.abs(x.start - clipEnd(c)) < EPS * 10);
}

// ---------------------------------------------------------------------------------------------
// Content-correct cropping (the basis of split / trim / overwrite / deleteRange)
// ---------------------------------------------------------------------------------------------

function cropWords(words: Word[] | undefined, a: Sec, dur: Sec): Word[] | undefined {
  if (!words) return words;
  return words
    .filter((w) => w.e > a + EPS && w.t < a + dur - EPS)
    .map((w) => ({ ...w, t: rt(Math.max(0, w.t - a)), e: rt(Math.min(dur, w.e - a)) }));
}
function cropCues(cues: Caption[], a: Sec, dur: Sec): Caption[] {
  const aMs = a * 1000, dMs = dur * 1000;
  const out: Caption[] = [];
  for (const c of cues) {
    if (c.endMs <= aMs + 0.5 || c.startMs >= aMs + dMs - 0.5) continue;
    const words = c.words ? cropWords(c.words, a, dur) : undefined;
    if (c.words && words && words.length === 0) continue;
    const cue: Caption = { ...c, startMs: Math.round(Math.max(0, c.startMs - aMs)), endMs: Math.round(Math.min(dMs, c.endMs - aMs)) };
    if (c.timestampMs !== undefined) cue.timestampMs = Math.round(Math.max(0, c.timestampMs - aMs));
    if (words) { cue.words = words; cue.text = words.map((w) => w.w).join(' '); }
    out.push(cue);
  }
  return out;
}

/**
 * Re-frame a clip onto the timeline span [newStart, newEnd), keeping its content anchored in time.
 * Works for shrinking (crop) and growing (extend). Media in-points follow speed and reverse,
 * keyframes / words / cues are re-based and cut, fades and the incoming transition are kept only
 * on the edges that did not move.
 */
export function reframeClip<C extends Clip>(c: C, newStart: Sec, newEnd: Sec): C {
  const a = rt(newStart - c.start);           // how far the start moved (+ = later)
  const dur = rt(newEnd - newStart);
  const oldEnd = clipEnd(c);
  let out = mapClipParams(c as unknown as Record<string, unknown>, (p) => trimParam(p as Param<unknown>, a, dur)) as unknown as C;
  out = { ...out, start: rt(newStart), duration: dur };
  switch (out.type) {
    case 'media': {
      const m = out as MediaClip;
      const src = c as MediaClip;
      m.in = rt(src.reverse ? src.in + (oldEnd - newEnd) * src.speed : src.in + a * src.speed);
      if (m.fadeIn !== undefined) m.fadeIn = Math.min(m.fadeIn, dur);
      if (m.fadeOut !== undefined) m.fadeOut = Math.min(m.fadeOut, dur);
      break;
    }
    case 'text': {
      const t = out as TextClip;
      if (t.words) {
        const before = t.words.length;
        t.words = cropWords(t.words, a, dur);
        if (t.words && t.words.length !== before && t.words.length) t.text = t.words.map((w) => w.w).join(' ');
      }
      break;
    }
    case 'captions': {
      const cc = out as CaptionClip;
      cc.cues = cropCues(cc.cues, a, dur);
      break;
    }
  }
  return out;
}

/** Strip edge-owned things from the inner side of a cut: left part loses fadeOut, right part loses fadeIn + transitionIn. */
export function asLeftPart<C extends Clip>(c: C): C {
  if (c.type !== 'media' || (c as MediaClip).fadeOut === undefined) return c;
  const m = { ...(c as MediaClip) }; delete m.fadeOut; return m as C;
}
export function asRightPart<C extends Clip>(c: C, id: Id): C {
  const r = { ...c, id } as C;
  delete (r as Clip).transitionIn;
  if (r.type === 'media') delete (r as MediaClip).fadeIn;
  return r;
}

/** Split a clip at timeline time `at` (must be strictly inside). Right half gets `rightId`. */
export function splitClipAt<C extends Clip>(c: C, at: Sec, rightId: Id): [C, C] {
  const end = clipEnd(c);
  if (!(at > c.start + EPS && at < end - EPS)) fail(`split time ${at} is not inside clip ${c.id}`);
  return [asLeftPart(reframeClip(c, c.start, at)), asRightPart(reframeClip(c, at, end), rightId)];
}

/**
 * Cut [start, end) out of a track's clips (overwrite semantics). Clips fully inside are removed,
 * straddling clips are cropped or split. Returns the new clip list (unsorted).
 */
export function cutRegion(clips: Clip[], start: Sec, end: Sec, ctx: Ctx, exclude: Set<Id> = new Set()): Clip[] {
  const out: Clip[] = [];
  for (const c of clips) {
    const ce = clipEnd(c);
    if (exclude.has(c.id) || ce <= start + EPS || c.start >= end - EPS) { out.push(c); continue; }
    ctx.changed.add(c.id);
    const keepLeft = c.start < start - EPS;
    const keepRight = ce > end + EPS;
    if (keepLeft) out.push(asLeftPart(reframeClip(c, c.start, start)));
    if (keepRight) {
      const id = keepLeft ? ctx.newId() : c.id;
      if (keepLeft) ctx.created.push(id);
      out.push(asRightPart(reframeClip(c, end, ce), id));
    }
  }
  return out;
}

/** Shift clips starting at/after `time` by `delta` (excluding ids). */
export function shiftFrom(clips: Clip[], time: Sec, delta: Sec, ctx: Ctx, exclude: Set<Id> = new Set()): Clip[] {
  if (Math.abs(delta) < EPS) return clips;
  return clips.map((c) => {
    if (exclude.has(c.id) || c.start < time - EPS) return c;
    ctx.changed.add(c.id);
    return { ...c, start: rt(c.start + delta) };
  });
}

/** Split any clip crossing `at` (left keeps id). */
export function splitCrossing(clips: Clip[], at: Sec, ctx: Ctx): Clip[] {
  const out: Clip[] = [];
  for (const c of clips) {
    if (c.start < at - EPS && clipEnd(c) > at + EPS) {
      const id = ctx.newId();
      ctx.created.push(id); ctx.changed.add(c.id);
      out.push(...splitClipAt(c, at, id));
    } else out.push(c);
  }
  return out;
}

/**
 * Magnetic main track: pack clips back to back from 0 (no gaps). Linked clips on other tracks
 * follow their leader's shift.
 */
export function compactMagnetic(p: Project, ti: number, ctx: Ctx): Project {
  const track = p.tracks[ti];
  if (!track.magnetic) return p;
  let cursor = 0;
  let moved = false;
  const shifts = new Map<string, number>();
  const clips = sortClips(track.clips).map((c) => {
    const delta = rt(cursor - c.start);
    cursor = rt(cursor + c.duration);
    if (Math.abs(delta) < EPS) return c;
    moved = true;
    ctx.changed.add(c.id);
    if (c.link) shifts.set(c.link, delta);
    return { ...c, start: rt(c.start + delta) };
  });
  if (!moved) return p;
  let out = replaceTrack(p, ti, { ...track, clips });
  if (!shifts.size) return out;
  // Linked clips on other tracks follow their leader. A follower that would land on another clip is
  // lifted off and re-placed (another free track of the same kind, or a new one), never overlapped.
  const displaced: { clip: Clip; trackId: Id }[] = [];
  out = withTracks(out, out.tracks.map((t, i) => {
    if (i === ti || t.locked) return t;
    const stay: Clip[] = [], followers: Clip[] = [];
    for (const c of t.clips) {
      const d = c.link ? shifts.get(c.link) : undefined;
      if (d === undefined) { stay.push(c); continue; }
      ctx.changed.add(c.id);
      followers.push({ ...c, start: rt(Math.max(0, c.start + d)) });
    }
    if (!followers.length) return t;
    const kept: Track = { ...t, clips: stay };
    for (const f of sortClips(followers)) {
      if (regionFree(kept, f.start, clipEnd(f))) kept.clips = [...kept.clips, f];
      else displaced.push({ clip: f, trackId: t.id });
    }
    return setTrackClips(t, kept.clips);
  }));
  for (const d of displaced) {
    out = placeClip(out, d.clip, trackIndex(out, d.trackId), 'auto', ctx, false).project;
    ctx.warnings.push(`linked clip ${d.clip.id} moved to another track to avoid an overlap`);
  }
  return out;
}

export type PlaceModeT = 'auto' | 'overwrite' | 'insert' | 'strict';

/**
 * Put a clip on the timeline. `ti` = preferred track index (-1 = pick). Handles collisions by mode and
 * keeps magnetic tracks packed. Returns the project and the track index used.
 */
export function placeClip(p: Project, clip: Clip, ti: number, mode: PlaceModeT, ctx: Ctx, explicitTrack: boolean): { project: Project; ti: number } {
  let proj = p;
  if (ti < 0) {
    const kinds = compatibleKinds(proj, clip);
    for (const k of kinds) {
      const i = proj.tracks.findIndex((t) => t.kind === k && !t.locked);
      if (i >= 0) { ti = i; break; }
    }
    if (ti < 0) {
      const kind = kinds[0];
      const tr: Track = { id: ctx.newId(), kind, name: trackName(kind, proj), clips: [] };
      ctx.created.push(tr.id); ctx.changed.add(tr.id);
      proj = withTracks(proj, insertTrackByKind(proj.tracks, tr));
      ti = proj.tracks.findIndex((t) => t.id === tr.id);
    }
  }
  let track = proj.tracks[ti];
  assertUnlocked(track);
  if (!isCompatible(proj, track, clip)) fail(`a ${clip.type} clip cannot go on ${track.kind} track "${track.name}"`);
  const start = clip.start, end = clipEnd(clip);
  ctx.changed.add(clip.id); ctx.changed.add(track.id);
  let effMode: PlaceModeT = mode;
  if (track.magnetic && mode === 'auto') effMode = 'insert';
  const free = regionFree(track, start, end);
  if (effMode === 'strict' && !free) fail(`no room on track "${track.name}" at ${start.toFixed(2)}-${end.toFixed(2)}`);
  if (effMode === 'auto' && !free) {
    // try other compatible tracks above, then below, else create a new one above.
    const order = [...proj.tracks.keys()].filter((i) => i !== ti).sort((a, b) => (a > ti ? 0 : 1) - (b > ti ? 0 : 1) || Math.abs(a - ti) - Math.abs(b - ti));
    const alt = order.find((i) => {
      const t = proj.tracks[i];
      return !t.locked && !t.magnetic && (t.kind === track.kind || isCompatible(proj, t, clip)) && t.kind !== 'adjustment' && regionFree(t, start, end);
    });
    if (alt !== undefined) ti = alt;
    else {
      const tr: Track = { id: ctx.newId(), kind: track.kind === 'video' ? 'overlay' : track.kind, name: '', clips: [] };
      tr.name = trackName(tr.kind, proj);
      if (!compatibleKinds(proj, clip).includes(tr.kind)) tr.kind = track.kind;
      ctx.created.push(tr.id); ctx.changed.add(tr.id);
      const tracks = proj.tracks.slice();
      tracks.splice(ti + 1, 0, tr);
      proj = withTracks(proj, tracks);
      ti = ti + 1;
    }
    if (explicitTrack) ctx.warnings.push(`track busy at ${start.toFixed(2)}s, placed on "${proj.tracks[ti].name}"`);
    track = proj.tracks[ti];
  }
  let clips = track.clips;
  if (effMode === 'overwrite') clips = cutRegion(clips, start, end, ctx);
  if (effMode === 'insert') {
    clips = splitCrossing(clips, start, ctx);
    clips = shiftFrom(clips, start, clip.duration, ctx);
  }
  proj = replaceTrack(proj, ti, setTrackClips(track, [...clips, clip]));
  proj = compactMagnetic(proj, ti, ctx);
  return { project: proj, ti };
}

export function trackName(kind: TrackKind, p: Project): string {
  const base = { video: 'Video', audio: 'Audio', text: 'Text', overlay: 'Overlay', adjustment: 'Adjustment' }[kind];
  const n = p.tracks.filter((t) => t.kind === kind).length;
  return n ? `${base} ${n + 1}` : base;
}
/** Default stacking: video at the bottom, then overlay, adjustment, text on top; audio tracks last (not drawn). */
export function insertTrackByKind(tracks: Track[], tr: Track): Track[] {
  const rank: Record<TrackKind, number> = { video: 0, overlay: 1, adjustment: 2, text: 3, audio: 4 };
  const out = tracks.slice();
  let idx = out.length;
  for (let i = out.length - 1; i >= 0; i--) {
    if (rank[out[i].kind] <= rank[tr.kind]) { idx = i + 1; break; }
    idx = i;
  }
  out.splice(idx, 0, tr);
  return out;
}
