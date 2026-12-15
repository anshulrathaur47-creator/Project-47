import { describe, it, expect } from 'vitest';
import {
  createProject, projectDuration, findClip, clipsAt, linkedClips, exportFileName, newId, HOUSE_DEFAULTS,
  psf, psfDiff, psfTokens, psfClipLine, migrateProject, parseProject, serializeProject, validateProject, ProjectFormatError,
  registerAll, type Project,
} from '../src/index.ts';
import { baseProject, ok, loadFixture } from './helpers.ts';

describe('createProject and helpers', () => {
  it('house defaults', () => {
    const p = createProject({ name: 'x', now: 5 });
    expect(p.schema).toBe(1);
    expect(p.format).toEqual({ width: 1080, height: 1920, fps: 30, aspect: '9:16' });
    expect(p.defaults).toEqual(HOUSE_DEFAULTS);
    expect(p.defaults.handle).toBe('@anshul_rathaur47');
    expect(p.defaults.captionStyle).toBe('lyric-devanagari');
    expect(p.defaults.transitionCycle).toEqual(['whip', 'zoom-through', 'cube-flip', 'swipe-up', 'iris', 'glitch', 'push', 'light-leak']);
    expect(p.defaults.safeZone).toEqual({ top: 220, bottom: 420, right: 130 });
    expect(p.defaults.loudnessLUFS).toBe(-14);
    expect(p.defaults.export).toMatchObject({ preset: 'reels_1080x1920_30', videoBitrate: 10_000_000, maxBitrate: 14_000_000, audioBitrate: 192_000, codec: 'avc', filenamePattern: 'YYYY-MM-DD_{project}_v{N}.mp4' });
    expect(p.brand.handle).toBe('@anshul_rathaur47');
    expect(p.createdAt).toBe(5);
    p.defaults.transitionCycle.push('x');
    expect(HOUSE_DEFAULTS.transitionCycle).toHaveLength(8); // not shared
    const w = createProject({ aspect: '16:9', fps: 25 });
    expect(w.format).toEqual({ width: 1920, height: 1080, fps: 25, aspect: '16:9' });
    expect(w.defaults.export).toMatchObject({ width: 1920, height: 1080, fps: 25, preset: 'custom_1920x1080_25' });
  });
  it('ids are 8-char nanoids', () => {
    const ids = new Set(Array.from({ length: 200 }, newId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[0-9A-Za-z]{8}$/);
  });
  it('query helpers', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 'a', type: 'media', assetId: 'vid', duration: 4 }, trackId: 'V', start: 0 });
    p = ok(p, 'clip.add', { clip: { id: 'au', type: 'media', assetId: 'aud', duration: 6 }, start: 1 });
    p = ok(p, 'clip.link', { ids: ['a', 'au'] });
    expect(projectDuration(p)).toBe(7);
    expect(findClip(p, 'au')).toMatchObject({ trackIndex: 3, clipIndex: 0 });
    expect(findClip(p, 'zz')).toBeUndefined();
    expect(clipsAt(p, 0.5).map((l) => l.clip.id)).toEqual(['a']);
    expect(clipsAt(p, 4).map((l) => l.clip.id)).toEqual(['au']);
    expect(linkedClips(p, 'a').map((l) => l.clip.id)).toEqual(['au']);
    expect(exportFileName({ ...p, name: 'Toba Toba!', version: 2 }, new Date(2026, 11, 5))).toBe('2026-12-05_toba-toba_v3.mp4');
    expect(() => registerAll({} as never)).not.toThrow();
  });
});

describe('migrate', () => {
  it('round-trips the fixture and drops peaks', () => {
    const p = loadFixture();
    const withPeaks: Project = { ...p, analysis: { ...p.analysis, astVo000: { ...p.analysis.astVo000, peaks: new Float32Array(4) } } };
    const back = parseProject(serializeProject(withPeaks));
    expect(back.analysis.astVo000.peaks).toBeUndefined();
    expect(back).toEqual(p);
  });
  it('upgrades legacy (schema-less) JSON to v1', () => {
    const p = migrateProject({ name: 'old', tracks: [{ id: 't', kind: 'video', clips: [{ id: 'c', type: 'text', text: 'x', styleId: 's', start: 2, duration: 1 }] }] });
    expect(p.schema).toBe(1);
    expect(p.defaults.handle).toBe('@anshul_rathaur47');
    expect(p.format.width).toBe(1080);
    expect(p.tracks[0].name).toBe('Track 1');
    expect(p.tracks[0].clips[0].effects).toEqual([]);
  });
  it('rejects broken or newer projects', () => {
    expect(() => migrateProject({ schema: 99 })).toThrow(/newer/);
    expect(() => parseProject('{nope')).toThrow(ProjectFormatError);
    const p = baseProject();
    const dup = { ...p, tracks: [p.tracks[0], { ...p.tracks[1], id: p.tracks[0].id }] };
    expect(() => validateProject(dup)).toThrow(/duplicate/);
  });
});

describe('PSF', () => {
  it('fixture PSF is compact (< 3K tokens by chars/4) and lists every clip id', () => {
    const p = loadFixture();
    const s = psf(p);
    expect(psfTokens(s)).toBeLessThan(3000);
    expect(s.split('\n')[0]).toMatch(/^PSF1 "Toba demo" 1080x1920@30 9:16 dur=20\.00/);
    for (const t of p.tracks) for (const c of t.clips) expect(s).toContain(`c:${c.id}`);
    for (const a of Object.values(p.assets)) expect(s).toContain(`a:${a.id}`);
    expect(psf(p)).toBe(s); // deterministic
  });
  it('rounds times to 0.01 and truncates text', () => {
    let p = ok(baseProject(), 'clip.add', { clip: { id: 't', type: 'text', text: 'यह एक बहुत लंबी लाइन है जो काटी जानी चाहिए', duration: 1.23456 }, start: 0.33333 });
    p = ok(p, 'transition.set', { clipId: 't', transition: { transitionId: 'glitch', duration: 0.3 } });
    const line = psfClipLine(p.tracks[2].clips[0]);
    expect(line).toContain('0.33-1.57');
    expect(line).toContain('…"');
    expect(line).toContain('tr=glitch/0.30');
  });
  it('psfDiff shows added, changed and removed entities', () => {
    const a = loadFixture();
    let b = ok(a, 'clip.trim', { id: 'clpShot5', edge: 'out', to: 19 });
    b = ok(b, 'clip.remove', { ids: ['clpCapt1'] });
    b = ok(b, 'marker.add', { t: 2, kind: 'note', id: 'newM' });
    const d = psfDiff(a, b).split('\n');
    expect(d.some((l) => l.startsWith('~ c:clpShot5') && l.includes('18.25-19.00'))).toBe(true);
    expect(d.some((l) => l.startsWith('- c:clpCapt1'))).toBe(true);
    expect(d.some((l) => l.startsWith('~ M'))).toBe(true);
    expect(psfDiff(a, a)).toBe('');
  });
});
