// track.* handlers.
import type { Project, Track, TrackKind } from '../model.ts';
import type { CommandPayloads } from './types.ts';
import { type Ctx, fail, trackIndex, trackName, insertTrackByKind, withTracks, compactMagnetic } from './util.ts';

type H<K extends keyof CommandPayloads> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;
const KINDS: TrackKind[] = ['video', 'audio', 'text', 'overlay', 'adjustment'];

export const trackAdd: H<'track.add'> = (p, pl, ctx) => {
  if (!KINDS.includes(pl.kind)) fail(`track.add: kind must be ${KINDS.join('|')}`);
  const id = pl.id ?? ctx.newId();
  if (p.tracks.some((t) => t.id === id)) fail(`track exists: ${id}`);
  const tr: Track = { ...(pl.props ?? {}), id, kind: pl.kind, name: pl.name ?? trackName(pl.kind, p), clips: [] };
  ctx.created.push(id); ctx.changed.add(id);
  let tracks: Track[];
  if (pl.index !== undefined) {
    if (!(pl.index >= 0 && pl.index <= p.tracks.length)) fail('track.add: index out of range');
    tracks = p.tracks.slice(); tracks.splice(pl.index, 0, tr);
  } else tracks = insertTrackByKind(p.tracks, tr);
  return withTracks(p, tracks);
};

export const trackRemove: H<'track.remove'> = (p, pl, ctx) => {
  const i = trackIndex(p, pl.id);
  const t = p.tracks[i];
  if (t.locked) fail(`track "${t.name}" is locked`);
  ctx.changed.add(t.id); t.clips.forEach((c) => ctx.changed.add(c.id));
  return withTracks(p, p.tracks.filter((_, j) => j !== i));
};

export const trackUpdate: H<'track.update'> = (p, pl, ctx) => {
  const i = trackIndex(p, pl.id);
  const patch = { ...pl.patch } as Record<string, unknown>;
  delete patch.id; delete patch.clips; delete patch.kind;
  const tracks = p.tracks.slice();
  tracks[i] = { ...tracks[i], ...patch } as Track;
  ctx.changed.add(pl.id);
  let out = withTracks(p, tracks);
  if (pl.patch.magnetic && !p.tracks[i].magnetic) out = compactMagnetic(out, i, ctx);
  return out;
};

export const trackReorder: H<'track.reorder'> = (p, pl, ctx) => {
  if (pl.order) {
    const ids = new Set(pl.order);
    if (ids.size !== p.tracks.length || !p.tracks.every((t) => ids.has(t.id))) fail('track.reorder: order must list every track id once');
    p.tracks.forEach((t) => ctx.changed.add(t.id));
    return withTracks(p, pl.order.map((id) => p.tracks.find((t) => t.id === id)!));
  }
  if (!pl.id || pl.index === undefined) fail('track.reorder: give {id, index} or {order}');
  const i = trackIndex(p, pl.id);
  if (!(pl.index >= 0 && pl.index < p.tracks.length)) fail('track.reorder: index out of range');
  const tracks = p.tracks.slice();
  const [t] = tracks.splice(i, 1);
  tracks.splice(pl.index, 0, t);
  ctx.changed.add(pl.id);
  return withTracks(p, tracks);
};
