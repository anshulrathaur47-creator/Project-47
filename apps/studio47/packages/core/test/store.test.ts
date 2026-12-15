import { describe, it, expect } from 'vitest';
import { createEditorStore, sequentialIds, cmd, type Command, type Project } from '../src/index.ts';
import { baseProject, clip, trackClips } from './helpers.ts';

const addClip = (id: string, start: number, duration = 2): Command =>
  cmd('clip.add', { clip: { id, type: 'media', assetId: 'vid', duration }, trackId: 'V', start });

function mkStore(clockStart = 1000) {
  let now = clockStart;
  const s = createEditorStore(baseProject(), { clock: () => now, newId: sequentialIds('s') });
  return { s, tick: (ms: number) => { now += ms; } };
}

describe('EditorStore', () => {
  it('dispatch, undo restores a deep-equal (identical) project, redo re-applies', () => {
    const { s } = mkStore();
    const p0 = s.get();
    const snap = structuredClone(p0);
    expect(s.dispatch(addClip('a', 0)).ok).toBe(true);
    expect(s.dispatch([addClip('b', 2), cmd('clip.split', { at: 1 })]).ok).toBe(true);
    const p2 = s.get();
    expect(s.history().past).toHaveLength(2);
    s.undo(); s.undo();
    expect(s.get()).toBe(p0);
    expect(s.get()).toEqual(snap);
    expect(s.canUndo()).toBe(false);
    s.redo(); s.redo();
    expect(s.get()).toBe(p2);
    expect(s.canRedo()).toBe(false);
  });
  it('array dispatch is atomic (all-or-nothing) and failures leave history alone', () => {
    const { s } = mkStore();
    const p0 = s.get();
    const r = s.dispatch([addClip('a', 0), cmd('clip.remove', { ids: ['ghost'] })]);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/ghost/);
    expect(s.get()).toBe(p0);
    expect(s.canUndo()).toBe(false);
    expect(s.store.getState().lastResult?.ok).toBe(false);
  });
  it('a new dispatch clears the redo stack; labels are kept', () => {
    const { s } = mkStore();
    s.dispatch(addClip('a', 0));
    s.dispatch(addClip('b', 3), { label: 'B add' });
    s.undo();
    expect(s.history().future.map((e) => e.label)).toEqual(['B add']);
    s.dispatch(addClip('c', 5));
    expect(s.canRedo()).toBe(false);
    expect(s.history().past.map((e) => e.label)).toEqual(['Clip add kiya', 'Clip add kiya']);
  });
  it('batch ids merge consecutive dispatches into one undo step', () => {
    const { s } = mkStore();
    s.dispatch(addClip('a', 0));
    const before = s.get();
    s.dispatch(addClip('b', 3), { batchId: 'turn1' });
    s.dispatch(addClip('c', 6), { batchId: 'turn1' });
    expect(s.history().past).toHaveLength(2);
    expect(s.batches()).toEqual(['turn1']);
    s.undoBatch('turn1');
    expect(s.get()).toBe(before);
  });
  it('undoBatch reverts an older batch and replays later edits with the same ids', () => {
    const { s } = mkStore();
    s.dispatch(addClip('a', 0));
    s.dispatch([addClip('b', 3), cmd('marker.add', { t: 3, kind: 'note' })], { batchId: 'ai' });
    // later edit that creates ids through newId (split right half + an effect) and then references them
    s.dispatch(cmd('clip.split', { at: 1, ids: ['a'] }));
    const rightId = trackClips(s.get(), 'V').find((c) => c.start === 1)!.id;
    s.dispatch(cmd('effect.add', { clipId: rightId, effect: { effectId: 'grade' } }));
    const effId = clip(s.get(), rightId).effects[0].id;
    s.dispatch(cmd('effect.update', { clipId: rightId, id: effId, params: { exposure: 0.3 } }));
    s.undoBatch('ai');
    const p = s.get();
    expect(s.store.getState().lastResult?.ok).toBe(true);
    expect(trackClips(p, 'V').map((c) => c.id)).toEqual(['a', rightId]);
    expect(p.markers).toHaveLength(0);
    expect(clip(p, rightId).effects[0]).toMatchObject({ id: effId, params: { exposure: 0.3 } });
    expect(s.history().past).toHaveLength(4);
    expect(s.batches()).toEqual([]);
  });
  it('undoBatch also removes a batch split by other edits', () => {
    const { s } = mkStore();
    s.dispatch(addClip('a', 0), { batchId: 'x' });
    s.dispatch(cmd('marker.add', { t: 1, kind: 'beat', id: 'mk' }));
    s.dispatch(addClip('b', 5), { batchId: 'x' });
    s.undoBatch('x');
    expect(trackClips(s.get(), 'V')).toHaveLength(0);
    expect(s.get().markers.map((m) => m.id)).toEqual(['mk']);
  });
  it('undoBatch refuses when a later step depends on the batch', () => {
    const { s } = mkStore();
    s.dispatch(addClip('a', 0), { batchId: 'x' });
    s.dispatch(cmd('clip.trim', { id: 'a', edge: 'out', to: 1 }));
    const before = s.get();
    s.undoBatch('x');
    expect(s.get()).toBe(before);
    expect(s.store.getState().lastResult?.error).toMatch(/cannot undo batch x/);
  });
  it('coalesces rapid same-target edits (slider drag) within the window', () => {
    const { s, tick } = mkStore();
    s.dispatch(addClip('a', 0));
    const base = s.get();
    for (let i = 1; i <= 5; i++) { s.dispatch(cmd('param.set', { clipId: 'a', path: 'opacity', value: 1 - i / 10 }), { coalesce: true }); tick(100); }
    expect(s.history().past).toHaveLength(2);
    tick(2000);
    s.dispatch(cmd('param.set', { clipId: 'a', path: 'opacity', value: 0.1 }), { coalesce: true });
    expect(s.history().past).toHaveLength(3);
    s.dispatch(cmd('param.set', { clipId: 'a', path: 'transform.x', value: 0.2 }), { coalesce: true });
    expect(s.history().past).toHaveLength(4); // different path → different key
    s.undo(); s.undo(); s.undo();
    expect(s.get()).toBe(base);
  });
  it('subscribe, revision, skipHistory and replace', () => {
    const { s } = mkStore();
    const seen: Project[] = [];
    const off = s.subscribe((p) => seen.push(p));
    const r0 = s.revision();
    s.dispatch(addClip('a', 0));
    s.dispatch(cmd('analysis.set', { assetId: 'vid', analysis: { cuts: [1] } }), { skipHistory: true });
    expect(seen).toHaveLength(2);
    expect(s.revision()).toBe(r0 + 2);
    expect(s.history().past).toHaveLength(1);
    s.dispatch(cmd('clip.remove', { ids: ['nope'] }));
    expect(seen).toHaveLength(2);
    off();
    s.undo();
    expect(seen).toHaveLength(2);
    s.replace(baseProject());
    expect(s.canUndo()).toBe(false);
  });
  it('history limit drops the oldest steps', () => {
    const s = createEditorStore(baseProject(), { historyLimit: 3, newId: sequentialIds('h') });
    for (let i = 0; i < 6; i++) s.dispatch(cmd('marker.add', { t: i, kind: 'beat' }));
    expect(s.history().past).toHaveLength(3);
  });
});
