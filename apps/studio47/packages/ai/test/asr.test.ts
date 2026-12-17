import { describe, it, expect } from 'vitest';
import { applyCommands, createRegistries, type AiCtx, type Project, type Word } from '@s47/core';
import { fixture, readJson } from './helpers.ts';
import { wordsFromTokens, wordsFromChunks, mergeWordLists, type TokenChunk } from '../src/asr/wordsFromTokens.ts';
import { planChunks, mergeVadOffsets, cleanWords, sentencesFromWords } from '../src/asr/vadChunk.ts';
import { isUrduScript, flagUrduLines, detectLang, arabicRatio } from '../src/asr/script.ts';
import { asrTool, collectAsr } from '../src/asr/tool.ts';
import { autoCaptionsTool, paginateWords, wordsToClipLocal } from '../src/asr/captions.ts';
import { registerAll } from '../src/index.ts';

const rec = readJson<{ sampleRate: number; totalSamples: number; vadSegments: { start: number; n: number }[]; chunks: (TokenChunk & { start: number; end: number; speechStart: number; speechEnd: number })[]; expectedWords: Word[] }>(new URL('./fixtures/sherpa_toba20.tokens.json', import.meta.url).pathname);
const vo = readJson<Word[]>(fixture('toba_vo_20s.words.json'));
const project = (): Project => JSON.parse(JSON.stringify(readJson(fixture('project.fixture.json'))));
const sig = new AbortController().signal;

describe('wordsFromTokens', () => {
  it('doc example', () => {
    expect(wordsFromTokens(['ए', 'क', ' ', 'व', 'क', '्', 'त'], [0.04, 0.12, 0.18, 0.2, 0.3, 0.34, 0.36], 0, 0.6))
      .toEqual([{ w: 'एक', t: 0.04, e: 0.2 }, { w: 'वक्त', t: 0.2, e: 0.6 }]);
  });
  it('recorded sherpa omnilingual tokens → expected words (एक@0.04 …)', () => {
    const words = wordsFromChunks(rec.chunks);
    expect(words[0]).toEqual({ w: 'एक', t: 0.04, e: 0.2 });
    expect(words).toEqual(rec.expectedWords);
    expect(words.length).toBeGreaterThanOrEqual(30);
    for (let i = 1; i < words.length; i++) expect(words[i].t).toBeGreaterThanOrEqual(words[i - 1].e - 1e-9);
  });
  it('rebuilds toba_vo_20s.words.json from character tokens with segment offsets', () => {
    // Shape the reference words as sherpa output: chars + ' ' separators, chunk-relative timestamps, 2 chunks.
    const split = 10;
    const mk = (ws: Word[], offset: number): TokenChunk => {
      const tokens: string[] = [], ts: number[] = [];
      ws.forEach((w, k) => {
        if (k) { tokens.push(' '); ts.push(w.t - offset - 0.01); }
        const chars = [...w.w];
        chars.forEach((c, j) => { tokens.push(c); ts.push(w.t - offset + ((w.e - w.t) * j) / chars.length); });
      });
      return { tokens, timestamps: ts, offsetSec: offset, speechEndSec: ws[ws.length - 1].e };
    };
    const a = vo.slice(0, split), b = vo.slice(split);
    const words = wordsFromChunks([mk(b, b[0].t - 0.2), mk(a, 0)]);
    expect(words.map((w) => w.w)).toEqual(vo.map((w) => w.w));
    words.forEach((w, i) => {
      expect(w.t).toBeCloseTo(vo[i].t, 3);
      // CTC rule: a word ends where the next starts (pauses are absorbed), or at the chunk speech end
      const contiguous = i + 1 === vo.length || i + 1 === split || Math.abs(vo[i + 1].t - vo[i].e) < 1e-6;
      if (contiguous) expect(w.e).toBeCloseTo(vo[i].e, 3); else expect(w.e).toBeCloseTo(vo[i + 1].t, 3);
    });
    // also via the low-level call with SentencePiece marks
    const sp = wordsFromTokens(['▁तोबा', '▁तो', 'बा'], [0.1, 0.5, 0.6], 10, 11);
    expect(sp).toEqual([{ w: 'तोबा', t: 10.1, e: 10.5 }, { w: 'तोबा', t: 10.5, e: 11 }]);
  });
  it('edge cases: empty, missing timestamps, leading spaces', () => {
    expect(wordsFromTokens([], [])).toEqual([]);
    expect(wordsFromTokens([' ', ' '], [0, 1])).toEqual([]);
    const w = wordsFromTokens([' ', 'a', 'b'], [0.5], 2, 0);
    expect(w).toEqual([{ w: 'ab', t: 2, e: 2.1 }]);
    expect(mergeWordLists([[{ w: 'x', t: 0, e: 2 }], [{ w: 'y', t: 1, e: 3 }, { w: 'z', t: 0.5, e: 1 }]]))
      .toEqual([{ w: 'x', t: 0, e: 1 }, { w: 'y', t: 1, e: 3 }]);
  });
});

