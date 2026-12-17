// clip.* handlers: add, remove, move, trim, split, slip, slide, setSpeed, update, duplicate, group, link.
import type { Clip, Id, MediaClip, Project, Sec, CaptionClip } from '../model.ts';
import type { CommandPayloads, ClipInput } from './types.ts';
import { EPS, rt, clipEnd } from '../project.ts';
import { shiftParam, mapClipParams, scaleParamTime } from '../params.ts';
import {
  type Ctx, fail, locate, assertUnlocked, trackIndex, replaceTrack, setTrackClips, placeClip, compactMagnetic,
  compatibleKinds, trackEnd, sourceDuration, reframeClip, splitClipAt, shiftFrom, prevNeighbour, nextNeighbour, minDur,
  updateClipIn, regionFree, type PlaceModeT,
} from './util.ts';

type H<K extends keyof CommandPayloads> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;

export const MIN_SPEED = 0.1, MAX_SPEED = 8;
const CLIP_TYPES = ['media', 'text', 'captions', 'element', 'scene'];

// ---------------------------------------------------------------------------------------------
// clip.add
// ---------------------------------------------------------------------------------------------

/** Validate a clip input and fill defaults (id, effects, media in/speed/duration, styles). */
export function normalizeClip(p: Project, input: ClipInput, start: Sec, ctx: Ctx): Clip {
  if (!input || !CLIP_TYPES.includes(input.type)) fail(`clip.type must be one of ${CLIP_TYPES.join('|')}`);
  const id = input.id ?? ctx.newId();
  const base = { ...input, id, start: rt(start), effects: input.effects ?? [] } as Record<string, unknown>;
  switch (input.type) {
    case 'media': {
      const a = p.assets[input.assetId];
      if (!a) fail(`asset not found: ${input.assetId}`);
      const speed = input.speed ?? 1;
      if (!(speed >= MIN_SPEED && speed <= MAX_SPEED)) fail(`speed must be ${MIN_SPEED}-${MAX_SPEED}`);
      const inP = input.in ?? 0;
      if (!(inP >= 0)) fail('media in must be >= 0');
      const src = sourceDuration(p, { type: 'media', assetId: a.id } as MediaClip);
      let dur = input.duration ?? (Number.isFinite(src) ? (src - inP) / speed : a.kind === 'image' ? 5 : NaN);
      if (!(dur > 0)) fail('media duration unknown: give clip.duration or probe the asset first');
      if (Number.isFinite(src) && input.freezeAt === undefined && inP + dur * speed > src + 1e-3) {
        const maxD = (src - inP) / speed;
        if (!(maxD > 0)) fail('media in-point is past the end of the asset');
        ctx.warnings.push(`clip ${id}: duration clamped to the source length (${maxD.toFixed(2)}s)`);
        dur = maxD;
      }
      Object.assign(base, { in: rt(inP), speed, duration: rt(dur) });
      break;
    }
    case 'text':
      if (typeof input.text !== 'string') fail('text clip needs text');
      base.styleId = input.styleId ?? p.defaults.captionStyle;
      break;
    case 'captions':
      if (!Array.isArray(input.cues)) fail('captions clip needs cues');
      base.styleId = input.styleId ?? p.defaults.captionStyle;
      base.mode = input.mode ?? 'word';
      base.cues = [...input.cues].sort((x, y) => x.startMs - y.startMs);
      break;
    case 'element':
      if (!input.elementId) fail('element clip needs elementId');
      base.props = input.props ?? {};
      break;
    case 'scene':
      if (!input.sceneId) fail('scene clip needs sceneId');
      base.props = input.props ?? {};
      break;
  }
  if (!((base.duration as number) > 0)) fail('clip duration must be > 0');
  base.duration = rt(base.duration as number);
  return base as unknown as Clip;
}

function pickTrack(p: Project, c: { type: Clip['type']; assetId?: string }): number {
  for (const k of compatibleKinds(p, c)) {
    const i = p.tracks.findIndex((t) => t.kind === k && !t.locked);
    if (i >= 0) return i;
  }
  return -1;
}

