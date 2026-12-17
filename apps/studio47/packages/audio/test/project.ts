// Tiny project builder for mix tests (plain JSON, deterministic ids).
import { createProject, type Asset, type MediaClip, type Project, type Track } from '@s47/core';

export function makeProject(): Project {
  return createProject({ name: 'mix test', now: 0, id: 'p1', withTracks: false, newId: (() => { let n = 0; return () => `id${++n}`; })() });
}
export function addAsset(p: Project, id: string, duration: number, extra: Partial<Asset> = {}): Asset {
  const a: Asset = { id, kind: 'audio', name: `${id}.wav`, uri: { scheme: 'blob', path: id }, duration, hasAudio: true, fingerprint: id, ...extra };
  p.assets[id] = a;
  return a;
}
export function addTrack(p: Project, id: string, name: string, clips: Partial<MediaClip>[], extra: Partial<Track> = {}): Track {
  const t: Track = {
    id, kind: 'audio', name, ...extra,
    clips: clips.map((c, i) => ({ id: `${id}c${i}`, type: 'media', start: 0, duration: 1, in: 0, speed: 1, effects: [], assetId: '', ...c }) as MediaClip),
  };
  p.tracks.push(t);
  return t;
}
