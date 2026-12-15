import { describe, it, expect, afterAll } from 'vitest';
import {
  COMMAND_TYPES, commandTypeList, applyCommand, applyCommands, createProject, cmd, isCommandType, resolveParam,
  projectDuration, type Project, type MediaClip, type TextClip, type CaptionClip, type ElementClip, type S47Command,
} from '../src/index.ts';
import { baseProject, ok as okRaw, bad as badRaw, clip, media, trackClips, assertNoOverlap, srcAt, deepFreeze } from './helpers.ts';

// Every command type exercised here is recorded; the last test checks the catalogue is fully covered.
const tested = new Set<string>();
const ok = (p: Project, type: string, payload: unknown) => { tested.add(type); const out = okRaw(p, type, payload); assertNoOverlap(out); return out; };
const bad = (p: Project, type: string, payload: unknown) => { tested.add(type); return badRaw(p, type, payload); };

/** Base project + one media clip `m` on V: vid in=1, speed=2, 0..3 s (source 1..7). */
function withMedia(extra: Partial<MediaClip> = {}): Project {
  return ok(baseProject(), 'clip.add', { clip: { id: 'm', type: 'media', assetId: 'vid', in: 1, speed: 2, duration: 3, ...extra }, trackId: 'V', start: 0 });
}
/** Two touching clips a [0,4) in=0 and b [4,8) in=2 on V. */
function twoClips(): Project {
  let p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', in: 0, duration: 4 }, trackId: 'V', start: 0 });
  p = ok(p, 'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', in: 2, duration: 4 }, trackId: 'V', start: 4 });
  return p;
}
const words3 = [{ w: 'a', t: 0, e: 1 }, { w: 'b', t: 1, e: 2 }, { w: 'c', t: 2, e: 3 }];

describe('catalogue', () => {
  it('COMMAND_TYPES documents every command', () => {
    for (const k of commandTypeList) {
      const info = COMMAND_TYPES[k];
      expect(info.doc.length, k).toBeGreaterThan(5);
      expect(typeof info.payload).toBe('object');
      expect(isCommandType(k)).toBe(true);
    }
    expect(isCommandType('nope')).toBe(false);
    const c: S47Command = cmd('clip.split', { at: 1 });
    expect(c.label).toBe('Split');
  });
  it('rejects unknown commands and bad payloads without changing the project', () => {
    const p = baseProject();
    expect(applyCommand(p, { type: 'x.y', payload: {}, label: '' }).result.error).toMatch(/unknown command/);
    expect(applyCommand(p, { type: 'clip.add', payload: null, label: '' }).result.ok).toBe(false);
  });
  it('applyCommands is atomic', () => {
    const p = deepFreeze(baseProject());
    const r = applyCommands(p, [
      { type: 'marker.add', payload: { t: 1, kind: 'beat' }, label: '' },
      { type: 'clip.remove', payload: { ids: ['missing'] }, label: '' },
    ]);
    expect(r.result.ok).toBe(false);
    expect(r.project).toBe(p);
    expect(r.result.error).toMatch(/command 2\/2/);
  });
});

describe('project / asset / analysis', () => {
  it('project.create gives house defaults', () => {
    const p = ok(baseProject(), 'project.create', { name: 'Naya', id: 'NP' });
    expect(p.id).toBe('NP');
    expect(p.format).toEqual({ width: 1080, height: 1920, fps: 30, aspect: '9:16' });
    expect(p.defaults.handle).toBe('@anshul_rathaur47');
    expect(p.tracks.map((t) => t.kind)).toEqual(['video', 'overlay', 'text', 'audio']);
    expect(p.tracks[0].magnetic).toBe(true);
  });
  it('project.setFormat updates the export size too', () => {
    const p = ok(baseProject(), 'project.setFormat', { aspect: '16:9', fps: 25 });
    expect(p.format).toEqual({ width: 1920, height: 1080, fps: 25, aspect: '16:9' });
    expect(p.defaults.export.width).toBe(1920);
    expect(bad(p, 'project.setFormat', { width: -1 })).toMatch(/> 0/);
  });
  it('project.setDefaults deep-merges and syncs the brand handle', () => {
    const p = ok(baseProject(), 'project.setDefaults', { patch: { safeZone: { top: 300 }, handle: '@x', export: { videoBitrate: 8e6 } } });
    expect(p.defaults.safeZone).toEqual({ top: 300, bottom: 420, right: 130 });
    expect(p.defaults.export.maxBitrate).toBe(14_000_000);
    expect(p.defaults.export.videoBitrate).toBe(8e6);
    expect(p.brand.handle).toBe('@x');
  });
  it('project.setBrand / setName / bumpVersion', () => {
    let p = ok(baseProject(), 'project.setBrand', { patch: { colors: ['#000000'] } });
    expect(p.brand.colors).toEqual(['#000000']);
    expect(p.brand.handle).toBe('@anshul_rathaur47');
    p = ok(p, 'project.setName', { name: '  Toba  ' });
    expect(p.name).toBe('Toba');
    expect(bad(p, 'project.setName', { name: ' ' })).toMatch(/name/);
    p = ok(p, 'project.bumpVersion', {});
    expect(p.version).toBe(1);
    expect(ok(p, 'project.bumpVersion', { set: 7 }).version).toBe(7);
  });
  it('asset.add / update / remove (with clips and analysis)', () => {
    let p = withMedia();
    expect(bad(p, 'asset.add', { asset: { kind: 'bogus', name: 'x', uri: { scheme: 'file', path: 'x' } } })).toMatch(/kind/);
    expect(bad(p, 'asset.add', { asset: { id: 'vid', kind: 'video', name: 'x', uri: { scheme: 'file', path: 'x' } } })).toMatch(/exists/);
    p = ok(p, 'asset.add', { asset: { id: 'n1', kind: 'audio', name: 'n.wav', uri: { scheme: 'opfs', path: 'n.wav' }, duration: 2 } });
    expect(p.assets.n1.fingerprint).toBe('n.wav:2');
    p = ok(p, 'asset.update', { id: 'n1', patch: { duration: 3, id: 'evil' } as never });
    expect(p.assets.n1.duration).toBe(3);
    expect(p.assets.n1.id).toBe('n1');
    p = ok(p, 'analysis.set', { assetId: 'vid', analysis: { cuts: [1] } });
    p = ok(p, 'asset.remove', { id: 'vid' });
    expect(p.assets.vid).toBeUndefined();
    expect(p.analysis.vid).toBeUndefined();
    expect(trackClips(p, 'V')).toHaveLength(0);
    expect(bad(p, 'asset.remove', { id: 'vid' })).toMatch(/not found/);
  });
  it('asset.remove keeping clips warns', () => {
    const r = applyCommand(withMedia(), { type: 'asset.remove', payload: { id: 'vid', removeClips: false }, label: '' });
    expect(r.result.ok).toBe(true);
    expect(r.result.warnings?.[0]).toMatch(/missing media/);
    expect(trackClips(r.project, 'V')).toHaveLength(1);
  });
  it('analysis.set merges, replace drops old fields', () => {
    let p = ok(baseProject(), 'analysis.set', { assetId: 'aud', analysis: { beats: [0.5, 1], bpm: 120 } });
    p = ok(p, 'analysis.set', { assetId: 'aud', analysis: { silences: [[1, 2]] } });
    expect(p.analysis.aud).toEqual({ beats: [0.5, 1], bpm: 120, silences: [[1, 2]] });
    p = ok(p, 'analysis.set', { assetId: 'aud', analysis: { lang: 'hi' }, replace: true });
    expect(p.analysis.aud).toEqual({ lang: 'hi' });
    expect(bad(p, 'analysis.set', { assetId: 'zzz', analysis: {} })).toMatch(/not found/);
  });
});