export const clipAdd: H<'clip.add'> = (p, pl, ctx) => {
  if (!pl.clip) fail('clip.add: clip required');
  if (pl.clip.id && p.tracks.some((t) => t.clips.some((c) => c.id === pl.clip.id))) fail(`clip exists: ${pl.clip.id}`);
  const ti = pl.trackId ? trackIndex(p, pl.trackId) : pickTrack(p, pl.clip as Clip);
  const start = pl.start ?? pl.clip.start ?? (ti >= 0 ? trackEnd(p.tracks[ti]) : 0);
  if (!(start >= 0)) fail('clip start must be >= 0');
  const clip = normalizeClip(p, pl.clip, start, ctx);
  ctx.created.push(clip.id);
  return placeClip(p, clip, ti, pl.mode ?? 'auto', ctx, !!pl.trackId).project;
};

// ---------------------------------------------------------------------------------------------
// clip.remove
// ---------------------------------------------------------------------------------------------

function withLinkedIds(p: Project, ids: Id[]): Id[] {
  const set = new Set(ids);
  const links = new Set<string>();
  for (const id of ids) { const c = locate(p, id).clip; if (c.link) links.add(c.link); }
  if (links.size) for (const t of p.tracks) for (const c of t.clips) if (c.link && links.has(c.link)) set.add(c.id);
  return [...set];
}

export const clipRemove: H<'clip.remove'> = (p, pl, ctx) => {
  if (!Array.isArray(pl.ids) || !pl.ids.length) fail('clip.remove: ids required');
  const ids = new Set(pl.withLinked === false ? pl.ids : withLinkedIds(p, pl.ids));
  for (const id of ids) assertUnlocked(locate(p, id).track);
  let out = p;
  p.tracks.forEach((t, ti) => {
    const removed = t.clips.filter((c) => ids.has(c.id)).sort((a, b) => b.start - a.start);
    if (!removed.length) return;
    let clips = t.clips.filter((c) => !ids.has(c.id));
    removed.forEach((c) => ctx.changed.add(c.id));
    if (pl.ripple) for (const r of removed) clips = shiftFrom(clips, clipEnd(r), -r.duration, ctx);
    out = replaceTrack(out, ti, setTrackClips(t, clips));
    out = compactMagnetic(out, ti, ctx);
  });
  return out;
};

// ---------------------------------------------------------------------------------------------
// clip.move
// ---------------------------------------------------------------------------------------------

export const clipMove: H<'clip.move'> = (p, pl, ctx) => {
  const loc = locate(p, pl.id);
  assertUnlocked(loc.track);
  const newStart = rt(pl.start ?? loc.clip.start);
  if (!(newStart >= 0)) fail('clip.move: start must be >= 0');
  const delta = rt(newStart - loc.clip.start);
  const targetTrackId = pl.trackId ?? loc.track.id;
  trackIndex(p, targetTrackId);
  const group = [loc.clip.id, ...(pl.withLinked === false ? [] : withLinkedIds(p, [loc.clip.id]).filter((i) => i !== loc.clip.id))];
  const moving = group.map((id) => ({ ...locate(p, id), id }));
  moving.forEach((m) => assertUnlocked(m.track));
  // 1. lift every moving clip off its track (ripple closes the hole).
  let out = p;
  for (const m of moving) {
    const ti = trackIndex(out, m.track.id);
    const t = out.tracks[ti];
    let clips = t.clips.filter((c) => c.id !== m.id);
    if (pl.ripple) clips = shiftFrom(clips, clipEnd(m.clip), -m.clip.duration, ctx);
    out = replaceTrack(out, ti, setTrackClips(t, clips));
  }
  // 2. drop them at their new positions.
  const mode: PlaceModeT = pl.ripple ? 'insert' : pl.mode ?? 'auto';
  for (const m of moving) {
    const isMain = m.id === loc.clip.id;
    const ti = trackIndex(out, isMain ? targetTrackId : m.track.id);
    const start = isMain ? newStart : rt(Math.max(0, m.clip.start + delta));
    out = placeClip(out, { ...m.clip, start }, ti, mode, ctx, isMain && !!pl.trackId).project;
  }
  out.tracks.forEach((_, ti) => { out = compactMagnetic(out, ti, ctx); });
  return out;
};

