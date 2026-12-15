// Adversarial review tests: edge cases that exposed real bugs in the first WP01 implementation.
import { describe, it, expect } from 'vitest';
import {
  applyCommand, createEditorStore, evaluate, psf, psfDiff, sequentialIds, projectDuration,
  type Project, type MediaClip, type RenderLayer,
} from '../src/index.ts';
import { baseProject, ok, bad, media, trackClips, assertNoOverlap, clip } from './helpers.ts';

function magneticMain(): Project {
  let p = ok(baseProject(), 'track.update', { id: 'V', patch: { magnetic: true } });
  p = ok(p, 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', in: 0, duration: 4 }, trackId: 'V' });
  p = ok(p, 'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', in: 2, duration: 4 }, trackId: 'V' });
  return p;
}

describe('adversarial: clip.add', () => {
  it('freezeAt: 0 (freeze the first frame) is not clamped to the source length', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'f', type: 'media', assetId: 'vid', freezeAt: 0, duration: 15 }, trackId: 'V', start: 0 });
    expect(media(p, 'f').duration).toBe(15);
  });
});

describe('adversarial: magnetic tracks', () => {
  it('insertGap never leaves a gap on a magnetic track', () => {
    const p = magneticMain();
    const r = applyCommand(p, { type: 'insertGap', label: '', payload: { at: 2, duration: 1 } });
    expect(r.result.ok).toBe(true);
    const v = trackClips(r.project, 'V');
    let cursor = 0;
    for (const c of v) { expect(c.start).toBeCloseTo(cursor, 6); cursor = c.start + c.duration; }
    expect(projectDuration(r.project)).toBe(8);
  });
  it('linked clips that follow a magnetic compaction never overlap other clips', () => {
    let p = magneticMain();
    // audio 'x' [0,4) on A, audio 'y' [4,8) on A linked to b.
    p = ok(p, 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'aud', in: 0, duration: 4 }, trackId: 'A', start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'y', type: 'media', assetId: 'aud', in: 10, duration: 4 }, trackId: 'A', start: 4 });
    p = ok(p, 'clip.link', { ids: ['b', 'y'], linkId: 'L1' });
    const q = ok(p, 'clip.remove', { ids: ['a'] });
    assertNoOverlap(q);
    expect(clip(q, 'b').start).toBe(0);
    expect(clip(q, 'y').start).toBe(0); // followed its leader (on another audio track)
    expect(clip(q, 'x').start).toBe(0);
  });
});

describe('adversarial: clip.update allowTiming', () => {
  it('refuses a timing patch that would overlap another clip', () => {
    const p = ok(ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 4 }, trackId: 'V', start: 0 }),
      'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', duration: 4 }, trackId: 'V', start: 4 });
    expect(bad(p, 'clip.update', { id: 'a', patch: { duration: 6 }, allowTiming: true })).toMatch(/overlap/);
    const q = ok(p, 'clip.update', { id: 'a', patch: { duration: 3 }, allowTiming: true });
    expect(clip(q, 'a').duration).toBe(3);
  });
});

describe('adversarial: transitions', () => {
  it('back-to-back transitions on a short clip never overlap (each window fits)', () => {
    let p = baseProject();
    p = ok(p, 'clip.add', { clip: { id: 'A', type: 'media', assetId: 'vid', in: 0, duration: 1 }, trackId: 'V', start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'M', type: 'media', assetId: 'vid', in: 3, duration: 1 }, trackId: 'V', start: 1 });
    p = ok(p, 'clip.add', { clip: { id: 'B', type: 'media', assetId: 'vid', in: 6, duration: 1 }, trackId: 'V', start: 2 });
    p = ok(p, 'transition.set', { clipId: 'M', transition: { transitionId: 'whip', duration: 2 } });
    p = ok(p, 'transition.set', { clipId: 'B', transition: { transitionId: 'iris', duration: 2 } });
    // At 1.6 s we are past the A→M cut and approaching the M→B cut: the M→B transition must show.
    const g = evaluate(p, 1.6);
    const tr = g.layers.find((l) => l.kind === 'transition') as Extract<RenderLayer, { kind: 'transition' }> | undefined;
    expect(tr?.transitionId).toBe('iris');
    // And at 1.2 s the A→M one.
    const g2 = evaluate(p, 1.2);
    const tr2 = g2.layers.find((l) => l.kind === 'transition') as Extract<RenderLayer, { kind: 'transition' }>;
    expect(tr2.transitionId).toBe('whip');
  });
  it('evaluate tolerates NaN / negative / huge times', () => {
    const p = baseProject();
    expect(evaluate(p, Number.NaN).t).toBe(0);
    expect(evaluate(p, -5).t).toBe(0);
    expect(evaluate(p, 1e6).layers).toEqual([]);
  });
});