describe('VAD chunks + offsets', () => {
  it('planChunks reproduces the recorded native chunk plan', () => {
    const plan = planChunks(rec.vadSegments, rec.totalSamples, rec.sampleRate);
    expect(plan.map((c) => [c.start, c.end, c.speechStart, c.speechEnd])).toEqual(rec.chunks.map((c) => [c.start, c.end, c.speechStart, c.speechEnd]));
  });
  it('splits chunks over 30 s and never overlaps', () => {
    const plan = planChunks([{ start: 0, n: 16000 * 70 }, { start: 16000 * 70 + 100, n: 1000 }], 16000 * 80, 16000);
    for (const c of plan) expect(c.end - c.start).toBeLessThanOrEqual(30 * 16000);
    for (let i = 1; i < plan.length; i++) expect(plan[i].start).toBeGreaterThanOrEqual(plan[i - 1].end);
  });
  it('mergeVadOffsets shifts and orders', () => {
    const m = mergeVadOffsets([{ offset: 5, words: [{ w: 'b', t: 0.1, e: 0.4 }] }, { offset: 0, words: [{ w: 'a', t: 0.2, e: 0.5 }] }]);
    expect(m).toEqual([{ w: 'a', t: 0.2, e: 0.5 }, { w: 'b', t: 5.1, e: 5.4 }]);
    expect(cleanWords([{ w: ' a ', t: 1, e: 0.5 }, { w: '', t: 0, e: 1 }, { w: 'a', t: 1.01, e: 2 }])).toEqual([{ w: 'a', t: 1, e: 2 }]);
  });
  it('sentences split at pauses', () => {
    const s = sentencesFromWords([{ w: 'a', t: 0, e: 0.3 }, { w: 'b', t: 0.3, e: 0.6 }, { w: 'c', t: 1.5, e: 1.8 }]);
    expect(s.map((l) => l.text)).toEqual(['a b', 'c']);
  });
});

describe('Urdu-script detection', () => {
  it('flags lines with > 40% Arabic letters', () => {
    expect(isUrduScript('توبہ توبہ')).toBe(true);
    expect(isUrduScript('तोबा तोबा')).toBe(false);
    expect(arabicRatio('तोबा توبہ')).toBeCloseTo(4 / 8, 2);
    const lines = [{ start: 0, end: 1, text: 'एक वक्त था', words: [] }, { start: 1, end: 2, text: 'دل کی بات है', words: [] }];
    const f = flagUrduLines(lines);
    expect(f).toHaveLength(1);
    expect(f[0].index).toBe(1);
    expect(detectLang([{ w: 'hello', t: 0, e: 1 }, { w: 'दोस्तों', t: 1, e: 2 }])).toBe('hinglish');
    expect(detectLang(vo)).toBe('hi');
  });
});

function ctxWith(bridge: unknown, p = project()): AiCtx {
  return { platform: 'web', project: p, modelUrl: async (r) => `/models/${r.file}`, openMedia: async () => new Blob([]), bridge };
}

describe('asr tool', () => {
  it('streams progress + words from an async-iterable bridge and writes analysis', async () => {
    const seen: number[] = [];
    const bridge = {
      async *asr(req: { ref: { path: string } }) {
        expect(req.ref.path).toBe('fixtures/toba_vo_20s.wav');
        yield { progress: 0.3 }; yield { words: vo.slice(0, 20) }; yield { progress: 0.8 }; yield { words: vo.slice(20) };
      },
    };
    const out = await asrTool.run({ assetId: 'astVo000' }, ctxWith(bridge), sig, (p) => seen.push(p));
    expect(out.analysis!.words).toHaveLength(vo.length);
    expect(out.analysis!.lang).toBe('hi');
    expect(seen[seen.length - 1]).toBe(1);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
    const r = applyCommands(project(), out.commands!);
    expect(r.result.ok).toBe(true);
    expect(r.project.analysis.astVo000.words).toHaveLength(vo.length);
  });
  it('accepts a direct {words} result, a promise, and raw token chunks', async () => {
    expect((await collectAsr({ asr: () => ({ words: vo }) }, { ref: { scheme: 'file', path: 'x' } }, () => {})).words).toHaveLength(vo.length);
    expect((await collectAsr({ asr: async () => ({ chunks: rec.chunks }) }, { ref: { scheme: 'file', path: 'x' } }, () => {})).words).toEqual(rec.expectedWords);
  });
  it('flags Urdu-script output and errors without a bridge', async () => {
    const out = await asrTool.run({ assetId: 'astVo000' }, ctxWith({ asr: () => ({ words: [{ w: 'توبہ', t: 0, e: 0.5 }, { w: 'توبہ', t: 0.5, e: 1 }] }) }), sig, () => {});
    expect(out.analysis!.lang).toBe('ur');
    expect((out.data as { urduLines: unknown[] }).urduLines).toHaveLength(1);
    await expect(asrTool.run({ assetId: 'astVo000' }, ctxWith({}), sig, () => {})).rejects.toThrow(/asr/);
  });
  it('honours abort', async () => {
    const ac = new AbortController(); ac.abort();
    await expect(asrTool.run({ assetId: 'astVo000' }, ctxWith({ asr: () => ({ words: vo }) }), ac.signal, () => {})).rejects.toThrow(/cancel/);
  });
});