describe('tracks', () => {
  it('track.add places by kind or index', () => {
    let p = ok(baseProject(), 'track.add', { kind: 'adjustment', id: 'ADJ' });
    expect(p.tracks.map((t) => t.id)).toEqual(['V', 'O', 'ADJ', 'T', 'A']);
    p = ok(p, 'track.add', { kind: 'video', id: 'V0', index: 0, props: { magnetic: true } });
    expect(p.tracks[0]).toMatchObject({ id: 'V0', magnetic: true, name: 'Video 2' });
    expect(bad(p, 'track.add', { kind: 'nope' })).toMatch(/kind/);
  });
  it('track.update / reorder / remove', () => {
    let p = ok(baseProject(), 'track.update', { id: 'O', patch: { hidden: true, gainDb: -3 } });
    expect(p.tracks[1]).toMatchObject({ hidden: true, gainDb: -3 });
    p = ok(p, 'track.reorder', { id: 'T', index: 0 });
    expect(p.tracks.map((t) => t.id)).toEqual(['T', 'V', 'O', 'A']);
    p = ok(p, 'track.reorder', { order: ['V', 'O', 'T', 'A'] });
    expect(p.tracks.map((t) => t.id)).toEqual(['V', 'O', 'T', 'A']);
    expect(bad(p, 'track.reorder', { order: ['V'] })).toMatch(/every track/);
    p = ok(p, 'track.remove', { id: 'O' });
    expect(p.tracks.map((t) => t.id)).toEqual(['V', 'T', 'A']);
    p = ok(p, 'track.update', { id: 'T', patch: { locked: true } });
    expect(bad(p, 'track.remove', { id: 'T' })).toMatch(/locked/);
  });
  it('turning a track magnetic packs it', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 3 });
    p = ok(p, 'track.update', { id: 'V', patch: { magnetic: true } });
    expect(clip(p, 'x').start).toBe(0);
  });
});

