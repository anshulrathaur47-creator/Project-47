import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AiCtx } from '@s47/core';
import { silenceCutTool, audioAnalyzeTool, fillerCutTool } from '../src/index.ts';
import { FIXTURES } from './helpers.ts';
import { makeProject, addAsset, addTrack } from './project.ts';

function ctxFor(file: string, setup: (p: ReturnType<typeof makeProject>) => void): AiCtx {
  const project = makeProject();
  setup(project);
  const bytes = readFileSync(join(FIXTURES, file));
  return { platform: 'web', project, modelUrl: async () => '', openMedia: async () => new Blob([bytes]), bridge: null };
}

describe('audio AiTools', () => {
  const ac = new AbortController();
  it('silence-cut maps the gaps through the clip and returns a ripple deleteRanges', async () => {
    const ctx = ctxFor('silence3.wav', (p) => { addAsset(p, 's', 6); addTrack(p, 'v', 'VO', [{ assetId: 's', start: 2, duration: 6 }]); });
    const out = await silenceCutTool.run({ assetId: 's' }, ctx, ac.signal, () => {});
    const data = out.data as { ranges: [number, number][] };
    expect(data.ranges).toHaveLength(3);
    expect(data.ranges[0][0]).toBeCloseTo(2 + 1.28, 1);
    expect(out.commands?.[0].type).toBe('deleteRanges');
    const dry = await silenceCutTool.run({ assetId: 's', options: { dry_run: true } }, ctx, ac.signal, () => {});
    expect(dry.commands).toEqual([]);
  });
  it('audio-analyze stores beats via analysis.set', async () => {
    const ctx = ctxFor('beat120.wav', (p) => addAsset(p, 'b', 8));
    const out = await audioAnalyzeTool.run({ assetId: 'b' }, ctx, ac.signal, () => {});
    expect(out.analysis?.bpm).toBeCloseTo(120, 0);
    expect(out.commands?.[0].type).toBe('analysis.set');
  });
  it('filler-cut needs words and cuts "umm"', async () => {
    const ctx = ctxFor('silence3.wav', (p) => {
      addAsset(p, 's', 6); addTrack(p, 'v', 'VO', [{ assetId: 's', start: 0, duration: 6 }]);
      p.analysis.s = { words: [{ w: 'hello', t: 0.1, e: 0.5 }, { w: 'umm', t: 0.6, e: 0.9 }, { w: 'dosto', t: 1.0, e: 1.4 }] };
    });
    const out = await fillerCutTool.run({ assetId: 's' }, ctx, ac.signal, () => {});
    expect((out.data as { ranges: [number, number][] }).ranges).toHaveLength(1);
    const none = await fillerCutTool.run({ assetId: 's' }, ctxFor('silence3.wav', (p) => addAsset(p, 's', 6)), ac.signal, () => {});
    expect(none.warnings?.length).toBe(1);
  });
});