// ---------------------------------------------------------------------------------------------
// clip.trim
// ---------------------------------------------------------------------------------------------

/** Timeline limits for a clip's edges given its source media (content anchored where it is now). */
export function edgeLimits(p: Project, c: Clip): { minStart: Sec; maxEnd: Sec } {
  if (c.type !== 'media' || c.freezeAt !== undefined) return { minStart: -Infinity, maxEnd: Infinity };
  const D = sourceDuration(p, c);
  const end = clipEnd(c);
  if (!c.reverse) return { minStart: c.start - c.in / c.speed, maxEnd: Number.isFinite(D) ? c.start + (D - c.in) / c.speed : Infinity };
  return { minStart: Number.isFinite(D) ? end - (D - c.in) / c.speed : -Infinity, maxEnd: end + c.in / c.speed };
}
function clampWarn(v: number, lo: number, hi: number, ctx: Ctx, what: string): number {
  const r = Math.min(hi, Math.max(lo, v));
  if (Math.abs(r - v) > 1e-6) ctx.warnings.push(`${what} clamped to ${r.toFixed(3)}s`);
  return rt(r);
}

export const clipTrim: H<'clip.trim'> = (p, pl, ctx) => {
  const { ti, clip, track } = locate(p, pl.id);
  assertUnlocked(track);
  if (pl.edge !== 'in' && pl.edge !== 'out') fail("clip.trim: edge must be 'in' or 'out'");
  const md = minDur(p);
  const end = clipEnd(clip);
  const edgeT = pl.edge === 'in' ? clip.start : end;
  if (pl.to === undefined && pl.delta === undefined) fail('clip.trim: give `to` or `delta`');
  const want = rt(pl.to ?? edgeT + (pl.delta as number));
  const mode = pl.mode ?? (track.magnetic ? 'ripple' : 'normal');
  const lim = edgeLimits(p, clip);
  let clips = track.clips;
  const replace = (list: Clip[], ...cs: Clip[]) => {
    const ids = new Set(cs.map((c) => c.id));
    cs.forEach((c) => ctx.changed.add(c.id));
    return [...list.filter((c) => !ids.has(c.id)), ...cs];
  };
  if (mode === 'roll') {
    const nb = pl.edge === 'out' ? nextNeighbour(track, clip) : prevNeighbour(track, clip);
    if (!nb) fail('clip.trim roll: no touching neighbour on that edge');
    assertUnlocked(track);
    const [A, B] = pl.edge === 'out' ? [clip, nb] : [nb, clip];
    const la = edgeLimits(p, A), lb = edgeLimits(p, B);
    const cut = clampWarn(want, Math.max(A.start + md, lb.minStart), Math.min(clipEnd(B) - md, la.maxEnd), ctx, 'roll edit');
    clips = replace(clips, reframeClip(A, A.start, cut), reframeClip(B, cut, clipEnd(B)));
  } else if (mode === 'ripple') {
    if (pl.edge === 'out') {
      const newEnd = clampWarn(want, clip.start + md, lim.maxEnd, ctx, 'trim');
      clips = shiftFrom(clips, end, newEnd - end, ctx, new Set([clip.id]));
      clips = replace(clips, reframeClip(clip, clip.start, newEnd));
    } else {
      const cut = clampWarn(want, lim.minStart, end - md, ctx, 'trim');
      const a = rt(cut - clip.start);
      const trimmed = { ...reframeClip(clip, cut, end), start: clip.start };
      clips = shiftFrom(clips, end, -a, ctx, new Set([clip.id]));
      clips = replace(clips, trimmed);
    }
  } else if (mode === 'normal') {
    if (pl.edge === 'out') {
      const next = track.clips.filter((c) => c.id !== clip.id && c.start >= end - EPS).reduce((m, c) => Math.min(m, c.start), Infinity);
      const newEnd = clampWarn(want, clip.start + md, Math.min(lim.maxEnd, next), ctx, 'trim');
      clips = replace(clips, reframeClip(clip, clip.start, newEnd));
    } else {
      const prev = track.clips.filter((c) => c.id !== clip.id && clipEnd(c) <= clip.start + EPS).reduce((m, c) => Math.max(m, clipEnd(c)), 0);
      const newStart = clampWarn(want, Math.max(lim.minStart, prev), end - md, ctx, 'trim');
      clips = replace(clips, reframeClip(clip, newStart, end));
    }
  } else fail(`clip.trim: unknown mode ${String(mode)}`);
  return compactMagnetic(replaceTrack(p, ti, setTrackClips(track, clips)), ti, ctx);
};