describe('clip.add', () => {
  it('fills media defaults and auto-picks a compatible track', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud' } });
    const c = media(p, 'au');
    expect(trackClips(p, 'A').map((x) => x.id)).toEqual(['au']);
    expect(c).toMatchObject({ in: 0, speed: 1, duration: 30, start: 0, effects: [] });
    const q = ok(p, 'clip.add', { clip: { id: 'im', type: 'media', assetId: 'img' } });
    expect(media(q, 'im').duration).toBe(5);
    expect(trackClips(q, 'V')[0].id).toBe('im');
  });
  it('default start = end of the track; text/captions/element/scene placement', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'v1', type: 'media', assetId: 'vid', duration: 2 } });
    p = ok(p, 'clip.add', { clip: { id: 'v2', type: 'media', assetId: 'vid', duration: 2 } });
    expect(clip(p, 'v2').start).toBe(2);
    p = ok(p, 'clip.add', { clip: { id: 't1', type: 'text', text: 'दिल', duration: 2 }, start: 1 });
    expect(clip<TextClip>(p, 't1').styleId).toBe('lyric-devanagari');
    expect(trackClips(p, 'T')[0].id).toBe('t1');
    p = ok(p, 'clip.add', { clip: { id: 'c1', type: 'captions', cues: [{ text: 'b', startMs: 500, endMs: 900 }, { text: 'a', startMs: 0, endMs: 400 }], duration: 1 }, start: 5 });
    expect(clip<CaptionClip>(p, 'c1').cues[0].text).toBe('a');
    expect(clip<CaptionClip>(p, 'c1').mode).toBe('word');
    p = ok(p, 'clip.add', { clip: { id: 'e1', type: 'element', elementId: 'handle-badge', duration: 4 }, start: 0 });
    expect(trackClips(p, 'O')[0].id).toBe('e1');
    p = ok(p, 'clip.add', { clip: { id: 's1', type: 'scene', sceneId: 'cube', duration: 1 }, start: 4 });
    expect(trackClips(p, 'V').map((c) => c.id)).toEqual(['v1', 'v2', 's1']);
  });
  it('validates input', () => {
    const p = baseProject();
    expect(bad(p, 'clip.add', { clip: { type: 'media', assetId: 'zzz' } })).toMatch(/asset not found/);
    expect(bad(p, 'clip.add', { clip: { type: 'media', assetId: 'vid', speed: 20 } })).toMatch(/speed/);
    expect(bad(p, 'clip.add', { clip: { type: 'text', duration: 1 } })).toMatch(/text/);
    expect(bad(p, 'clip.add', { clip: { type: 'text', text: 'x', duration: 0 } })).toMatch(/duration/);
    expect(bad(p, 'clip.add', { clip: { type: 'blob', duration: 1 } })).toMatch(/type/);
    expect(bad(p, 'clip.add', { clip: { type: 'media', assetId: 'aud', duration: 1 }, trackId: 'V' })).toMatch(/cannot go on/);
  });
  it('clamps media duration to the source', () => {
    const r = applyCommand(baseProject(), { type: 'clip.add', label: '', payload: { clip: { id: 'z', type: 'media', assetId: 'vid', in: 8, duration: 5 } } });
    expect(media(r.project, 'z').duration).toBe(2);
    expect(r.result.warnings?.[0]).toMatch(/clamped/);
  });
  it('collision modes: auto, strict, overwrite, insert', () => {
    const p = twoClips();
    // auto: busy → another (new) track
    const auto = ok(p, 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'vid', duration: 2 }, start: 1 });
    expect(trackClips(auto, 'V').map((c) => c.id)).toEqual(['a', 'b']);
    expect(auto.tracks.find((t) => t.clips.some((c) => c.id === 'x'))!.kind).toBe('overlay');
    expect(bad(p, 'clip.add', { clip: { type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 1, mode: 'strict' })).toMatch(/no room/);
    // overwrite: cut 3..5 out of a and b
    const ow = ok(p, 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 3, mode: 'overwrite' });
    expect(trackClips(ow, 'V').map((c) => [c.id, c.start, c.duration])).toEqual([['a', 0, 3], ['x', 3, 2], ['b', 5, 3]]);
    expect(media(ow, 'b').in).toBe(3);
    // insert: split a at 1, push everything right by 2
    const ins = ok(p, 'clip.add', { clip: { id: 'x', type: 'media', assetId: 'vid', duration: 2 }, trackId: 'V', start: 1, mode: 'insert' });
    const v = trackClips(ins, 'V');
    expect(v.map((c) => [c.start, c.duration])).toEqual([[0, 1], [1, 2], [3, 3], [6, 4]]);
    expect(projectDuration(ins)).toBe(10);
  });
  it('magnetic tracks insert and stay packed', () => {
    let p = createProject({ now: 0, newId: (() => { let i = 0; return () => `q${i++}`; })() });
    p = ok(p, 'asset.add', { asset: { id: 'vid', kind: 'video', name: 'v', uri: { scheme: 'file', path: 'v' }, duration: 10 } });
    p = ok(p, 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 2 }, start: 5 });
    expect(clip(p, 'a').start).toBe(0);
    p = ok(p, 'clip.add', { clip: { id: 'b', type: 'media', assetId: 'vid', duration: 3 } });
    p = ok(p, 'clip.add', { clip: { id: 'c', type: 'media', assetId: 'vid', duration: 1 }, start: 0 });
    expect(p.tracks[0].clips.map((c) => [c.id, c.start])).toEqual([['c', 0], ['a', 1], ['b', 3]]);
  });
});

