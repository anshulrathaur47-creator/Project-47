import { describe, it, expect } from 'vitest';
import { applyCommands, type AiCtx, type Project, type Word } from '@s47/core';
import { decodeRgb, fixture, readJson } from './helpers.ts';
import { mineClips, hookHits, normWord, rmsEnvelope, meanDb } from '../src/highlights/clipMiner.ts';
import { clipMinerTool } from '../src/highlights/tool.ts';
import { routeTemplate, screenRecordingScore, screenCues, profileFromProject, type MediaProfile } from '../src/director/router.ts';
import { directorTool } from '../src/director/tool.ts';

const project = (): Project => JSON.parse(JSON.stringify(readJson(fixture('project.fixture.json'))));
const sig = new AbortController().signal;

/** Synthetic 3-minute talk: plain filler sentences, one hooky block at 60–95 s, deterministic. */
function talk(): Word[] {
  const ws: Word[] = [];
  let t = 0;
  const say = (text: string, gapAfter = 0.8) => {
    for (const w of text.split(' ')) { ws.push({ w, t: +t.toFixed(3), e: +(t + 0.3).toFixed(3) }); t += 0.34; }
    t += gapAfter;
  };
  while (t < 60) say('aur phir hum log ghar gaye aur khana khaya waha par', 1.2);
  say('kya aap jaante hain sabse bada raaz kya hai', 0.7);
  for (let k = 0; k < 6; k++) say('ye galti mat karna isse paisa bachega aur 3 tips yaad rakhna', 0.5);
  say('yahi asli sach hai.', 1.5);
  while (t < 180) say('to phir waha se hum wapas aaye aur so gaye', 1.2);
  return ws;
}

describe('clip miner', () => {
  it('normalises and finds Hinglish / Devanagari / English hooks', () => {
    expect(normWord('राज़!')).toBe('राज');
    const h = hookHits([{ w: 'Kya', t: 0, e: 1 }, { w: 'aap', t: 1, e: 2 }, { w: 'jaante', t: 2, e: 3 }, { w: 'सच', t: 3, e: 4 }, { w: '5', t: 4, e: 5 }, { w: 'SECRET', t: 5, e: 6 }]);
    expect(h.map((x) => x.phrase)).toEqual(['Kya aap jaante', 'सच', '5', 'SECRET']);
  });
  it('rms envelope + mean dB', () => {
    const s = new Float32Array(16000); for (let i = 0; i < 8000; i++) s[i] = 0.5 * Math.sin(i / 3);
    const env = rmsEnvelope(s, 16000, 0.05);
    expect(env.db.length).toBe(20);
    expect(meanDb(env, 0, 0.5)).toBeCloseTo(20 * Math.log10(0.5 / Math.SQRT2), 0);
    expect(env.db[15]).toBe(-90);
  });
  it('picks the hooky block, 20–60 s, snapped to sentence ends, no overlap', () => {
    const words = talk();
    // louder during the hook block
    const env = { hop: 0.5, db: Float32Array.from({ length: 360 }, (_, i) => (i * 0.5 >= 64 && i * 0.5 < 97 ? -12 : -24)) };
    const hs = mineClips(words, { rms: env, count: 3 });
    expect(hs.length).toBeGreaterThan(0);
    const best = hs[0];
    // the question opener "kya aap jaante…" starts the hook block at 64.22 s
    expect(best.start).toBeCloseTo(64.22, 2);
    expect(best.end - best.start).toBeGreaterThanOrEqual(20); expect(best.end - best.start).toBeLessThanOrEqual(60);
    expect(best.hooks.length).toBeGreaterThan(3);
    expect(best.parts.energy).toBeGreaterThan(0.5);
    const ends = new Set(words.map((w) => w.e));
    for (const h of hs) expect(ends.has(h.end)).toBe(true);
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      expect(Math.min(hs[i].end, hs[j].end) - Math.max(hs[i].start, hs[j].start)).toBeLessThanOrEqual(1e-6);
    }
    for (let i = 1; i < hs.length; i++) expect(hs[i].score).toBeLessThanOrEqual(hs[0].score);
  });
  it('short transcript → one whole clip; empty → none', () => {
    const vo = readJson<Word[]>(fixture('toba_vo_20s.words.json'));
    const hs = mineClips(vo, { minSec: 25 });
    expect(hs).toHaveLength(1);
    expect(mineClips([])).toEqual([]);
  });
  it('tool writes chapter markers through the asset clip', async () => {
    const p = project();
    const words = talk().filter((w) => w.e <= 20).map((w) => w); // fits the 20 s VO clip
    p.analysis.astVo000 = { ...p.analysis.astVo000, words };
    const ctx: AiCtx = { platform: 'web', project: p, modelUrl: async () => '', openMedia: async () => new Blob([]), bridge: null };
    const out = await clipMinerTool.run({ assetId: 'astVo000', options: { minSec: 5, maxSec: 15 } }, ctx, sig, () => {});
    expect((out.data as { highlights: unknown[] }).highlights.length).toBeGreaterThan(0);
    const r = applyCommands(p, out.commands!);
    expect(r.result.ok, r.result.error).toBe(true);
    expect(r.project.markers.some((m) => m.kind === 'chapter' && /Highlight 1/.test(m.label ?? ''))).toBe(true);
    expect(out.warnings!.some((w) => /energy/.test(w))).toBe(true); // node: no OfflineAudioContext
  });
});

