// AiTool plugins (offline, every platform): audio analysis, silence cut, filler cut, denoise.
// They return analysis / Commands only; the caller (assistant executor or UI) applies them.
import { cmd, mergeRanges, type AiCtx, type AiInput, type AiOutput, type AiTool, type Asset, type Command, type MediaClip, type Project, type Sec } from '@s47/core';
import { analyzeAudio, analysisCommand, toAssetAnalysis } from './analysis/analyze.ts';
import { detectSilences } from './analysis/silence.ts';
import { cutSilencesPlan, cutFillersPlan } from './analysis/plans.ts';
import { decodeToPcm } from './mix/decode.ts';
import { mixdown } from './dsp/util.ts';
import { denoise } from './denoise/rnnoise.ts';
import { encodeWav } from './io/wav.ts';
import type { PcmAudio } from './types.ts';

const PLATFORMS: AiTool['platforms'] = ['android', 'windows', 'web'];

function assetOf(input: AiInput, ctx: AiCtx): Asset {
  const a = input.assetId ? ctx.project.assets[input.assetId] : undefined;
  if (!a) throw new Error('Audio tool needs an assetId of a project asset');
  if (a.kind !== 'audio' && !(a.kind === 'video' && a.hasAudio !== false)) throw new Error(`Asset ${a.id} has no audio`);
  return a;
}

async function loadPcm(input: AiInput, ctx: AiCtx, signal: AbortSignal): Promise<{ asset: Asset; pcm: PcmAudio }> {
  const asset = assetOf(input, ctx);
  const blob = await ctx.openMedia(input.ref ?? asset.uri);
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  let pcm = await decodeToPcm(blob);
  if (input.range) {
    const [a, b] = input.range, sr = pcm.sampleRate;
    pcm = { sampleRate: sr, channels: pcm.channels.map((c) => c.slice(Math.max(0, Math.round(a * sr)), Math.min(c.length, Math.round(b * sr)))) };
  }
  return { asset, pcm };
}

/** Every timeline clip that plays `assetId`. */
function clipsOf(p: Project, assetId: string): MediaClip[] {
  return p.tracks.flatMap((t) => t.clips.filter((c): c is MediaClip => c.type === 'media' && c.assetId === assetId));
}

const opt = <T>(o: Record<string, unknown> | undefined, k: string, d: T): T => (o && o[k] !== undefined ? (o[k] as T) : d);
const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

function rangesToCommands(ranges: [Sec, Sec][], label: string, dryRun: boolean): Command[] {
  if (dryRun || !ranges.length) return [];
  return [cmd('deleteRanges', { ranges: ranges.map(([a, b]) => [round6(a), round6(b)] as [Sec, Sec]), ripple: true }, label)];
}

export const audioAnalyzeTool: AiTool = {
  id: 'audio-analyze', name: 'Beat, tempo, silence aur loudness', offline: true, platforms: PLATFORMS, models: [],
  async run(input, ctx, signal, onProgress) {
    const { asset, pcm } = await loadPcm(input, ctx, signal);
    const a = analyzeAudio(pcm, undefined, { onProgress, tempo: { tapBpm: opt<number | undefined>(input.options, 'tapBpm', undefined) } });
    const warnings: string[] = [];
    if (a.octaveAmbiguous) warnings.push(`Tempo ${a.bpm} BPM: half/double time is almost as likely, tap tempo se confirm karein`);
    return { analysis: toAssetAnalysis(a), commands: [analysisCommand(asset.id, a)], data: a, warnings };
  },
};

export const silenceCutTool: AiTool = {
  id: 'silence-cut', name: 'Silence kaato', offline: true, platforms: PLATFORMS, models: [],
  async run(input, ctx, signal, onProgress): Promise<AiOutput> {
    const { asset, pcm } = await loadPcm({ ...input, range: undefined }, ctx, signal);
    onProgress(0.3);
    const res = detectSilences(mixdown(pcm), pcm.sampleRate, {
      minDuration: opt(input.options, 'minDuration', 0.35), pad: opt(input.options, 'pad', 0.08),
    });
    onProgress(0.8);
    const clips = clipsOf(ctx.project, asset.id);
    const cutOpts = { minCut: opt(input.options, 'minCut', 0.1), keep: opt(input.options, 'keep', 0), edges: opt(input.options, 'edges', true) };
    const ranges = clips.length ? mergeRanges(clips.flatMap((c) => cutSilencesPlan(res, { ...cutOpts, clip: c }))) : cutSilencesPlan(res, cutOpts);
    const dry = opt(input.options, 'dry_run', opt(input.options, 'dryRun', false));
    onProgress(1);
    const removed = ranges.reduce((s, [a, b]) => s + b - a, 0);
    return {
      analysis: { silences: res.silences.map((s) => [s.cutStart, s.cutEnd] as [Sec, Sec]) },
      commands: rangesToCommands(ranges, 'Silence cut', dry),
      data: { ranges, removedSeconds: Math.round(removed * 1000) / 1000, noiseFloorDb: res.noiseFloorDb },
      warnings: clips.length ? [] : ['Asset timeline par nahi hai: ranges asset time mein hain'],
    };
  },
};

export const fillerCutTool: AiTool = {
  id: 'filler-cut', name: 'Filler words kaato (um, matlab, toh…)', offline: true, platforms: PLATFORMS, models: [],
  async run(input, ctx, _signal, onProgress) {
    const asset = assetOf(input, ctx);
    const words = ctx.project.analysis[asset.id]?.words;
    if (!words?.length) return { warnings: ['Pehle captions / ASR chalayein: words nahi mile'], data: { ranges: [] } };
    const fopts = { aggressive: opt(input.options, 'aggressive', false), extra: opt<string[]>(input.options, 'extra', []) };
    const clips = clipsOf(ctx.project, asset.id);
    const ranges = clips.length ? mergeRanges(clips.flatMap((c) => cutFillersPlan(words, { ...fopts, clip: c }))) : cutFillersPlan(words, fopts);
    onProgress(1);
    return { commands: rangesToCommands(ranges, 'Filler cut', opt(input.options, 'dry_run', opt(input.options, 'dryRun', false))), data: { ranges } };
  },
};

export const denoiseTool: AiTool = {
  id: 'denoise', name: 'Noise hatao (RNNoise)', offline: true, platforms: PLATFORMS, models: [],
  async run(input, ctx, signal, onProgress) {
    const { asset, pcm } = await loadPcm(input, ctx, signal);
    const r = await denoise(pcm, undefined, { mix: opt(input.options, 'mix', 1), onProgress, signal });
    const wav = new Blob([encodeWav(r.pcm, { float: true })], { type: 'audio/wav' });
    return { data: { wav, sourceAssetId: asset.id, name: asset.name.replace(/\.[^.]+$/, '') + '_denoised.wav', vad: r.vad, vadStep: r.vadStep } };
  },
};

export const AUDIO_TOOLS: readonly AiTool[] = [audioAnalyzeTool, silenceCutTool, fillerCutTool, denoiseTool];