describe('clip.split', () => {
  it('splits media in-points with speed (content continuity)', () => {
    const p = withMedia();
    const s = ok(p, 'clip.split', { at: 1, newIds: ['r'] });
    const L = media(s, 'm'), R = media(s, 'r');
    expect([L.start, L.duration, L.in]).toEqual([0, 1, 1]);
    expect([R.start, R.duration, R.in]).toEqual([1, 2, 3]);
    const orig = media(p, 'm');
    for (const t of [0.2, 0.9, 1.0, 2.5]) expect(srcAt(t < 1 ? L : R, t)).toBeCloseTo(srcAt(orig, t), 9);
    // durations add up, end unchanged
    expect(L.duration + R.duration).toBe(orig.duration);
  });
  it('splits reversed media correctly', () => {
    const p = withMedia({ reverse: true });
    const s = ok(p, 'clip.split', { at: 1, newIds: ['r'] });
    const orig = media(p, 'm');
    for (const t of [0.1, 0.5, 1.2, 2.9]) expect(srcAt(t < 1 ? media(s, 'm') : media(s, 'r'), t)).toBeCloseTo(srcAt(orig, t), 9);
  });
  it('keeps fades and the transition on the outer edges and re-bases keyframes', () => {
    let p = withMedia({ fadeIn: 0.5, fadeOut: 0.5 });
    p = ok(p, 'transition.set', { clipId: 'm', transition: { transitionId: 'whip' } });
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'opacity', t: 0, v: 0 });
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'opacity', t: 2, v: 1 });
    const s = ok(p, 'clip.split', { at: 1, newIds: ['r'] });
    const L = media(s, 'm'), R = media(s, 'r');
    expect(L.fadeIn).toBe(0.5); expect(L.fadeOut).toBeUndefined(); expect(L.transitionIn?.transitionId).toBe('whip');
    expect(R.fadeIn).toBeUndefined(); expect(R.fadeOut).toBe(0.5); expect(R.transitionIn).toBeUndefined();
    expect(resolveParam(L.opacity!, 0.5)).toBeCloseTo(0.25);
    expect(resolveParam(R.opacity!, 0.5)).toBeCloseTo(0.75); // t=1.5 in the original
  });
  it('divides text words and caption cues', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 't', type: 'text', text: 'a b c', words: words3, duration: 3 }, start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'cc', type: 'captions', duration: 2, cues: [{ text: 'x', startMs: 0, endMs: 1000 }, { text: 'y', startMs: 1000, endMs: 2000 }] }, trackId: 'O', start: 0 });
    const s = ok(p, 'clip.split', { at: 1.5, newIds: ['cc2', 't2'] /* track order: O (captions) is below T */ });
    expect(clip<TextClip>(s, 't').words).toEqual([{ w: 'a', t: 0, e: 1 }, { w: 'b', t: 1, e: 1.5 }]);
    expect(clip<TextClip>(s, 't').text).toBe('a b');
    expect(clip<TextClip>(s, 't2').words).toEqual([{ w: 'b', t: 0, e: 0.5 }, { w: 'c', t: 0.5, e: 1.5 }]);
    expect(clip<TextClip>(s, 't2').text).toBe('b c');
    expect(clip<CaptionClip>(s, 'cc').cues).toEqual([{ text: 'x', startMs: 0, endMs: 1000 }, { text: 'y', startMs: 1000, endMs: 1500 }]);
    expect(clip<CaptionClip>(s, 'cc2').cues).toEqual([{ text: 'y', startMs: 0, endMs: 500 }]);
  });
  it('splits every crossing clip when ids are omitted, and linked clips together with a new link', () => {
    let p = withMedia();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 3 }, start: 0 });
    p = ok(p, 'clip.link', { ids: ['m', 'au'], linkId: 'L1' });
    const s = ok(p, 'clip.split', { at: 2, ids: ['m'], newIds: ['mR', 'auR'] });
    expect(clip(s, 'auR').start).toBe(2);
    expect(clip(s, 'mR').link).toBe(clip(s, 'auR').link);
    expect(clip(s, 'mR').link).not.toBe('L1');
    const all = ok(p, 'clip.split', { at: 1 });
    expect(all.tracks.reduce((n, t) => n + t.clips.length, 0)).toBe(4);
    expect(bad(p, 'clip.split', { at: 5, ids: ['m'] })).toMatch(/does not cross/);
    expect(bad(p, 'clip.split', { at: 50 })).toMatch(/nothing to split/);
  });
});

describe('clip.trim', () => {
  it('normal: clamps at neighbours and source', () => {
    const p = twoClips();
    let q = ok(p, 'clip.trim', { id: 'a', edge: 'out', to: 3 });
    expect(clip(q, 'a').duration).toBe(3);
    expect(clip(q, 'b').start).toBe(4);
    q = ok(q, 'clip.trim', { id: 'a', edge: 'out', delta: 5 }); // blocked by b
    expect(clip(q, 'a').duration).toBe(4);
    q = ok(p, 'clip.trim', { id: 'b', edge: 'in', to: 5 });
    expect([clip(q, 'b').start, clip(q, 'b').duration, media(q, 'b').in]).toEqual([5, 3, 3]);
    q = ok(q, 'clip.trim', { id: 'b', edge: 'in', to: 0 }); // limited by a's end (4) and source (in=0 → start 3)
    expect([clip(q, 'b').start, media(q, 'b').in]).toEqual([4, 2]);
    q = ok(p, 'clip.trim', { id: 'b', edge: 'out', to: 100 }); // source: in 2 + 8 → end 12
    expect(clip(q, 'b').duration).toBe(8);
    q = ok(p, 'clip.trim', { id: 'a', edge: 'out', to: -5 }); // at least one frame
    expect(clip(q, 'a').duration).toBeCloseTo(1 / 30, 6);
    expect(bad(p, 'clip.trim', { id: 'a', edge: 'mid', to: 1 })).toMatch(/edge/);
    expect(bad(p, 'clip.trim', { id: 'a', edge: 'out' })).toMatch(/to/);
  });
  it('ripple: later clips follow; in-edge keeps the start', () => {
    const p = twoClips();
    let q = ok(p, 'clip.trim', { id: 'a', edge: 'out', to: 3, mode: 'ripple' });
    expect([clip(q, 'a').duration, clip(q, 'b').start]).toEqual([3, 3]);
    q = ok(p, 'clip.trim', { id: 'a', edge: 'in', to: 1, mode: 'ripple' });
    expect([clip(q, 'a').start, clip(q, 'a').duration, media(q, 'a').in, clip(q, 'b').start]).toEqual([0, 3, 1, 3]);
    expect(projectDuration(q)).toBe(7);
  });
  it('roll: moves the cut, total unchanged', () => {
    const p = twoClips();
    const q = ok(p, 'clip.trim', { id: 'a', edge: 'out', to: 3, mode: 'roll' });
    expect([clip(q, 'a').duration, clip(q, 'b').start, clip(q, 'b').duration, media(q, 'b').in]).toEqual([3, 3, 5, 1]);
    expect(projectDuration(q)).toBe(8);
    const r = ok(p, 'clip.trim', { id: 'b', edge: 'in', to: 5, mode: 'roll' });
    expect([clip(r, 'a').duration, clip(r, 'b').start, media(r, 'b').in]).toEqual([5, 5, 3]);
    expect(bad(p, 'clip.trim', { id: 'a', edge: 'in', to: 1, mode: 'roll' })).toMatch(/neighbour/);
  });
});

