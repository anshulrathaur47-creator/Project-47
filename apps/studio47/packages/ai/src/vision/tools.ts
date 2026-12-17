// AiTools built on the vision modules: 'face-track', 'reframe' and 'bg-remove'.
// Frames come from vision/source.ts (injected sampler, FrameProvider or a <video> element);
// detectors/segmenters are MediaPipe on this thread by default, or injected (vision-worker client).
import type { AiCtx, AiInput, AiOutput, AiTool, Command, Id, MediaClip, Project, Sec } from '@s47/core';
import { cmd } from '@s47/core';
import { modelRef } from '../models.ts';
import { ALL_PLATFORMS, opt, subProgress, throwIfAborted } from '../util.ts';
import { detectScenes } from '../scene/detect.ts';
import { analysisRange, resolveSource, type ResolvedSource } from './source.ts';
import { createVisionDetectors, primaryFace, toAnalysisTrack, trackFaces, type FaceDetectorLike, type FaceSample } from './faceTrack.ts';
import { clipsOfAsset, planReframe, reframeCommands, simplifyKeys, type CropKey, type TargetAspect } from './reframe.ts';
import { createSegmenterRunner, segmentRange, type SegmenterLike, type SegmenterModel } from './segment.ts';
import { MatteCache } from './matteCache.ts';

/** Shared matte cache used when the caller does not pass `options.cache` (the compositor reads it). */
export const defaultMatteCache = new MatteCache({ maxEntries: 600 });

/** Statistics of a face-tracking pass. */
export interface FaceTrackStats { samples: number; withFace: number; fromPose: number; faceRatio: number; meanFaceH: number }

/** Summarise face samples (how often a subject was found and by which model). */
export function faceStats(samples: readonly FaceSample[]): FaceTrackStats {
  let withFace = 0, fromPose = 0, hSum = 0;
  for (const s of samples) {
    const f = primaryFace(s.faces);
    if (!f) continue;
    withFace++; hSum += f.box.h;
    if (f.source === 'pose') fromPose++;
  }
  return { samples: samples.length, withFace, fromPose, faceRatio: samples.length ? withFace / samples.length : 0, meanFaceH: withFace ? hSum / withFace : 0 };
}

async function getDetectors(ctx: AiCtx, o: Record<string, unknown>): Promise<{ face: FaceDetectorLike; pose?: FaceDetectorLike; close(): void }> {
  const inj = o.detectors as { face: FaceDetectorLike; pose?: FaceDetectorLike } | undefined;
  if (inj?.face) return { face: inj.face, pose: inj.pose, close() { /* owned by the caller */ } };
  return createVisionDetectors(ctx, o);
}

/** Run face tracking for an input (shared by face-track and reframe). */
async function runFaceTrack(input: AiInput, ctx: AiCtx, src: ResolvedSource, signal: AbortSignal, onProgress: (p: number) => void): Promise<FaceSample[]> {
  const o = input.options ?? {};
  if (Array.isArray(o.faces)) return o.faces as FaceSample[];
  if (!src.sampler) throw new Error('face tracking needs image frames (options.sampler / options.frames / openMedia)');
  const [from, to] = analysisRange(src.info, input.range);
  if (!(to > from)) throw new Error('face tracking: unknown or empty duration (pass options.duration)');
  const det = await getDetectors(ctx, o);
  try {
    return await trackFaces(src.sampler, det, {
      from, to, fps: src.info.fps || 30, stride: opt(o, 'stride', 3), width: opt(o, 'detectWidth', 320), signal, onProgress,
    });
  } finally { det.close(); }
}