// ---------------------------------------------------------------------------------------------
// clip.split
// ---------------------------------------------------------------------------------------------

export const clipSplit: H<'clip.split'> = (p, pl, ctx) => {
  const at = rt(pl.at);
  if (!(at > 0)) fail('clip.split: at must be > 0');
  const inside = (c: Clip) => c.start < at - EPS && clipEnd(c) > at + EPS;
  let targets: Id[];
  if (pl.ids?.length) {
    for (const id of pl.ids) {
      const { clip, track } = locate(p, id);
      assertUnlocked(track);
      if (!inside(clip)) fail(`clip ${id} does not cross ${at.toFixed(3)}s`);
    }
    targets = withLinkedIds(p, pl.ids).filter((id) => inside(locate(p, id).clip) && !locate(p, id).track.locked);
  } else {
    targets = p.tracks.filter((t) => !t.locked).flatMap((t) => t.clips.filter(inside).map((c) => c.id));
  }
  if (!targets.length) fail(`nothing to split at ${at.toFixed(3)}s`);
  const newLinks = new Map<string, string>();
  let k = 0;
  let out = p;
  for (const id of targets) {
    const { ti, clip, track } = locate(out, id);
    const rid = pl.newIds?.[k++] ?? ctx.newId();
    if (out.tracks.some((t) => t.clips.some((c) => c.id === rid))) fail(`id exists: ${rid}`);
    const [l, r0] = splitClipAt(clip, at, rid);
    let r = r0;
    if (clip.link) {
      if (!newLinks.has(clip.link)) newLinks.set(clip.link, ctx.newId());
      r = { ...r, link: newLinks.get(clip.link) };
    }
    ctx.created.push(rid); ctx.changed.add(id);
    out = replaceTrack(out, ti, setTrackClips(track, [...track.clips.filter((c) => c.id !== id), l, r]));
  }
  return out;
};

// ---------------------------------------------------------------------------------------------
// slip / slide
// ---------------------------------------------------------------------------------------------

export const clipSlip: H<'clip.slip'> = (p, pl, ctx) => updateClipIn(p, pl.id, (c) => {
  if (!Number.isFinite(pl.delta)) fail('clip.slip: delta must be a number');
  switch (c.type) {
    case 'media': {
      if (c.freezeAt !== undefined) { ctx.warnings.push('slip has no effect on a freeze frame'); return c; }
      const D = sourceDuration(p, c);
      const maxIn = Number.isFinite(D) ? D - c.duration * c.speed : Infinity;
      const nin = clampWarn(c.in + pl.delta, 0, Math.max(0, maxIn), ctx, 'slip in-point');
      return { ...c, in: nin };
    }
    case 'text':
      return c.words ? { ...c, words: c.words.map((w) => ({ ...w, t: rt(w.t - pl.delta), e: rt(w.e - pl.delta) })) } : c;
    case 'captions': {
      const d = Math.round(pl.delta * 1000);
      return { ...c, cues: c.cues.map((q) => ({ ...q, startMs: q.startMs - d, endMs: q.endMs - d, ...(q.timestampMs !== undefined ? { timestampMs: q.timestampMs - d } : {}),
        ...(q.words ? { words: q.words.map((w) => ({ ...w, t: rt(w.t - pl.delta), e: rt(w.e - pl.delta) })) } : {}) })) } as CaptionClip;
    }
    default:
      return mapClipParams(c as unknown as Record<string, unknown>, (q) => shiftParam(q, -pl.delta)) as unknown as Clip;
  }
}, ctx);