describe('adversarial: no-op range edits', () => {
  it('deleteRange / insertGap over empty space beyond the end do not create a new project object', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 4 }, trackId: 'V', start: 0 });
    const r = applyCommand(p, { type: 'deleteRange', label: '', payload: { start: 50, end: 60 } });
    expect(r.result.ok).toBe(true);
    expect(r.project).toBe(p);
    const s = createEditorStore(p, { newId: sequentialIds('z') });
    s.dispatch({ type: 'deleteRange', label: 'x', payload: { start: 50, end: 60 } });
    expect(s.canUndo()).toBe(false);
  });
});

describe('adversarial: psfDiff', () => {
  it('reports a clip that moved to another track at the same time', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 4 }, trackId: 'V', start: 0 });
    const q = ok(p, 'clip.move', { id: 'a', trackId: 'O' });
    expect(trackClips(q, 'O').map((c) => c.id)).toEqual(['a']);
    const d = psfDiff(p, q);
    expect(d).toMatch(/c:a/);
    expect(d).toMatch(/t:O/);
  });
  it('psf of an empty project is valid', () => {
    const s = psf(baseProject());
    expect(s.startsWith('PSF1')).toBe(true);
    expect(psfDiff(s, s)).toBe('');
  });
});

describe('adversarial: store', () => {
  it('undoBatch of a batch that is the latest step but also has an earlier entry reverts both', () => {
    let now = 0;
    const s = createEditorStore(baseProject(), { clock: () => now, newId: sequentialIds('q') });
    s.dispatch({ type: 'marker.add', label: 'm1', payload: { id: 'm1', t: 1, kind: 'note' } }, { batchId: 'b' });
    now = 5000;
    s.dispatch({ type: 'marker.add', label: 'm2', payload: { id: 'm2', t: 2, kind: 'note' } });
    s.dispatch({ type: 'marker.add', label: 'm3', payload: { id: 'm3', t: 3, kind: 'note' } }, { batchId: 'b' });
    s.undoBatch('b');
    expect(s.get().markers.map((m) => m.id)).toEqual(['m2']);
  });
  it('media srcTime after split + speed matches the original clip at every frame', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'm', type: 'media', assetId: 'vid', in: 1, speed: 1.5, duration: 4, reverse: true }, trackId: 'V', start: 0.5 });
    const q = ok(p, 'clip.split', { at: 2.1, ids: ['m'], newIds: ['r'] });
    for (let f = 15; f < 135; f++) {
      const a = evaluate(p, f / 30).layers[0] as Extract<RenderLayer, { kind: 'media' }>;
      const b = evaluate(q, f / 30).layers[0] as Extract<RenderLayer, { kind: 'media' }>;
      expect(b.srcTime).toBeCloseTo(a.srcTime, 6);
    }
    expect((media(q, 'r') as MediaClip).reverse).toBe(true);
  });
});

describe('adversarial: store skipHistory', () => {
  it('changes applied with skipHistory survive undo and redo', () => {
    const s = createEditorStore(baseProject(), { newId: sequentialIds('k') });
    s.dispatch({ type: 'clip.add', label: 'add', payload: { clip: { id: 'c1', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 0 } });
    s.dispatch({ type: 'analysis.set', label: 'an', payload: { assetId: 'vid', analysis: { bpm: 120 } } }, { skipHistory: true });
    s.undo();
    expect(s.get().analysis.vid?.bpm).toBe(120);
    expect(s.get().tracks.find((t) => t.id === 'V')!.clips).toEqual([]);
    s.redo();
    expect(s.get().analysis.vid?.bpm).toBe(120);
    expect(clip(s.get(), 'c1').duration).toBe(2);
  });
});

describe('adversarial: auto placement', () => {
  it('a clip that does not fit uses an existing compatible track before creating a new one', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 0 });
    const q = ok(ok(p, 'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 2 }), 'clip.duplicate', { id: 'a', newId: 'd' });
    expect(trackClips(q, 'O').map((c) => c.id)).toEqual(['d']);
    expect(q.tracks.length).toBe(p.tracks.length);
  });
});