describe('director', () => {
  const profiles = readJson<{ name: string; expect: string; expectCaption?: string; expectTools?: string[]; profile: MediaProfile }[]>(new URL('./fixtures/director_profiles.json', import.meta.url).pathname);
  for (const f of profiles) {
    it(`${f.name} → ${f.expect}`, () => {
      const pick = routeTemplate(f.profile);
      expect(pick.templateId, pick.reasons.join(' | ')).toBe(f.expect);
      if (f.expectCaption) expect(pick.captionStyle).toBe(f.expectCaption);
      for (const t of f.expectTools ?? []) expect(pick.suggestTools).toContain(t);
      expect(pick.aspect).toBe('9:16');
      expect(pick.reasons.length).toBeGreaterThan(0);
      expect(pick.alternatives).not.toContain(pick.templateId);
    });
  }
  it('screen heuristic: UI-like frame scores high, camera frame low, file name hint', () => {
    const w = 160, h = 90, ui = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      let v = 245;
      if (y < 12) v = 60; // title bar
      else if (x < 30) v = 225; // sidebar
      if ((y % 10 === 5 && x > 40 && x < 40 + ((y * 7) % 90)) || x === 30) v = 20; // text lines / divider
      ui[i] = v; ui[i + 1] = v; ui[i + 2] = v + (v > 200 ? 5 : 0) > 255 ? 255 : v;
    }
    const uiScore = screenRecordingScore([{ data: ui, width: w, height: h, channels: 3 }]);
    const cam = decodeRgb(fixture('face_16x9.mp4')).frames;
    const camScore = screenRecordingScore([0, 60, 120].map((k) => ({ data: cam[k], width: 160, height: 90, channels: 3 as const })));
    expect(uiScore, JSON.stringify(screenCues({ data: ui, width: w, height: h, channels: 3 }))).toBeGreaterThan(0.6);
    expect(camScore).toBeLessThan(0.3);
    expect(screenRecordingScore([], 'Screen Recording 2026-12-01.mp4')).toBeGreaterThanOrEqual(0.5);
  });
  it('profile from the fixture project + tool output', async () => {
    const p = project();
    const prof = profileFromProject(p);
    expect(prof.duration).toBeGreaterThan(0);
    const ctx: AiCtx = { platform: 'web', project: p, modelUrl: async () => '', openMedia: async () => new Blob([]), bridge: null };
    const out = await directorTool.run({ options: { hasLyrics: true, apply: true } }, ctx, sig, () => {});
    const pick = (out.data as { pick: { templateId: string; captionStyle: string } }).pick;
    expect(pick.templateId).toBeTruthy();
    const r = applyCommands(p, out.commands!);
    expect(r.result.ok, r.result.error).toBe(true);
    expect(r.project.defaults.captionStyle).toBe(pick.captionStyle);
  });
});
