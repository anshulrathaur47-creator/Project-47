/**
 * Media probing: container/track metadata via mediabunny `Input`, images via `createImageBitmap`,
 * fonts by extension, plus a cheap relink fingerprint.
 */
import { ALL_FORMATS, EncodedPacketSink, Input } from 'mediabunny';
import type { Asset, Id, MediaRef, Sec } from '@s47/core';
import { inputMime, inputName, inputSize, readRange, toSource, type MediaInput } from './source.ts';
import { sha1Hex } from './util/sha1.ts';

/** Bytes hashed from each end of the file for the fingerprint. */
export const FINGERPRINT_EDGE = 64 * 1024;

/**
 * Content fingerprint used to relink media: `sha1(size as u64 LE ‖ first 64 KB ‖ last 64 KB)` in hex,
 * prefixed with `s1:` so the scheme can evolve. Files ≤ 128 KB are hashed whole (size ‖ bytes).
 * Reads at most 128 KB, so it is fast even for huge files.
 */
export async function fingerprint(src: MediaInput, fetchFn?: typeof fetch): Promise<string> {
  const size = await inputSize(src, fetchFn);
  const head = await readRange(src, 0, Math.min(size, FINGERPRINT_EDGE), fetchFn);
  const tail = size > 2 * FINGERPRINT_EDGE
    ? await readRange(src, size - FINGERPRINT_EDGE, size, fetchFn)
    : size > FINGERPRINT_EDGE ? await readRange(src, FINGERPRINT_EDGE, size, fetchFn) : new Uint8Array(0);
  const buf = new Uint8Array(8 + head.length + tail.length);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, size >>> 0, true);
  dv.setUint32(4, Math.floor(size / 0x100000000), true);
  buf.set(head, 8);
  buf.set(tail, 8 + head.length);
  return 's1:' + (await sha1Hex(buf));
}

export type ProbedKind = Asset['kind'];

/** Everything we learn from a file. Superset of the {@link Asset} fields. */
export interface ProbeResult {
  kind: ProbedKind;
  name: string;
  mimeType?: string;
  size: number;
  fingerprint: string;
  /** Seconds. Undefined for still images and fonts. */
  duration?: Sec;
  /** Display size (after rotation metadata). */
  width?: number;
  height?: number;
  /** Average frame rate (snapped to common NTSC/PAL rates when within 0.1%). */
  fps?: number;
  /** True when the frame rate varies by more than ~2% across the probed packets. */
  vfr?: boolean;
  hasAudio?: boolean;
  /** Clockwise rotation from container metadata (already applied to width/height). */
  rotation?: 0 | 90 | 180 | 270;
  /** Video codec (mediabunny name, e.g. 'avc', 'hevc', 'vp9') or audio codec for audio-only files. */
  codec?: string;
  /** RFC 6381 codec parameter string, when known (e.g. 'avc1.64001f'). */
  codecString?: string;
  audioCodec?: string;
  sampleRate?: number;
  channels?: number;
  /** Whether this browser can decode the primary video/audio track. */
  canDecode?: boolean;
  /** First timestamp in seconds: 0 for most files, slightly negative with AAC encoder priming, > 0 for some
   *  MPEG-TS / trimmed files (source times are absolute, so the frame provider clamps to it). */
  startTime?: Sec;
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif|bmp|svg|ico|heic|heif)$/i;
const FONT_EXT = /\.(ttf|otf|woff2?|ttc)$/i;
const LOTTIE_EXT = /\.(lottie|json)$/i;
const COMMON_FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 90, 100, 119.88, 120, 240];

/** Snap a measured frame rate to a common one when within 0.1 %, else round to 3 decimals. */
export function snapFps(fps: number): number {
  if (!Number.isFinite(fps) || fps <= 0) return 0;
  for (const c of COMMON_FPS) if (Math.abs(fps - c) / c < 0.001) return c;
  return Math.round(fps * 1000) / 1000;
}

function classifyByName(name: string, mime?: string): ProbedKind | undefined {
  if (mime?.startsWith('image/') || IMAGE_EXT.test(name)) return 'image';
  if (mime?.startsWith('font/') || FONT_EXT.test(name)) return 'font';
  if (LOTTIE_EXT.test(name)) return 'lottie';
  return undefined;
}

/** Decode an image input to an ImageBitmap (Blob/bytes directly; URLs via fetch). */
export async function decodeImage(src: MediaInput, opts?: ImageBitmapOptions, fetchFn: typeof fetch = fetch): Promise<ImageBitmap> {
  let blob: Blob;
  if (typeof Blob !== 'undefined' && src instanceof Blob) blob = src;
  else if (typeof src === 'string' || src instanceof URL) blob = await (await fetchFn(String(src))).blob();
  else blob = new Blob([src as BlobPart]);
  return createImageBitmap(blob, { imageOrientation: 'from-image', ...opts });
}

export interface ProbeOptions {
  /** Override the name used for classification and the result. */
  name?: string;
  /** Force a kind (skips classification). */
  kind?: ProbedKind;
  /** Packets to sample for the frame-rate estimate (default 240). */
  fpsPackets?: number;
  fetchFn?: typeof fetch;
}