export const clipSlide: H<'clip.slide'> = (p, pl, ctx) => {
  const { ti, clip, track } = locate(p, pl.id);
  assertUnlocked(track);
  const md = minDur(p);
  const A = prevNeighbour(track, clip), B = nextNeighbour(track, clip);
  const end = clipEnd(clip);
  let lo = -clip.start, hi = Infinity;
  if (A) { lo = Math.max(lo, A.start + md - clip.start); hi = Math.min(hi, edgeLimits(p, A).maxEnd - clip.start); }
  else { const prevEnd = track.clips.filter((c) => c.id !== clip.id && clipEnd(c) <= clip.start + EPS).reduce((m, c) => Math.max(m, clipEnd(c)), 0); lo = Math.max(lo, prevEnd - clip.start); }
  if (B) { hi = Math.min(hi, clipEnd(B) - md - end); lo = Math.max(lo, edgeLimits(p, B).minStart - end); }
  else { const nextStart = track.clips.filter((c) => c.id !== clip.id && c.start >= end - EPS).reduce((m, c) => Math.min(m, c.start), Infinity); hi = Math.min(hi, nextStart - end); }
  const d = clampWarn(pl.delta, lo, hi, ctx, 'slide');
  if (Math.abs(d) < EPS) return p;
  const repl: Clip[] = [{ ...clip, start: rt(clip.start + d) }];
  if (A) repl.push(reframeClip(A, A.start, rt(clip.start + d)));
  if (B) repl.push(reframeClip(B, rt(end + d), clipEnd(B)));
  const ids = new Set(repl.map((c) => c.id));
  repl.forEach((c) => ctx.changed.add(c.id));
  return replaceTrack(p, ti, setTrackClips(track, [...track.clips.filter((c) => !ids.has(c.id)), ...repl]));
};

// ---------------------------------------------------------------------------------------------
// setSpeed
// ---------------------------------------------------------------------------------------------

export const clipSetSpeed: H<'clip.setSpeed'> = (p, pl, ctx) => {
  const { ti, clip, track } = locate(p, pl.id);
  assertUnlocked(track);
  if (clip.type !== 'media') fail('clip.setSpeed: only media clips have speed');
  const speed = pl.speed ?? clip.speed;
  if (!(speed >= MIN_SPEED && speed <= MAX_SPEED)) fail(`speed must be ${MIN_SPEED}-${MAX_SPEED}`);
  const keep = pl.keep ?? 'source';
  const ripple = pl.ripple ?? !!track.magnetic;
  const end = clipEnd(clip);
  let dur = keep === 'source' ? rt(clip.duration * clip.speed / speed) : clip.duration;
  const D = sourceDuration(p, clip);
  if (Number.isFinite(D) && clip.freezeAt === undefined && clip.in + dur * speed > D + 1e-6) {
    dur = rt((D - clip.in) / speed);
    ctx.warnings.push(`not enough source: duration clamped to ${dur.toFixed(3)}s`);
  }
  if (!ripple) {
    const next = track.clips.filter((c) => c.id !== clip.id && c.start >= end - EPS).reduce((m, c) => Math.min(m, c.start), Infinity);
    if (clip.start + dur > next + EPS) { dur = rt(next - clip.start); ctx.warnings.push('speed change clipped at the next clip (use ripple to push it)'); }
  }
  let next: MediaClip = { ...clip, speed, duration: dur };
  if (pl.reverse !== undefined) { next.reverse = pl.reverse || undefined; if (!pl.reverse) delete next.reverse; }
  if (keep === 'source' && Math.abs(clip.speed / speed - 1) > EPS) {
    const f = clip.speed / speed;
    next = mapClipParams(next as unknown as Record<string, unknown>, (q) => scaleParamTime(q, f)) as unknown as MediaClip;
    if (next.fadeIn) next.fadeIn = rt(next.fadeIn * f);
    if (next.fadeOut) next.fadeOut = rt(next.fadeOut * f);
  }
  let clips = track.clips.filter((c) => c.id !== clip.id);
  if (ripple) clips = shiftFrom(clips, end, dur - clip.duration, ctx);
  ctx.changed.add(clip.id);
  return compactMagnetic(replaceTrack(p, ti, setTrackClips(track, [...clips, next])), ti, ctx);
};

