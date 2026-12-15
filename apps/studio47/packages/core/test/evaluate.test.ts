import { describe, it, expect } from 'vitest';
import {
  evaluate, evaluateFrame, evaluateAudio, segmentGain, transitionCues, transitionWindow, projectDuration,
  type Project, type RenderLayer,
} from '../src/index.ts';
import { baseProject, ok, loadFixture } from './helpers.ts';

type MediaLayer = Extract<RenderLayer, { kind: 'media' }>;
type DrawLayer = Extract<RenderLayer, { kind: 'draw' }>;
type TransLayer = Extract<RenderLayer, { kind: 'transition' }>;

function twoWithTransition(): Project {
  let p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', in: 0, duration: 4 }, trackId: 'V', start: 0 });
  p = ok(p, 'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', in: 2, duration: 4 }, trackId: 'V', start: 4 });
  return ok(p, 'transition.set', { clipId: 'b', transition: { transitionId: 'whip', duration: 0.4, params: { dir: 'left' } } });
}

describe('evaluate: media timing', () => {
  it('srcTime = in + (t - start) * speed; reverse; freeze; clamp; images', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'm', type: 'media', assetId: 'vid', in: 1, speed: 2, duration: 3 }, trackId: 'V', start: 0 });
    expect((evaluate(p, 1).layers[0] as MediaLayer).srcTime).toBeCloseTo(3, 9);
    expect((evaluate(p, 2.5).layers[0] as MediaLayer).srcTime).toBeCloseTo(6, 9);
    const rev = ok(p, 'clip.setSpeed', { id: 'm', reverse: true });
    expect((evaluate(rev, 1).layers[0] as MediaLayer).srcTime).toBeCloseTo(5, 9);
    const fr = ok(p, 'clip.update', { id: 'm', patch: { freezeAt: 2.5 } });
    expect((evaluate(fr, 2).layers[0] as MediaLayer).srcTime).toBe(2.5);
    p = ok(p, 'asset.update', { id: 'vid', patch: { duration: 4 } });
    expect((evaluate(p, 2.9).layers[0] as MediaLayer).srcTime).toBeCloseTo(4 - 1 / 30, 9); // clamped to the last frame
    const im = ok(baseProject(), 'clip.add', { clip: { id: 'i', type: 'media', assetId: 'img', duration: 2 }, trackId: 'V', start: 0 });
    expect((evaluate(im, 1.5).layers[0] as MediaLayer).srcTime).toBe(0);
  });
  it('clips are active on [start, end) and t snaps to the frame', () => {
    const p = twoWithTransition();
    const g = evaluate(p, 1.01);
    expect(g.t).toBeCloseTo(30 / 30);
    expect(evaluate(p, 1.0)).toBe(g);                  // same frame → same cached graph
    expect(evaluate(p, 8).layers).toHaveLength(0);    // b ends at 8
    expect(evaluateFrame(p, 30)).toBe(g);
    expect(g.width).toBe(1080); expect(g.height).toBe(1920);
  });
});

describe('evaluate: transitions (centred on the cut, owned by the incoming clip)', () => {
  it('window and progress', () => {
    const p = twoWithTransition();
    expect(transitionWindow(p.tracks[0].clips[1])).toEqual([3.8, 4.2]);
    const before = evaluate(p, 3.7).layers;
    expect(before.map((l) => l.kind)).toEqual(['media']);
    expect((before[0] as MediaLayer).clipId).toBe('a');
    for (const [t, prog] of [[3.8, 0], [4.0, 0.5], [4.1, 0.75]] as const) {
      const ls = evaluate(p, t).layers;
      expect(ls).toHaveLength(1);
      const tr = ls[0] as TransLayer;
      expect(tr.kind).toBe('transition');
      expect(tr.transitionId).toBe('whip');
      expect(tr.progress).toBeCloseTo(prog, 6);
      expect(tr.params).toMatchObject({ dir: 'left', sfx: 'auto', duration: 0.4, clipId: 'b' });
      expect((tr.from[0] as MediaLayer).clipId).toBe('a');
      expect((tr.to[0] as MediaLayer).clipId).toBe('b');
      // handles: outgoing plays past its out point, incoming before its in point
      expect((tr.from[0] as MediaLayer).srcTime).toBeCloseTo(t, 6);
      expect((tr.to[0] as MediaLayer).srcTime).toBeCloseTo(2 + (t - 4), 6);
    }
    const after = evaluate(p, 4.2).layers;
    expect(after.map((l) => [l.kind, (l as MediaLayer).clipId])).toEqual([['media', 'b']]);
  });
  it('a transition with no outgoing clip transitions from empty', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 1 });
    p = ok(p, 'transition.set', { clipId: 'x', transition: { transitionId: 'iris', duration: 0.5 } });
    const tr = evaluate(p, 1).layers[0] as TransLayer;
    expect(tr.kind).toBe('transition');
    expect(tr.from).toEqual([]);
    expect(tr.progress).toBeCloseTo(0.5);
  });
  it('transition cues for the SFX mix', () => {
    const cues = transitionCues(twoWithTransition());
    expect(cues).toEqual([{ t: 3.8, clipId: 'b', transitionId: 'whip', duration: 0.4, sfx: 'auto' }]);
  });
});