describe('clip.move / remove / slip / slide', () => {
  it('move in time and across tracks, with linked clips', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 4 }, start: 4 });
    p = ok(p, 'clip.link', { ids: ['b', 'au'], linkId: 'LK' });
    const q = ok(p, 'clip.move', { id: 'b', start: 10 });
    expect([clip(q, 'b').start, clip(q, 'au').start]).toEqual([10, 10]);
    const r = ok(p, 'clip.move', { id: 'b', start: 0, trackId: 'O', withLinked: false });
    expect(trackClips(r, 'O').map((c) => c.id)).toEqual(['b']);
    expect(clip(r, 'au').start).toBe(4);
    expect(bad(p, 'clip.move', { id: 'b', start: -1 })).toMatch(/>= 0/);
  });
  it('magnetic ripple move: close the hole and insert', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'c', type: 'media', assetId: 'vid', duration: 1 }, trackId: 'V', start: 8 });
    const q = ok(p, 'clip.move', { id: 'c', start: 0, ripple: true });
    expect(trackClips(q, 'V').map((c) => [c.id, c.start])).toEqual([['c', 0], ['a', 1], ['b', 5]]);
    expect(projectDuration(q)).toBe(9);
  });
  it('remove with and without ripple (and linked)', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 4 }, start: 0 });
    p = ok(p, 'clip.link', { ids: ['a', 'au'] });
    const q = ok(p, 'clip.remove', { ids: ['a'], ripple: true });
    expect(trackClips(q, 'V').map((c) => [c.id, c.start])).toEqual([['b', 0]]);
    expect(trackClips(q, 'A')).toHaveLength(0);
    const r = ok(p, 'clip.remove', { ids: ['a'], withLinked: false });
    expect(clip(r, 'b').start).toBe(4);
    expect(trackClips(r, 'A')).toHaveLength(1);
    expect(bad(p, 'clip.remove', { ids: [] })).toMatch(/ids/);
  });
  it('slip shifts the source under a fixed clip (clamped)', () => {
    const p = twoClips();
    const q = ok(p, 'clip.slip', { id: 'b', delta: 1.5 });
    expect([clip(q, 'b').start, clip(q, 'b').duration, media(q, 'b').in]).toEqual([4, 4, 3.5]);
    const r = ok(p, 'clip.slip', { id: 'b', delta: 100 });
    expect(media(r, 'b').in).toBe(6);
    let t = ok(baseProject(), 'clip.add', { clip: { id: 't', type: 'text', text: 'a b c', words: words3, duration: 3 }, start: 0 });
    t = ok(t, 'clip.slip', { id: 't', delta: 0.5 });
    expect(clip<TextClip>(t, 't').words![1]).toMatchObject({ t: 0.5, e: 1.5 });
  });
  it('slide moves a clip between neighbours, keeping the total', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'c', type: 'media', assetId: 'vid', in: 2, duration: 2 }, trackId: 'V', start: 8 });
    const q = ok(p, 'clip.slide', { id: 'b', delta: -1 });
    expect(trackClips(q, 'V').map((c) => [c.id, c.start, c.duration])).toEqual([['a', 0, 3], ['b', 3, 4], ['c', 7, 3]]);
    expect(media(q, 'b').in).toBe(2); // content of b unchanged
    expect(media(q, 'c').in).toBe(1); // c's start was trimmed one second earlier
    const blocked = applyCommand(ok(p, 'clip.slip', { id: 'c', delta: -2 }), { type: 'clip.slide', label: '', payload: { id: 'b', delta: -1 } });
    expect(blocked.result.warnings?.[0]).toMatch(/slide clamped/); // c has no source before in=0
    expect(projectDuration(q)).toBe(10);
  });
});