// ---------------------------------------------------------------------------------------------
// update / duplicate / group / link
// ---------------------------------------------------------------------------------------------

export const clipUpdate: H<'clip.update'> = (p, pl, ctx) => {
  if (!pl.patch || typeof pl.patch !== 'object') fail('clip.update: patch required');
  const patch = { ...pl.patch };
  if ('id' in patch || 'type' in patch) fail('clip.update: id and type cannot change');
  if (!pl.allowTiming && ('start' in patch || 'duration' in patch)) fail('clip.update: use clip.move / clip.trim for timing (or allowTiming)');
  if ('duration' in patch && !((patch.duration as number) > 0)) fail('clip.update: duration must be > 0');
  if ('speed' in patch && !((patch.speed as number) >= MIN_SPEED && (patch.speed as number) <= MAX_SPEED)) fail('clip.update: bad speed');
  const out = updateClipIn(p, pl.id, (c) => {
    const n = { ...c } as Record<string, unknown>;
    for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete n[k]; else n[k] = v; }
    return n as unknown as Clip;
  }, ctx);
  if (pl.allowTiming && ('start' in patch || 'duration' in patch)) {
    const { ti, clip, track } = locate(out, pl.id);
    if (!(clip.start >= 0)) fail('clip.update: start must be >= 0');
    if (!track.magnetic && !regionFree(track, clip.start, clipEnd(clip), new Set([clip.id]))) {
      fail(`clip.update: ${clip.id} would overlap another clip on "${track.name}" (use clip.move / clip.trim)`);
    }
    return compactMagnetic(out, ti, ctx);
  }
  return out;
};

export const clipDuplicate: H<'clip.duplicate'> = (p, pl, ctx) => {
  const { clip, track } = locate(p, pl.id);
  const id = pl.newId ?? ctx.newId();
  if (p.tracks.some((t) => t.clips.some((c) => c.id === id))) fail(`clip exists: ${id}`);
  const copy = { ...structuredClone(clip), id, start: rt(pl.start ?? clipEnd(clip)) } as Clip;
  delete copy.link;
  const ti = trackIndex(p, pl.trackId ?? track.id);
  ctx.created.push(id);
  return placeClip(p, copy, ti, pl.mode ?? 'auto', ctx, !!pl.trackId).project;
};

export const clipGroup: H<'clip.group'> = (p, pl, ctx) => {
  if (!pl.ids?.length) fail('clip.group: ids required');
  const gid = pl.groupId === null ? null : pl.groupId ?? ctx.newId();
  let out = p;
  for (const id of pl.ids) out = updateClipIn(out, id, (c) => {
    const meta = { ...(c.meta ?? {}) };
    if (gid === null) delete meta.group; else meta.group = gid;
    const n = { ...c, meta } as Clip;
    if (!Object.keys(meta).length) delete n.meta;
    return n;
  }, ctx);
  return out;
};

export const clipLink: H<'clip.link'> = (p, pl, ctx) => {
  if (!pl.ids?.length) fail('clip.link: ids required');
  const lid = pl.linkId === null ? null : pl.linkId ?? ctx.newId();
  let out = p;
  for (const id of pl.ids) out = updateClipIn(out, id, (c) => {
    const n = { ...c } as Clip;
    if (lid === null) delete n.link; else n.link = lid;
    return n;
  }, ctx);
  return out;
};

