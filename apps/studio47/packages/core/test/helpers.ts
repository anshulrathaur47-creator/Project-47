import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProject, sequentialIds, applyCommand, applyCommands, migrateProject, type Command, type Project, type Clip, type MediaClip } from '../src/index.ts';

export const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), '../../../fixtures');
export function loadFixture(): Project { return migrateProject(JSON.parse(readFileSync(join(FIXTURES, 'project.fixture.json'), 'utf-8'))); }

export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

/** Empty project with a video track 'V', overlay 'O', text 'T', audio 'A' and assets vid (10 s), aud (30 s), img. */
export function baseProject(): Project {
  const ids = sequentialIds('b');
  let p = createProject({ name: 'test', withTracks: false, now: 0, id: 'P', newId: ids });
  const cmds: Command[] = [
    { type: 'track.add', label: '', payload: { kind: 'video', id: 'V', name: 'V' } },
    { type: 'track.add', label: '', payload: { kind: 'overlay', id: 'O', name: 'O' } },
    { type: 'track.add', label: '', payload: { kind: 'text', id: 'T', name: 'T' } },
    { type: 'track.add', label: '', payload: { kind: 'audio', id: 'A', name: 'A' } },
    { type: 'asset.add', label: '', payload: { asset: { id: 'vid', kind: 'video', name: 'v.mp4', uri: { scheme: 'file', path: '/v.mp4' }, duration: 10, fps: 30, hasAudio: true } } },
    { type: 'asset.add', label: '', payload: { asset: { id: 'aud', kind: 'audio', name: 'a.wav', uri: { scheme: 'file', path: '/a.wav' }, duration: 30 } } },
    { type: 'asset.add', label: '', payload: { asset: { id: 'img', kind: 'image', name: 'i.png', uri: { scheme: 'file', path: '/i.png' } } } },
  ];
  const r = applyCommands(p, cmds, { now: 0, newId: ids });
  if (!r.result.ok) throw new Error(r.result.error);
  p = r.project;
  return p;
}

let n = 0;
/** Apply and assert success; also checks the input was not mutated (input is deep-frozen). */
export function ok(p: Project, type: string, payload: unknown): Project {
  deepFreeze(p);
  const r = applyCommand(p, { type, payload, label: type }, { now: 1, newId: () => `n${(++n).toString().padStart(4, '0')}` });
  if (!r.result.ok) throw new Error(`${type} failed: ${r.result.error}`);
  return r.project;
}
export function bad(p: Project, type: string, payload: unknown): string {
  const r = applyCommand(p, { type, payload, label: type }, { now: 1 });
  if (r.result.ok) throw new Error(`${type} unexpectedly succeeded`);
  if (r.project !== p) throw new Error('failed command changed the project');
  return r.result.error ?? '';
}
export function clip<C extends Clip = Clip>(p: Project, id: string): C {
  for (const t of p.tracks) for (const c of t.clips) if (c.id === id) return c as C;
  throw new Error(`no clip ${id}`);
}
export const media = (p: Project, id: string) => clip<MediaClip>(p, id);
export function trackClips(p: Project, trackId: string): Clip[] { return p.tracks.find((t) => t.id === trackId)!.clips; }
/** Invariant: clips on each track are sorted and never overlap. */
export function assertNoOverlap(p: Project): void {
  for (const t of p.tracks) for (let i = 1; i < t.clips.length; i++) {
    const a = t.clips[i - 1], b = t.clips[i];
    if (b.start < a.start) throw new Error(`track ${t.id} not sorted`);
    if (a.start + a.duration > b.start + 1e-6) throw new Error(`overlap on ${t.id}: ${a.id} ${a.start}+${a.duration} vs ${b.id} ${b.start}`);
  }
}
/** Source time at timeline t for a media clip (non-frozen). */
export function srcAt(c: MediaClip, t: number): number {
  const local = t - c.start;
  return c.reverse ? c.in + (c.duration - local) * c.speed : c.in + local * c.speed;
}
