import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRegistries } from '@s47/core';
import { SYNTH_SFX, synthSfx, synthBed, parseSynthId, hashSamples, searchLibrary, searchSounds, libraryCategories, librarySound, pickMusicBed, decodeWav, encodeWav, registerAll, analyzeAudio, peakAbs, rms } from '../src/index.ts';
import { searchSfx } from '@s47/assets';
import { FIXTURES } from './helpers.ts';

describe('procedural SFX (make_sfx.py port)', () => {
  it('every sound is deterministic per seed and differs across seeds', () => {
    for (const d of SYNTH_SFX) {
      const a = synthSfx(d.id, { seed: 3, sampleRate: 22050 }), b = synthSfx(d.id, { seed: 3, sampleRate: 22050 });
      expect(hashSamples(...a.channels), d.id).toBe(hashSamples(...b.channels));
      const c = synthSfx(d.id, { seed: 4, sampleRate: 22050 });
      expect(hashSamples(...c.channels), d.id).not.toBe(hashSamples(...a.channels));
      expect(peakAbs(a.channels[0])).toBeCloseTo(0.9, 5);
      expect(a.channels[0].every(Number.isFinite)).toBe(true);
    }
  });
  it('whoosh seed hash equality (BRIEF WP08)', () => {
    const h = (seed: number) => hashSamples(synthSfx('whoosh-soft', { seed }).channels[0]);
    expect(h(7)).toBe(h(7));
    expect(h(0)).toBe(h(0));
    expect(h(7)).not.toBe(h(8));
  });
  it('shapes: riser gets louder, boom decays, heartbeat has 8 thumps', () => {
    const sr = 22050;
    const r = synthSfx('riser', { sampleRate: sr }).channels[0];
    expect(rms(r, r.length * 0.8, r.length)).toBeGreaterThan(4 * rms(r, 0, r.length * 0.2));
    const b = synthSfx('boom', { sampleRate: sr }).channels[0];
    expect(rms(b, 0, sr * 0.2)).toBeGreaterThan(8 * rms(b, sr, sr * 1.4));
    const hb = synthSfx('heartbeat', { sampleRate: sr }).channels[0];
    const a = analyzeAudio(hb, sr, { beats: true, silences: false, loudness: false, peaks: false });
    expect(a.onsets.length).toBeGreaterThanOrEqual(7);
    expect(a.onsets.length).toBeLessThanOrEqual(9);
  });
  it('parses synth refs and aliases', () => {
    expect(parseSynthId('synth:whoosh-fast:12')).toEqual({ id: 'whoosh-fast', seed: 12 });
    expect(parseSynthId('shutter')).toEqual({ id: 'camera-shutter', seed: 0 });
    expect(parseSynthId('synth:nope')).toBeNull();
    expect(() => synthSfx('nope')).toThrow();
  });
  it('music beds follow the requested BPM and are deterministic', () => {
    const sr = 22050;
    const bed = synthBed({ mood: 'masti', bpm: 120, bars: 4, seed: 2, sampleRate: sr });
    expect(bed.channels).toHaveLength(2);
    expect(bed.channels[0].length / sr).toBeCloseTo(8 + 1, 0);
    expect(hashSamples(...bed.channels)).toBe(hashSamples(...synthBed({ mood: 'masti', bpm: 120, bars: 4, seed: 2, sampleRate: sr }).channels));
    const a = analyzeAudio(bed.channels[0].subarray(0, 8 * sr), sr, { silences: false, loudness: false, peaks: false });
    expect(Math.min(Math.abs(a.bpm! - 120), Math.abs(a.bpm! - 60) + (a.octaveAmbiguous ? 0 : 99))).toBeLessThanOrEqual(2);
    const sad = synthBed({ mood: 'sad', duration: 5, sampleRate: sr });
    expect(sad.channels[0].length).toBe(5 * sr);
  });
});

describe('library', () => {
  it('"whoosh" returns ≥ 3 entries', () => {
    const hits = searchSounds('whoosh');
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.slice(0, 3).every((h) => /whoosh|swoosh|whip/.test(h.id))).toBe(true);
    expect(searchSfx('whoosh').length).toBeGreaterThanOrEqual(3);
  });
  it('category filters and Hinglish synonyms', () => {
    const impacts = searchLibrary('boom', { categories: ['impact'] });
    expect(impacts.length).toBeGreaterThan(0);
    expect(impacts.every((h) => h.sound.category === 'impact')).toBe(true);
    expect(searchSounds('dhamaka')[0].id).toBe('boom');
    expect(searchSounds('dil dhadkan').some((s) => s.id === 'heartbeat')).toBe(true);
    expect(libraryCategories().find((c) => c.category === 'impact')!.count).toBeGreaterThan(50);
  });
  it('synth-only sounds and music beds', () => {
    const p = searchSounds('punch', { categories: ['impact'] });
    expect(p.some((s) => s.ref === 'synth:punch-hit' || s.id === 'punch-hit' || s.tags.includes('punch'))).toBe(true);
    expect(librarySound('synth:whoosh-soft:3')?.id).toBe('whoosh-soft');
    const beds = searchLibrary('', { kind: 'music', bpm: 60 });
    expect(beds[0].sound.bpm).toBe(120); // 60 BPM fits the 120 bed by octave
    expect(pickMusicBed({ mood: 'sad' })?.mood).toBe('sad');
  });
});

describe('wav io + registerAll', () => {
  it('round-trips 16-bit and float WAV', () => {
    const pcm = decodeWav(readFileSync(join(FIXTURES, 'silence3.wav')));
    expect(pcm.sampleRate).toBe(16000);
    const back = decodeWav(encodeWav(pcm));
    expect(back.channels[0].length).toBe(pcm.channels[0].length);
    expect(Math.max(...back.channels[0].map((v, i) => Math.abs(v - pcm.channels[0][i])))).toBeLessThan(1e-4);
    const f = decodeWav(encodeWav(pcm, { float: true }));
    expect(f.channels[0]).toEqual(pcm.channels[0]);
  });
  it('registers the audio AiTools', () => {
    const reg = createRegistries();
    registerAll(reg);
    expect(reg.aiTools.list().map((t) => t.id)).toEqual(['audio-analyze', 'silence-cut', 'filler-cut', 'denoise']);
  });
});