describe('speed / update / duplicate / group / link', () => {
  it("setSpeed keep 'source' changes duration, keep 'duration' keeps it", () => {
    const p = twoClips();
    const q = ok(p, 'clip.setSpeed', { id: 'b', speed: 2 });
    expect([clip(q, 'b').duration, media(q, 'b').speed, media(q, 'b').in]).toEqual([2, 2, 2]);
    const r = ok(p, 'clip.setSpeed', { id: 'a', speed: 0.5, keep: 'source', ripple: true });
    expect([clip(r, 'a').duration, clip(r, 'b').start]).toEqual([8, 8]);
    const s = ok(p, 'clip.setSpeed', { id: 'a', speed: 2, keep: 'duration' });
    expect([clip(s, 'a').duration, media(s, 'a').speed]).toEqual([4, 2]);
    const t = ok(p, 'clip.setSpeed', { id: 'a', speed: 0.5 }); // not rippling: clipped at b
    expect(clip(t, 'a').duration).toBe(4);
    const u = ok(p, 'clip.setSpeed', { id: 'a', reverse: true });
    expect(media(u, 'a').reverse).toBe(true);
    expect(bad(p, 'clip.setSpeed', { id: 'a', speed: 0 })).toMatch(/speed/);
  });
  it('update patches fields but guards timing', () => {
    const p = twoClips();
    const q = ok(p, 'clip.update', { id: 'a', patch: { blend: 'screen', matte: 'person' } });
    expect(clip(q, 'a')).toMatchObject({ blend: 'screen', matte: 'person' });
    expect(bad(p, 'clip.update', { id: 'a', patch: { start: 3 } })).toMatch(/timing/);
    expect(bad(p, 'clip.update', { id: 'a', patch: { type: 'text' } })).toMatch(/cannot change/);
    const r = ok(p, 'clip.update', { id: 'a', patch: { duration: 2 }, allowTiming: true });
    expect(clip(r, 'a').duration).toBe(2);
  });
  it('duplicate places a copy after the original', () => {
    const p = withMedia();
    const q = ok(p, 'clip.duplicate', { id: 'm', newId: 'm2' });
    expect([clip(q, 'm2').start, media(q, 'm2').in]).toEqual([3, 1]);
    expect(bad(q, 'clip.duplicate', { id: 'm', newId: 'm2' })).toMatch(/exists/);
  });
  it('group and link set/clear', () => {
    let p = twoClips();
    p = ok(p, 'clip.group', { ids: ['a', 'b'], groupId: 'G' });
    expect(clip(p, 'a').meta).toEqual({ group: 'G' });
    p = ok(p, 'clip.group', { ids: ['a'], groupId: null });
    expect(clip(p, 'a').meta).toBeUndefined();
    p = ok(p, 'clip.link', { ids: ['a', 'b'], linkId: 'L' });
    expect(clip(p, 'b').link).toBe('L');
    p = ok(p, 'clip.link', { ids: ['a', 'b'], linkId: null });
    expect(clip(p, 'b').link).toBeUndefined();
  });
});

describe('text / captions / effects / transitions', () => {
  it('text.set retimes words when the count changes', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 't', type: 'text', text: 'a b c', words: words3, duration: 3 }, start: 0 });
    p = ok(p, 'text.set', { id: 't', text: 'x y z' });
    expect(clip<TextClip>(p, 't').words!.map((w) => [w.w, w.t])).toEqual([['x', 0], ['y', 1], ['z', 2]]);
    p = ok(p, 'text.set', { id: 't', text: 'aa bb', keyWords: ['bb'], lang: 'hi', styleOverrides: { color: '#fff' } });
    const t = clip<TextClip>(p, 't');
    expect(t.words!.map((w) => [w.w, w.t, w.e])).toEqual([['aa', 0, 1.5], ['bb', 1.5, 3]]);
    expect(t).toMatchObject({ keyWords: ['bb'], lang: 'hi', styleOverrides: { color: '#fff' } });
    p = ok(p, 'text.set', { id: 't', words: [{ w: 'q', t: 0, e: 1 }] });
    expect(clip<TextClip>(p, 't').text).toBe('q');
    expect(bad(twoClips(), 'text.set', { id: 'a', text: 'x' })).toMatch(/not text/);
  });
  it('captions.setCues sorts and validates', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'c', type: 'captions', cues: [], duration: 2 }, start: 0 });
    p = ok(p, 'captions.setCues', { id: 'c', cues: [{ text: 'b', startMs: 900, endMs: 1200 }, { text: 'a', startMs: 0, endMs: 800 }], mode: 'karaoke' });
    expect(clip<CaptionClip>(p, 'c').cues.map((c) => c.text)).toEqual(['a', 'b']);
    expect(clip<CaptionClip>(p, 'c').mode).toBe('karaoke');
    expect(bad(p, 'captions.setCues', { id: 'c', cues: [{ text: 'x', startMs: 5, endMs: 1 }] })).toMatch(/endMs/);
  });
  it('effect add / update / reorder / remove', () => {
    let p = withMedia();
    p = ok(p, 'effect.add', { clipId: 'm', effect: { id: 'e1', effectId: 'grade', params: { exposure: 0.2 } } });
    p = ok(p, 'effect.add', { clipId: 'm', effect: { id: 'e2', effectId: 'vignette' }, index: 0 });
    expect(media(p, 'm').effects.map((e) => e.id)).toEqual(['e2', 'e1']);
    p = ok(p, 'effect.update', { clipId: 'm', id: 'e1', params: { saturation: 1.2 }, enabled: false });
    expect(media(p, 'm').effects[1]).toEqual({ id: 'e1', effectId: 'grade', enabled: false, params: { exposure: 0.2, saturation: 1.2 } });
    p = ok(p, 'effect.reorder', { clipId: 'm', id: 'e1', index: 0 });
    expect(media(p, 'm').effects.map((e) => e.id)).toEqual(['e1', 'e2']);
    p = ok(p, 'effect.remove', { clipId: 'm', id: 'e2' });
    expect(media(p, 'm').effects.map((e) => e.id)).toEqual(['e1']);
    expect(bad(p, 'effect.remove', { clipId: 'm', id: 'e2' })).toMatch(/not found/);
    expect(bad(p, 'effect.reorder', { clipId: 'm', id: 'e1', index: 4 })).toMatch(/range/);
  });
  it('transition.set clamps to the clips and transition.clear removes it', () => {
    const p = twoClips();
    let q = ok(p, 'transition.set', { clipId: 'b', transition: { transitionId: 'whip', duration: 0.5 } });
    expect(clip(q, 'b').transitionIn).toEqual({ transitionId: 'whip', duration: 0.5, params: {}, sfx: 'auto' });
    const r = applyCommand(p, { type: 'transition.set', label: '', payload: { clipId: 'b', transition: { transitionId: 'iris', duration: 20 } } });
    expect(clip(r.project, 'b').transitionIn!.duration).toBe(8);
    expect(r.result.warnings!.join(' ')).toMatch(/shortened/);
    q = ok(q, 'transition.clear', { clipId: 'b' });
    expect(clip(q, 'b').transitionIn).toBeUndefined();
    expect(bad(p, 'transition.set', { clipId: 'b', transition: {} })).toMatch(/transitionId/);
  });
});