export const faceTrackTool: AiTool = {
  id: 'face-track',
  name: 'Face tracking',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('blaze_face_short_range'), modelRef('pose_landmarker_lite')],
  /** input: `assetId` (+ `range`); options: sampler/frames, `stride` (3), `detectWidth` (320), `detectors`, `pose` (true). */
  async run(input, ctx, signal, onProgress) {
    const src = await resolveSource(input, ctx);
    try {
      const samples = await runFaceTrack(input, ctx, src, signal, onProgress);
      throwIfAborted(signal);
      const faceTrack = toAnalysisTrack(samples);
      const commands: Command[] = input.assetId ? [cmd('analysis.set', { assetId: input.assetId, analysis: { faceTrack } }, 'Face track')] : [];
      const stats = faceStats(samples);
      const warnings = stats.withFace === 0 ? ['Koi chehra nahi mila (no face found)'] : [];
      return { analysis: { faceTrack }, commands, data: { samples, stats }, warnings };
    } finally { src.dispose(); }
  },
};

/** Options of the reframe tool (all optional). */
export interface ReframeToolOptions {
  /** Target aspect (default: the project aspect). */
  aspect?: TargetAspect;
  /** Media clips to reframe (default: every clip of the asset). */
  clipIds?: Id[];
  zoom?: number; deadZone?: number; faceY?: number;
  /** Scene cuts (source s). Default: analysis.cuts of the asset, else detected here (`detectCuts` default true). */
  cuts?: Sec[];
  detectCuts?: boolean;
  /** Pre-computed face samples (skips detection). */
  faces?: FaceSample[];
  /** RDP tolerance for keyframe reduction (normalised, default 0.0015; 0 keeps every sample). */
  simplify?: number;
}

/** Source aspect from the resolved info, the asset, or 16:9. */
function srcAspectOf(src: ResolvedSource, p: Project, assetId?: Id): number {
  const a = assetId ? p.assets[assetId] : undefined;
  const w = src.info.width || a?.width || 16, h = src.info.height || a?.height || 9;
  return w / h;
}

export const reframeTool: AiTool = {
  id: 'reframe',
  name: 'Auto reframe (16:9 → 9:16 / 1:1 / 4:5)',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('blaze_face_short_range'), modelRef('pose_landmarker_lite')],
  /**
   * input: `assetId`; options: {@link ReframeToolOptions} + frame source options. Output: `analysis.faceTrack`,
   * `param.set`/`keyframe.add` commands on `crop` of every targeted media clip, `data.keys` (source-time crops).
   */
  async run(input, ctx, signal, onProgress) {
    const o = (input.options ?? {}) as ReframeToolOptions & Record<string, unknown>;
    const src = await resolveSource(input, ctx, { width: 160, height: 90 });
    try {
      const samples = await runFaceTrack(input, ctx, src, signal, subProgress(onProgress, 0, 0.7));
      throwIfAborted(signal);
      let cuts = o.cuts ?? (input.assetId ? ctx.project.analysis[input.assetId]?.cuts : undefined);
      const commands: Command[] = [];
      if (!cuts && o.detectCuts !== false && src.pixels && src.info.duration > 0) {
        const [from, to] = analysisRange(src.info, input.range);
        const sc = await detectScenes(src.pixels, { duration: to, from, fps: src.info.fps || 30 }, subProgress(onProgress, 0.7, 0.9), signal);
        cuts = sc.cuts;
        if (input.assetId) commands.push(cmd('analysis.set', { assetId: input.assetId, analysis: { cuts } }, 'Scene cuts'));
      }
      const aspect = o.aspect ?? ctx.project.format.aspect;
      const keys0 = planReframe(samples, { srcAspect: srcAspectOf(src, ctx.project, input.assetId), target: aspect, deadZone: o.deadZone, zoom: o.zoom, faceY: o.faceY, cuts: cuts ?? [] });
      const keys: CropKey[] = o.simplify === 0 ? keys0 : simplifyKeys(keys0, o.simplify ?? 0.0015);
      const faceTrack = toAnalysisTrack(samples);
      if (input.assetId) commands.push(cmd('analysis.set', { assetId: input.assetId, analysis: { faceTrack } }, 'Face track'));
      const clips: MediaClip[] = input.assetId ? clipsOfAsset(ctx.project, input.assetId).filter((c) => !o.clipIds || o.clipIds.includes(c.id)) : [];
      for (const c of clips) commands.push(...reframeCommands(c, keys));
      const stats = faceStats(samples);
      const warnings: string[] = [];
      if (!stats.withFace) warnings.push('Koi chehra nahi mila: crop centre mein rakha (no face found)');
      else if (stats.faceRatio < 0.5) warnings.push(`Sirf ${Math.round(stats.faceRatio * 100)}% frames mein chehra mila`);
      if (input.assetId && !clips.length) warnings.push('Is asset ka koi clip timeline par nahi hai: sirf analysis save hua');
      onProgress(1);
      return { analysis: { faceTrack, ...(cuts ? { cuts } : {}) }, commands, data: { keys, keysRaw: keys0.length, stats, aspect }, warnings };
    } finally { src.dispose(); }
  },
};

