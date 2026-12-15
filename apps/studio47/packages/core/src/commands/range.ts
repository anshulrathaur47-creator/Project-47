// deleteRange, deleteRanges, insertGap: time-range edits across tracks (silence cut, transcript edit).
import type { Clip, Id, Project, Track } from '../model.ts';
import type { CommandPayloads } from './types.ts';
import { EPS, rt } from '../project.ts';
import { type Ctx, fail, cutRegion, shiftFrom, splitCrossing, setTrackClips, withTracks, compactMagnetic } from './util.ts';

type H<K extends keyof CommandPayloads> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;

function targetTracks(p: Project, ids: Id[] | undefined): Set<Id> {
  if (ids) {
    for (const id of ids) if (!p.tracks.some((t) => t.id === id)) fail(`track not found: ${id}`);
    return new Set(ids.filter((id) => !p.tracks.find((t) => t.id === id)!.locked));
  }
  return new Set(p.tracks.filter((t) => !t.locked).map((t) => t.id));
}

const sameList = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Keep the original track object when its clips did not change (no-op edits keep identity). */
function withClips(t: Track, clips: Clip[]): Track {
  const sorted = setTrackClips(t, clips);
  return sameList(sorted.clips, t.clips) ? t : sorted;
}
function mapTracks(p: Project, fn: (t: Track) => Track): Project {
  const tracks = p.tracks.map(fn);
  return sameList(tracks, p.tracks) ? p : withTracks(p, tracks);
}

function deleteOne(p: Project, start: number, end: number, tracks: Set<Id>, ripple: boolean, ctx: Ctx): Project {
  const len = rt(end - start);
  let res = mapTracks(p, (t): Track => {
    if (!tracks.has(t.id)) return t;
    let clips = cutRegion(t.clips, start, end, ctx);
    if (ripple) clips = shiftFrom(clips, end, -len, ctx);
    const out = withClips(t, clips);
    if (out !== t) ctx.changed.add(t.id);
    return out;
  });
  if (ripple) {
    if (p.tracks.some((t) => t.locked && t.clips.some((c) => c.start + c.duration > start + EPS))) ctx.warnings.push('locked tracks were not rippled and may now be out of sync');
    const markers = p.markers.filter((m) => m.t < start - EPS || m.t >= end - EPS).map((m) => (m.t >= end - EPS ? { ...m, t: rt(m.t - len) } : m));
    if (!sameList(markers, p.markers)) res = { ...res, markers };
  }
  res.tracks.forEach((_, i) => { res = compactMagnetic(res, i, ctx); });
  return res;
}

export const deleteRange: H<'deleteRange'> = (p, pl, ctx) => {
  const start = rt(Math.max(0, pl.start)), end = rt(pl.end);
  if (!(end > start + EPS)) fail('deleteRange: end must be greater than start');
  return deleteOne(p, start, end, targetTracks(p, pl.trackIds), pl.ripple !== false, ctx);
};

/** Normalise ranges: sort, clamp at 0, merge overlaps/touching ranges, drop empty ones. */
export function mergeRanges(ranges: [number, number][]): [number, number][] {
  const sorted = ranges.map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.max(a, b)] as [number, number])
    .filter(([a, b]) => b - a > EPS).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1] + EPS) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

export const deleteRanges: H<'deleteRanges'> = (p, pl, ctx) => {
  if (!Array.isArray(pl.ranges)) fail('deleteRanges: ranges must be an array of [start, end]');
  const ranges = mergeRanges(pl.ranges);
  if (!ranges.length) fail('deleteRanges: no non-empty ranges');
  const tracks = targetTracks(p, pl.trackIds);
  let out = p;
  for (let i = ranges.length - 1; i >= 0; i--) out = deleteOne(out, rt(ranges[i][0]), rt(ranges[i][1]), tracks, pl.ripple !== false, ctx);
  return out;
};

export const insertGap: H<'insertGap'> = (p, pl, ctx) => {
  const at = rt(pl.at), d = rt(pl.duration);
  if (!(at >= 0)) fail('insertGap: at must be >= 0');
  if (!(d > 0)) fail('insertGap: duration must be > 0');
  const tracks = targetTracks(p, pl.trackIds);
  const out = mapTracks(p, (t) => {
    if (!tracks.has(t.id)) return t;
    if (t.magnetic) {
      if (t.clips.some((c) => c.start + c.duration > at + EPS)) ctx.warnings.push(`magnetic track "${t.name}" has no gaps and was not changed`);
      return t;
    }
    const n = withClips(t, shiftFrom(splitCrossing(t.clips, at, ctx), at, d, ctx));
    if (n !== t) ctx.changed.add(t.id);
    return n;
  });
  const markers = p.markers.map((m) => (m.t >= at - EPS ? { ...m, t: rt(m.t + d) } : m));
  return sameList(markers, p.markers) ? out : { ...out, markers };
};