describe('keyframes and params', () => {
  it('keyframe.add on transform, effect params and element props', () => {
    let p = withMedia();
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'transform.scale', t: 1, v: 1.5, ease: 'easeOut' });
    expect(media(p, 'm').transform!.scale).toEqual({ kf: [{ t: 0, v: 1, ease: 'easeOut' }, { t: 1, v: 1.5, ease: 'easeOut' }] });
    p = ok(p, 'effect.add', { clipId: 'm', effect: { id: 'g', effectId: 'grade', params: { amount: 0 } } });
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'effects.g.params.amount', t: 2, v: 1 });
    expect(resolveParam(media(p, 'm').effects[0].params.amount as never, 1)).toBeCloseTo(0.5);
    let e = ok(baseProject(), 'clip.add', { clip: { id: 'el', type: 'element', elementId: 'badge', duration: 2, props: { color: '#000000' } }, start: 0 });
    e = ok(e, 'keyframe.add', { clipId: 'el', path: 'props.color', t: 2, v: '#ffffff' });
    expect(resolveParam(clip<ElementClip>(e, 'el').props.color as never, 1)).toBe('#808080');
    expect(bad(p, 'keyframe.add', { clipId: 'm', path: 'nope.x', t: 0, v: 1 })).toMatch(/param path/);
    expect(bad(p, 'keyframe.add', { clipId: 'm', path: 'effects.zz.params.a', t: 0, v: 1 })).toMatch(/not found/);
    expect(bad(e, 'keyframe.add', { clipId: 'el', path: 'gainDb', t: 0, v: 1 })).toMatch(/media/);
  });
  it('keyframe.update and keyframe.remove; last removal goes static', () => {
    let p = withMedia();
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'opacity', t: 0, v: 0 });
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'opacity', t: 1, v: 1 });
    p = ok(p, 'keyframe.update', { clipId: 'm', path: 'opacity', t: 1, patch: { t: 2, ease: 'hold' } });
    expect(media(p, 'm').opacity).toEqual({ kf: [{ t: 0, v: 0, ease: 'linear' }, { t: 2, v: 1, ease: 'hold' }] });
    p = ok(p, 'keyframe.remove', { clipId: 'm', path: 'opacity', t: 0 });
    expect(media(p, 'm').opacity).toEqual({ kf: [{ t: 2, v: 1, ease: 'hold' }] });
    p = ok(p, 'keyframe.remove', { clipId: 'm', path: 'opacity', t: 2 });
    expect(media(p, 'm').opacity).toBe(1);
    expect(bad(p, 'keyframe.remove', { clipId: 'm', path: 'opacity', t: 2 })).toMatch(/no keyframes/);
    expect(bad(p, 'keyframe.update', { clipId: 'm', path: 'opacity', t: 0, patch: { v: 1 } })).toMatch(/no keyframes/);
  });
  it('param.set writes a static value', () => {
    let p = withMedia();
    p = ok(p, 'keyframe.add', { clipId: 'm', path: 'gainDb', t: 1, v: -6 });
    p = ok(p, 'param.set', { clipId: 'm', path: 'gainDb', value: -3 });
    expect(media(p, 'm').gainDb).toBe(-3);
    p = ok(p, 'param.set', { clipId: 'm', path: 'transform.x', value: 0.3 });
    expect(media(p, 'm').transform).toMatchObject({ x: 0.3, y: 0.5, scale: 1 });
  });
});

describe('markers', () => {
  it('add / addMany / update / remove', () => {
    let p = ok(baseProject(), 'marker.add', { t: 2, kind: 'chapter', label: 'Intro', id: 'k1' });
    p = ok(p, 'marker.addMany', { markers: [{ t: 1, kind: 'beat' }, { t: 0.5, kind: 'beat' }] });
    expect(p.markers.map((m) => m.t)).toEqual([0.5, 1, 2]);
    p = ok(p, 'marker.addMany', { markers: [{ t: 3, kind: 'beat' }], replaceKind: 'beat' });
    expect(p.markers.map((m) => [m.kind, m.t])).toEqual([['chapter', 2], ['beat', 3]]);
    p = ok(p, 'marker.update', { id: 'k1', patch: { t: 4 } });
    expect(p.markers.map((m) => m.id)[1]).toBe('k1');
    p = ok(p, 'marker.remove', { ids: ['k1'] });
    expect(p.markers).toHaveLength(1);
    expect(bad(p, 'marker.add', { t: 1, kind: 'bogus' })).toMatch(/kind/);
    expect(bad(p, 'marker.remove', { ids: ['k1'] })).toMatch(/no such/);
  });
});

