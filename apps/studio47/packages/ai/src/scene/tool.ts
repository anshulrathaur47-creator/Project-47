// AiTool 'scene-detect': hard cuts + fade/black detection → AssetAnalysis.cuts (+ optional markers).
import type { AiCtx, AiInput, AiOutput, AiTool, Command, MediaClip, Sec } from '@s47/core';
import { allClips, cmd } from '@s47/core';
import { ALL_PLATFORMS, throwIfAborted } from '../util.ts';
import { analysisRange, resolveSource } from '../vision/source.ts';
import { detectScenes, type SceneDetectResult } from './detect.ts';

/** Source seconds → timeline seconds through a media clip (undefined when outside the clip). */
export function sourceToTimeline(clip: Pick<MediaClip, 'start' | 'in' | 'speed' | 'duration' | 'reverse'>, srcT: Sec): Sec | undefined {
  const sp = clip.speed || 1;
  const local = clip.reverse ? (clip.in + clip.duration * sp - srcT) / sp : (srcT - clip.in) / sp;
  if (local < -1e-6 || local > clip.duration + 1e-6) return undefined;
  return Math.round((clip.start + local) * 1e6) / 1e6;
}

export const sceneDetectTool: AiTool = {
  id: 'scene-detect',
  name: 'Scene cut detection',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [],
  /**
   * input: `assetId` (+ optional `range`); options: `sampler`/`pixelSampler`/`frames` (see vision/source.ts),
   * `fps`, `floor`, `minShot`, `analysisFps`, `addMarkers` (cut markers on the timeline via the asset's clips).
   */
  async run(input: AiInput, ctx: AiCtx, signal: AbortSignal, onProgress: (p: number) => void): Promise<AiOutput> {
    const src = await resolveSource(input, ctx, { width: 160, height: 90 });
    try {
      const [from, to] = analysisRange(src.info, input.range);
      if (!(to > from)) throw new Error('scene-detect: unknown or empty duration (pass options.duration)');
      const o = input.options ?? {};
      const res: SceneDetectResult = await detectScenes(src.pixels!, {
        duration: to, from, fps: src.info.fps || 30,
        analysisFps: o.analysisFps as number | undefined, floor: o.floor as number | undefined, minShot: o.minShot as number | undefined,
      }, onProgress, signal);
      throwIfAborted(signal);
      const commands: Command[] = [];
      const analysis = { cuts: res.cuts };
      if (input.assetId) {
        // merge with cuts already known outside the analysed range
        const old = ctx.project.analysis[input.assetId]?.cuts ?? [];
        const merged = [...old.filter((c) => c < from || c > to), ...res.cuts].sort((a, b) => a - b);
        analysis.cuts = merged;
        commands.push(cmd('analysis.set', { assetId: input.assetId, analysis: { cuts: merged } }, 'Scene cuts'));
        if (o.addMarkers) {
          const markers = [];
          for (const { clip } of allClips(ctx.project)) {
            if (clip.type !== 'media' || clip.assetId !== input.assetId) continue;
            for (const c of res.cuts) { const t = sourceToTimeline(clip, c); if (t !== undefined) markers.push({ t, kind: 'cut' as const, label: 'scene' }); }
          }
          if (markers.length) commands.push(cmd('marker.addMany', { markers }, 'Scene cut markers'));
        }
      }
      return { analysis, commands, data: { cuts: res.cuts, hardCuts: res.hardCuts, black: res.black }, warnings: [] };
    } finally { src.dispose(); }
  },
};
