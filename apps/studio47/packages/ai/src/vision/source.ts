// Resolve where a vision/scene tool gets its frames from. Order:
//  1. options.pixelSampler  (PixelSampler: raw pixels, e.g. from the analysis worker or tests)
//  2. options.sampler       (FrameSampler: (t) => FrameSource)
//  3. options.frames        (a core FrameProvider from @s47/media, read in 'export' mode)
//  4. ctx.openMedia(ref) → <video> element (main thread only)
import type { AiCtx, AiInput, Asset, FrameProvider, Sec } from '@s47/core';
import { type FrameSampler, type PixelSampler, type VideoInfo, frameProviderSampler, pixelSampler, videoElementSampler } from '../frames.ts';
import { inputAsset, inputRef } from '../util.ts';

export interface ResolvedSource {
  sampler?: FrameSampler;
  pixels?: PixelSampler;
  info: VideoInfo;
  /** Release object URLs / elements created here. */
  dispose(): void;
}

function infoFrom(asset: Asset | undefined, o: Record<string, unknown>, fallback?: Partial<VideoInfo>): VideoInfo {
  const n = (k: string) => (typeof o[k] === 'number' ? (o[k] as number) : undefined);
  return {
    duration: n('duration') ?? asset?.duration ?? fallback?.duration ?? 0,
    fps: n('fps') ?? asset?.fps ?? fallback?.fps ?? 30,
    width: n('width') ?? asset?.width ?? fallback?.width ?? 0,
    height: n('height') ?? asset?.height ?? fallback?.height ?? 0,
  };
}

/** Load a Blob into a muted <video> and wait for metadata. */
export async function loadVideoElement(blob: Blob): Promise<{ video: HTMLVideoElement; url: string }> {
  if (typeof document === 'undefined') throw new Error('No frame source: pass options.sampler / options.frames (workers have no <video>)');
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.crossOrigin = 'anonymous';
  video.src = url;
  await new Promise<void>((res, rej) => {
    video.onloadeddata = () => res();
    video.onerror = () => rej(new Error('video could not be decoded'));
  });
  return { video, url };
}

/** Resolve a frame source for an AiInput (see module comment). */
export async function resolveSource(input: AiInput, ctx: AiCtx, analysisSize?: { width: number; height: number }): Promise<ResolvedSource> {
  const o = input.options ?? {};
  const asset = inputAsset(ctx.project, input.assetId);
  if (typeof o.pixelSampler === 'function') return { pixels: o.pixelSampler as PixelSampler, info: infoFrom(asset, o), dispose() {} };
  if (typeof o.sampler === 'function') {
    const sampler = o.sampler as FrameSampler;
    return { sampler, pixels: analysisSize ? pixelSampler(sampler, analysisSize.width, analysisSize.height) : undefined, info: infoFrom(asset, o), dispose() {} };
  }
  const fp = o.frames as FrameProvider | undefined;
  if (fp && typeof fp.getFrame === 'function' && input.assetId) {
    const sampler = frameProviderSampler(fp, input.assetId, 'export');
    return { sampler, pixels: analysisSize ? pixelSampler(sampler, analysisSize.width, analysisSize.height) : undefined, info: infoFrom(asset, o), dispose() {} };
  }
  const ref = inputRef(ctx.project, input);
  const blob = await ctx.openMedia(ref);
  const { video, url } = await loadVideoElement(blob);
  const info = infoFrom(asset, o, { duration: video.duration, width: video.videoWidth, height: video.videoHeight, fps: 30 });
  const sampler = videoElementSampler(video, info.fps);
  return {
    sampler, pixels: analysisSize ? pixelSampler(sampler, analysisSize.width, analysisSize.height) : undefined, info,
    dispose() { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); },
  };
}

/** Clamp an analysis range to the source. */
export function analysisRange(info: VideoInfo, range?: [Sec, Sec]): [Sec, Sec] {
  const a = Math.max(0, range?.[0] ?? 0);
  const b = Math.min(info.duration || Infinity, range?.[1] ?? info.duration);
  return [a, Number.isFinite(b) ? b : a];
}