describe('evaluate: layers, params and visibility', () => {
  function stack(): Project {
    let p = twoWithTransition();
    p = ok(p, 'clip.add', { clip: { id: 'el', type: 'element', elementId: 'handle-badge', duration: 8, props: { text: '@anshul_rathaur47', size: { kf: [{ t: 0, v: 10, ease: 'linear' }, { t: 2, v: 30, ease: 'linear' }] } } }, trackId: 'O', start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'tx', type: 'text', text: 'दिल दर्द', duration: 8, words: [{ w: 'दिल', t: 0, e: 1 }, { w: 'दर्द', t: 1, e: 2 }], keyWords: ['दिल'] }, trackId: 'T', start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'cc', type: 'captions', duration: 8, cues: [{ text: 'a', startMs: 0, endMs: 1000 }, { text: 'b', startMs: 1500, endMs: 2500 }] }, trackId: 'T', start: 8 });
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 8 }, trackId: 'A', start: 0 });
    p = ok(p, 'keyframe.add', { clipId: 'a', path: 'opacity', t: 0, v: 0 });
    p = ok(p, 'keyframe.add', { clipId: 'a', path: 'opacity', t: 2, v: 1 });
    p = ok(p, 'keyframe.add', { clipId: 'a', path: 'transform.scale', t: 2, v: 2, ease: 'easeIn' });
    return p;
  }
  it('draws bottom→top with resolved params; audio tracks draw nothing', () => {
    const p = stack();
    const ls = evaluate(p, 1).layers;
    expect(ls.map((l) => l.kind)).toEqual(['media', 'draw', 'draw']);
    const m = ls[0] as MediaLayer;
    expect(m.opacity).toBeCloseTo(0.5);
    expect(m.transform.scale).toBeCloseTo(1 + 1 * 0.125); // easeIn cubic at 0.5
    expect(m.blend).toBe('normal');
    const el = ls[1] as DrawLayer;
    expect(el).toMatchObject({ pluginKind: 'element', pluginId: 'handle-badge', clipId: 'el' });
    expect(el.props.size).toBeCloseTo(20);
    expect(el.props.text).toBe('@anshul_rathaur47');
    const tx = ls[2] as DrawLayer;
    expect(tx).toMatchObject({ pluginKind: 'text', pluginId: 'lyric-devanagari', localT: 1 });
    expect(tx.props).toMatchObject({ text: 'दिल दर्द', keyWords: ['दिल'], duration: 8 });
    const cap = evaluate(p, 9.6).layers.find((l) => l.kind === 'draw' && l.pluginKind === 'caption') as DrawLayer;
    expect(cap.props.cueIndex).toBe(1);
    expect((cap.props.cue as { text: string }).text).toBe('b');
    expect(cap.localT).toBeCloseTo(1.6);
  });
  it('hidden and solo tracks', () => {
    let p = stack();
    p = ok(p, 'track.update', { id: 'O', patch: { hidden: true } });
    expect(evaluate(p, 1).layers.map((l) => (l as MediaLayer).clipId)).toEqual(['a', 'tx']);
    p = ok(p, 'track.update', { id: 'T', patch: { solo: true } });
    expect(evaluate(p, 1).layers.map((l) => (l as DrawLayer).clipId)).toEqual(['tx']);
  });
  it('adjustment tracks emit adjustment layers with resolved effects', () => {
    let p = stack();
    p = ok(p, 'track.add', { kind: 'adjustment', id: 'ADJ' });
    p = ok(p, 'clip.add', { clip: { id: 'adj', type: 'element', elementId: 'adjustment', duration: 4 }, trackId: 'ADJ', start: 0 });
    p = ok(p, 'effect.add', { clipId: 'adj', effect: { id: 'g', effectId: 'grade', params: { exposure: { kf: [{ t: 0, v: 0, ease: 'linear' }, { t: 4, v: 1, ease: 'linear' }] } } } });
    p = ok(p, 'effect.add', { clipId: 'adj', effect: { id: 'off', effectId: 'blur', enabled: false } });
    const ls = evaluate(p, 2).layers;
    expect(ls.map((l) => l.kind)).toEqual(['media', 'draw', 'adjustment', 'draw']);
    const adj = ls[2] as Extract<RenderLayer, { kind: 'adjustment' }>;
    expect(adj.effects).toHaveLength(1);
    expect(adj.effects[0].params.exposure).toBeCloseTo(0.5);
  });
  it('is deterministic: same project + frame → same result, independent of object identity', () => {
    const p = loadFixture();
    const dur = projectDuration(p);
    const a: string[] = [], b: string[] = [];
    const clone = structuredClone(p);
    for (let f = 0; f < dur * 30; f += 7) { a.push(JSON.stringify(evaluateFrame(p, f))); b.push(JSON.stringify(evaluateFrame(clone, f))); }
    expect(a).toEqual(b);
    expect(evaluateFrame(p, 147)).toBe(evaluateFrame(p, 147));
  });
  it('fixture: every frame evaluates and transitions appear on the main track', () => {
    const p = loadFixture();
    let transitions = 0;
    for (let f = 0; f < projectDuration(p) * 30; f++) {
      const g = evaluateFrame(p, f);
      transitions += g.layers.filter((l) => l.kind === 'transition').length;
      for (const l of g.layers) if (l.kind === 'media') expect(l.srcTime).toBeGreaterThanOrEqual(0);
    }
    expect(transitions).toBeGreaterThan(20);
  });
});