describe('ranges', () => {
  it('deleteRange ripple-deletes across tracks and markers', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 8 }, start: 0 });
    p = ok(p, 'marker.add', { t: 3.5, kind: 'beat', id: 'in' });
    p = ok(p, 'marker.add', { t: 6, kind: 'beat', id: 'after' });
    const q = ok(p, 'deleteRange', { start: 3, end: 5 });
    expect(trackClips(q, 'V').map((c) => [c.id, c.start, c.duration])).toEqual([['a', 0, 3], ['b', 3, 3]]);
    expect(media(q, 'b').in).toBe(3);
    const au = trackClips(q, 'A');
    expect(au.map((c) => [c.start, c.duration, (c as MediaClip).in])).toEqual([[0, 3, 0], [3, 3, 5]]);
    expect(q.markers.map((m) => [m.id, m.t])).toEqual([['after', 4]]);
    expect(projectDuration(q)).toBe(6);
    const noRipple = ok(p, 'deleteRange', { start: 3, end: 5, ripple: false, trackIds: ['V'] });
    expect(trackClips(noRipple, 'V').map((c) => [c.start, c.duration])).toEqual([[0, 3], [5, 3]]);
    expect(trackClips(noRipple, 'A')).toHaveLength(1);
    expect(bad(p, 'deleteRange', { start: 2, end: 2 })).toMatch(/greater/);
  });
  it('deleteRanges (silence cut) keeps source continuity', () => {
    const p = ok(baseProject(), 'clip.add', { clip: { id: 'v', type: 'media', assetId: 'vid', duration: 10 }, trackId: 'V', start: 0 });
    const q = ok(p, 'deleteRanges', { ranges: [[6, 7], [1, 2], [1.5, 3]] });
    const segs = trackClips(q, 'V') as MediaClip[];
    expect(segs.map((c) => [c.start, c.duration, c.in])).toEqual([[0, 1, 0], [1, 3, 3], [4, 3, 7]]);
    expect(projectDuration(q)).toBe(7);
    expect(bad(p, 'deleteRanges', { ranges: [[1, 1]] })).toMatch(/non-empty/);
  });
  it('insertGap splits and shifts', () => {
    let p = twoClips();
    p = ok(p, 'marker.add', { t: 5, kind: 'note' });
    const q = ok(p, 'insertGap', { at: 2, duration: 1.5 });
    expect(trackClips(q, 'V').map((c) => [c.start, c.duration])).toEqual([[0, 2], [3.5, 2], [5.5, 4]]);
    expect(q.markers[0].t).toBe(6.5);
    expect(bad(p, 'insertGap', { at: 1, duration: 0 })).toMatch(/duration/);
  });
  it('locked tracks are skipped by range edits and reject direct edits', () => {
    let p = twoClips();
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 8 }, start: 0 });
    p = ok(p, 'track.update', { id: 'A', patch: { locked: true } });
    const r = applyCommand(p, { type: 'deleteRange', label: '', payload: { start: 1, end: 2 } });
    expect(r.result.ok).toBe(true);
    expect(clip(r.project, 'au').duration).toBe(8);
    expect(r.result.warnings!.join(' ')).toMatch(/locked/);
    expect(bad(p, 'clip.move', { id: 'au', start: 2 })).toMatch(/locked/);
  });
});

describe('invariants', () => {
  it('split then the two halves cover exactly the original span (random cuts)', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'v', type: 'media', assetId: 'vid', in: 0.5, speed: 1.25, duration: 7 }, trackId: 'V', start: 1 });
    const orig = media(p, 'v');
    for (const at of [2.1, 3.37, 5.5, 7.9]) p = ok(p, 'clip.split', { at });
    const parts = trackClips(p, 'V') as MediaClip[];
    expect(parts).toHaveLength(5);
    expect(parts[0].start).toBe(1);
    expect(parts.reduce((s, c) => s + c.duration, 0)).toBeCloseTo(7, 9);
    for (let i = 1; i < parts.length; i++) expect(parts[i].start).toBeCloseTo(parts[i - 1].start + parts[i - 1].duration, 9);
    for (const c of parts) for (const f of [0, 0.5, 0.99]) {
      const t = c.start + c.duration * f;
      expect(srcAt(c, t)).toBeCloseTo(srcAt(orig, t), 9);
    }
  });
  it('commands never mutate their input (inputs are deep-frozen in ok())', () => {
    const p = twoClips();
    const snap = JSON.stringify(p);
    ok(p, 'deleteRange', { start: 1, end: 5 });
    ok(p, 'clip.trim', { id: 'a', edge: 'out', to: 2, mode: 'ripple' });
    expect(JSON.stringify(p)).toBe(snap);
  });
  it('structural sharing: untouched tracks are the same objects', () => {
    const p = twoClips();
    const q = ok(p, 'clip.trim', { id: 'a', edge: 'out', to: 3 });
    expect(q.tracks[1]).toBe(p.tracks[1]);
    expect(q.tracks[0]).not.toBe(p.tracks[0]);
    expect(q.assets).toBe(p.assets);
  });
});

afterAll(() => {
  const missing = commandTypeList.filter((k) => !tested.has(k));
  expect(missing, `command types without a test: ${missing.join(', ')}`).toEqual([]);
});

describe('coverage', () => {
  it('every COMMAND_TYPES entry is exercised by this file', () => {
    // Checked in afterAll (runs after all tests in the file); this test documents the rule.
    expect(commandTypeList.length).toBeGreaterThanOrEqual(45);
  });
});