describe('auto-captions', () => {
  it('ASR → CaptionClip with the project default style, applies cleanly', async () => {
    const p = project();
    p.analysis.astVo000 = { ...p.analysis.astVo000, words: undefined };
    const out = await autoCaptionsTool.run({ assetId: 'astVo000' }, ctxWith({ asr: () => ({ words: vo }) }, p), sig, () => {});
    const r = applyCommands(p, out.commands!);
    expect(r.result.ok, r.result.error).toBe(true);
    const caps = r.project.tracks.flatMap((t) => t.clips).filter((c) => c.type === 'captions' && c.id === (out.data as { captionsId: string }).captionsId);
    expect(caps).toHaveLength(1);
    const c = caps[0] as { styleId: string; cues: { words?: Word[]; startMs: number; endMs: number }[] };
    expect(c.styleId).toBe(p.defaults.captionStyle);
    expect(c.cues.flatMap((q) => q.words ?? []).length).toBe(vo.length);
    for (const q of c.cues) expect(q.endMs).toBeGreaterThan(q.startMs);
  });
  it('uses the injected aligner + paginator when lyrics are given', async () => {
    const p = project();
    let alignedCalled = 0, paged = 0;
    const out = await autoCaptionsTool.run({ assetId: 'astVo000', options: {
      force: true, text: 'lyrics here',
      aligner: (ws: Word[], text: string) => { alignedCalled++; expect(text).toBe('lyrics here'); return ws.map((w) => ({ ...w, w: w.w + '!' })); },
      paginate: (style: string, ws: Word[]) => { paged++; expect(style).toBe('halo-cut'); return [{ text: 'x', startMs: Math.round(ws[0].t * 1000), endMs: 3000, words: ws.slice(0, 2) }]; },
      styleId: 'halo-cut',
    } }, ctxWith({ asr: () => ({ words: vo }) }, p), sig, () => {});
    expect(alignedCalled).toBe(1); expect(paged).toBe(1);
    expect((out.data as { aligned: boolean }).aligned).toBe(true);
    expect(applyCommands(p, out.commands!).result.ok).toBe(true);
  });
  it('warns when text is given without an aligner', async () => {
    const out = await autoCaptionsTool.run({ assetId: 'astVo000', options: { force: true, text: 'abc' } }, ctxWith({ asr: () => ({ words: vo }) }), sig, () => {});
    expect(out.warnings!.some((w) => /aligner/.test(w))).toBe(true);
  });
  it('paginateWords / wordsToClipLocal', () => {
    const pages = paginateWords(vo, 3, 2.5);
    expect(pages.every((p) => (p.words?.length ?? 0) <= 3)).toBe(true);
    expect(pages.flatMap((p) => p.words!).length).toBe(vo.length);
    const local = wordsToClipLocal(vo, { in: 5, speed: 2, duration: 2, reverse: false });
    expect(local.every((w) => w.t >= 0 && w.e <= 2 + 1e-9)).toBe(true);
  });
});

describe('registerAll', () => {
  it('registers every AI tool with offline:true and catalog model refs', () => {
    const reg = createRegistries();
    registerAll(reg);
    const ids = reg.aiTools.list().map((t) => t.id).sort();
    expect(ids).toEqual(['asr', 'auto-captions', 'bg-remove', 'clip-miner', 'director', 'face-track', 'reframe', 'scene-detect']);
    for (const t of reg.aiTools.list()) {
      expect(t.offline).toBe(true);
      expect(t.platforms.length).toBeGreaterThan(0);
      for (const m of t.models) { expect(m.file).toBeTruthy(); expect(m.url ?? '').not.toMatch(/jsdelivr|unpkg/); }
    }
  });
});