/** Options of the bg-remove tool. */
export interface BgRemoveOptions {
  model?: SegmenterModel;
  /** Matte mode set on the asset's media clips (default 'person'; 'none' leaves clips untouched). */
  matte?: 'person' | 'invert-person' | 'none';
  clipIds?: Id[];
  stride?: number; width?: number; featherPx?: number; emaAlpha?: number;
  cache?: MatteCache;
  segmenter?: SegmenterLike;
}

export const bgRemoveTool: AiTool = {
  id: 'bg-remove',
  name: 'Background remove / person matte',
  offline: true,
  platforms: ALL_PLATFORMS,
  models: [modelRef('selfie_segmenter'), modelRef('selfie_segmenter_landscape')],
  /**
   * input: `assetId` (+ `range`); options: {@link BgRemoveOptions}. Mattes go to the MatteCache
   * (`options.cache` or {@link defaultMatteCache}); commands set `matte` on the asset's media clips.
   */
  async run(input, ctx, signal, onProgress) {
    const o = (input.options ?? {}) as BgRemoveOptions & Record<string, unknown>;
    const src = await resolveSource(input, ctx);
    let seg: SegmenterLike | undefined;
    try {
      seg = o.segmenter ?? await createSegmenterRunner(ctx, o.model ?? 'auto', srcAspectOf(src, ctx.project, input.assetId), o);
      if (!src.sampler) throw new Error('bg-remove needs image frames');
      const [from, to] = analysisRange(src.info, input.range);
      if (!(to > from)) throw new Error('bg-remove: unknown or empty duration (pass options.duration)');
      const cache = o.cache ?? defaultMatteCache;
      const assetId = input.assetId ?? `ref:${input.ref?.path ?? 'media'}`;
      const cuts = input.assetId ? ctx.project.analysis[input.assetId]?.cuts : undefined;
      const r = await segmentRange(src.sampler, seg, {
        assetId, from, to, fps: src.info.fps || 30, stride: o.stride, width: o.width, featherPx: o.featherPx, emaAlpha: o.emaAlpha,
        outWidth: ctx.project.format.width, cuts, cache, signal, onProgress,
      });
      throwIfAborted(signal);
      const commands: Command[] = [];
      const mode = o.matte ?? 'person';
      if (input.assetId && mode !== 'none') {
        for (const c of clipsOfAsset(ctx.project, input.assetId)) {
          if (o.clipIds && !o.clipIds.includes(c.id)) continue;
          commands.push(cmd('clip.update', { id: c.id, patch: { matte: mode } }, 'Background remove'));
        }
      }
      const warnings = r.coverage < 0.01 ? ['Frame mein koi insaan nahi dikha (matte almost empty)'] : [];
      return { commands, data: { frames: r.mattes.length, coverage: r.coverage, cache, assetId, model: (seg as { model?: string }).model }, warnings };
    } finally { if (seg && seg !== o.segmenter) seg.close?.(); src.dispose(); }
  },
};