describe('evaluateAudio', () => {
  it('lists audible segments with gains, fades and solo/mute', () => {
    let p = twoWithTransition();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', in: 3, duration: 8, fadeIn: 1, fadeOut: 2 }, trackId: 'A', start: 0 });
    p = ok(p, 'keyframe.add', { clipId: 'au', path: 'gainDb', t: 4, v: -20 });
    p = ok(p, 'track.update', { id: 'A', patch: { gainDb: -6 } });
    const segs = evaluateAudio(p);
    expect(segs.map((s) => s.clipId)).toEqual(['a', 'au', 'b']);
    const au = segs[1];
    expect(au).toMatchObject({ assetId: 'aud', trackId: 'A', start: 0, srcIn: 3, duration: 8, speed: 1, reverse: false, trackGainDb: -6, fadeIn: 1, fadeOut: 2 });
    expect(segs[2].crossfadeIn).toBe(0.4);
    expect(segmentGain(au, 0.5)).toBeCloseTo(0.5 * Math.pow(10, (-2.5 - 6) / 20), 6); // fade-in half, gain kf -2.5 dB at t=0.5
    expect(segmentGain(au, 7)).toBeCloseTo(0.5 * Math.pow(10, (-20 - 6) / 20), 6);
    expect(segmentGain(au, 9)).toBe(0);
    const muted = ok(p, 'track.update', { id: 'V', patch: { muted: true } });
    expect(evaluateAudio(muted).map((s) => s.clipId)).toEqual(['au']);
    const solo = ok(p, 'track.update', { id: 'V', patch: { solo: true } });
    expect(evaluateAudio(solo).map((s) => s.clipId)).toEqual(['a', 'b']);
    const noAudio = ok(p, 'asset.update', { id: 'vid', patch: { hasAudio: false } });
    expect(evaluateAudio(noAudio).map((s) => s.clipId)).toEqual(['au']);
  });
});