/**
 * Probe a media file. Video/audio go through mediabunny (`Input` with all formats); stills through
 * `createImageBitmap`; fonts and Lottie only get name/size/fingerprint. Throws on unreadable media.
 */
export async function probeMedia(src: MediaInput, opts: ProbeOptions = {}): Promise<ProbeResult> {
  const name = opts.name ?? inputName(src) ?? 'media';
  const mimeType = inputMime(src);
  const [size, fp] = await Promise.all([inputSize(src, opts.fetchFn), fingerprint(src, opts.fetchFn)]);
  const base = { name, mimeType, size, fingerprint: fp };
  const hinted = opts.kind ?? classifyByName(name, mimeType);

  if (hinted === 'font' || hinted === 'lottie') return { ...base, kind: hinted };
  if (hinted === 'image') {
    const bmp = await decodeImage(src, undefined, opts.fetchFn);
    const r: ProbeResult = { ...base, kind: 'image', width: bmp.width, height: bmp.height, canDecode: true };
    bmp.close();
    return r;
  }

  const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) {
      // Unknown container: maybe an image without a telling name/MIME.
      try {
        const bmp = await decodeImage(src, undefined, opts.fetchFn);
        const r: ProbeResult = { ...base, kind: 'image', width: bmp.width, height: bmp.height, canDecode: true };
        bmp.close();
        return r;
      } catch { throw new Error(`Unsupported media: ${name}`); }
    }
    const fmtMime = await input.getMimeType().catch(() => undefined);
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const tracks = [video, audio].filter((t) => !!t) as NonNullable<typeof video | typeof audio>[];
    const duration = await input.computeDuration(tracks);
    const startTime = await input.getFirstTimestamp(tracks).catch(() => 0);
    const r: ProbeResult = { ...base, mimeType: mimeType ?? fmtMime, kind: video ? 'video' : 'audio', duration: Math.max(0, duration), hasAudio: !!audio, startTime };
    if (audio) {
      r.audioCodec = (await audio.getCodec()) ?? undefined;
      r.sampleRate = await audio.getSampleRate();
      r.channels = await audio.getNumberOfChannels();
    }
    if (video) {
      r.codec = (await video.getCodec()) ?? undefined;
      r.codecString = (await video.getCodecParameterString().catch(() => null)) ?? undefined;
      r.width = await video.getDisplayWidth();
      r.height = await video.getDisplayHeight();
      r.rotation = await video.getRotation();
      r.canDecode = await video.canDecode().catch(() => false);
      const stats = await video.computePacketStats(opts.fpsPackets ?? 240);
      r.fps = snapFps(stats.averagePacketRate);
      r.vfr = await detectVfr(input, opts.fpsPackets ?? 240).catch(() => false);
      if (!r.fps && duration > 0) r.fps = snapFps(stats.packetCount / duration);
    } else if (audio) {
      r.codec = r.audioCodec;
      r.canDecode = await audio.canDecode().catch(() => false);
    }
    return r;
  } finally {
    input.dispose();
  }
}

/** Frame-duration spread test over the first packets (see {@link isVfrTimestamps}). */
async function detectVfr(input: Input, maxPackets: number): Promise<boolean> {
  const track = await input.getPrimaryVideoTrack();
  if (!track) return false;
  const sink = new EncodedPacketSink(track);
  const ts: number[] = [];
  for await (const p of sink.packets(undefined, undefined, { metadataOnly: true })) {
    ts.push(p.timestamp);
    if (ts.length >= maxPackets) break;
  }
  return isVfrTimestamps(ts);
}

/**
 * VFR test on presentation timestamps (seconds, any order): VFR when a frame duration deviates from
 * the median by more than 2 % AND by more than 1.5 ms. The absolute floor keeps CFR files with a
 * coarse 1 ms timescale (WebM/MKV, some muxers: 30 fps = 33, 33, 34 ms…) from reading as VFR.
 */
export function isVfrTimestamps(timestamps: readonly number[]): boolean {
  if (timestamps.length < 4) return false;
  const ts = [...timestamps].sort((a, b) => a - b);
  const d: number[] = [];
  for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
  const med = [...d].sort((a, b) => a - b)[d.length >> 1];
  if (!(med > 0)) return false;
  return d.some((x) => Math.abs(x - med) > Math.max(0.02 * med, 0.0015));
}

/** Build an {@link Asset} (frozen contract fields only) from a probe result. */
export function assetFromProbe(p: ProbeResult, ref: { id: Id; uri: MediaRef; name?: string; bundled?: boolean }): Asset {
  const a: Asset = { id: ref.id, kind: p.kind, name: ref.name ?? p.name, uri: ref.uri, fingerprint: p.fingerprint };
  if (p.duration !== undefined) a.duration = p.duration;
  if (p.width !== undefined) a.width = p.width;
  if (p.height !== undefined) a.height = p.height;
  if (p.fps) a.fps = p.fps;
  if (p.kind === 'video' || p.kind === 'audio') a.hasAudio = !!p.hasAudio;
  if (ref.bundled) a.bundled = true;
  return a;
}
