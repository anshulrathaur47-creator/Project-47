/**
 * Native ffmpeg (Windows/Electron, BtbN win64-gpl-shared) argument builders. The platform package
 * runs the process (`S47FfmpegApi.run(args, onProgress)` adds `-progress pipe:1 -nostats`); this
 * module only decides WHAT to run, so it is pure and unit-tested.
 *
 * Uses:
 * - Re-encode a WebCodecs master to HEVC / ProRes / a hardware H.264 encoder (NVENC/QSV/AMF).
 * - Enforce a hard size cap (two-pass not needed: VBR with maxrate/bufsize).
 */
import type { ExportSettings } from '@s47/core';

export type NativeVideoEncoder = 'h264_nvenc' | 'h264_qsv' | 'h264_amf' | 'libx264' | 'hevc_nvenc' | 'hevc_qsv' | 'hevc_amf' | 'libx265' | 'prores_ks';

/** Preference order per codec family (hardware first, software last). */
export const ENCODER_PREFERENCE: Record<'avc' | 'hevc' | 'prores', NativeVideoEncoder[]> = {
  avc: ['h264_nvenc', 'h264_qsv', 'h264_amf', 'libx264'],
  hevc: ['hevc_nvenc', 'hevc_qsv', 'hevc_amf', 'libx265'],
  prores: ['prores_ks'],
};

/** First working encoder for a codec, given the list from `S47FfmpegApi.encoders()`. */
export function pickNativeEncoder(codec: 'avc' | 'hevc' | 'prores', working: readonly string[]): NativeVideoEncoder | undefined {
  return ENCODER_PREFERENCE[codec].find((e) => working.includes(e));
}

/** Encoder-specific rate-control flags for a VBR target with a peak cap. */
export function rateControlArgs(enc: NativeVideoEncoder, s: Pick<ExportSettings, 'videoBitrate' | 'maxBitrate' | 'fps'>): string[] {
  const b = String(Math.round(s.videoBitrate)), m = String(Math.round(s.maxBitrate)), buf = String(Math.round(s.maxBitrate * 2));
  const g = String(Math.round(s.fps * 2));
  switch (enc) {
    case 'h264_nvenc': case 'hevc_nvenc':
      return ['-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-b:v', b, '-maxrate', m, '-bufsize', buf, '-g', g, '-bf', '2', '-spatial-aq', '1'];
    case 'h264_qsv': case 'hevc_qsv':
      return ['-preset', 'medium', '-b:v', b, '-maxrate', m, '-bufsize', buf, '-g', g, '-look_ahead', '0'];
    case 'h264_amf': case 'hevc_amf':
      return ['-quality', 'quality', '-rc', 'vbr_peak', '-b:v', b, '-maxrate', m, '-bufsize', buf, '-g', g];
    case 'libx264':
      return ['-preset', 'medium', '-b:v', b, '-maxrate', m, '-bufsize', buf, '-g', g, '-profile:v', 'high'];
    case 'libx265':
      return ['-preset', 'medium', '-b:v', b, '-maxrate', m, '-bufsize', buf, '-g', g, '-tag:v', 'hvc1'];
    case 'prores_ks':
      return ['-profile:v', '3', '-vendor', 'apl0'];
  }
}

export interface TranscodeRequest {
  input: string; output: string;
  settings: Pick<ExportSettings, 'width' | 'height' | 'fps' | 'videoBitrate' | 'maxBitrate' | 'audioBitrate'>;
  encoder: NativeVideoEncoder;
  /** Copy the audio stream instead of re-encoding (default true when the master already has AAC). */
  copyAudio?: boolean;
}

/** Full argument list for a transcode (the platform adds progress flags). */
export function nativeTranscodeArgs(r: TranscodeRequest): string[] {
  const { settings: s, encoder } = r;
  const prores = encoder === 'prores_ks';
  const pix = prores ? 'yuv422p10le' : 'yuv420p';
  const vf = `scale=${s.width}:${s.height}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${s.width}:${s.height}:(ow-iw)/2:(oh-ih)/2,fps=${s.fps},format=${pix}`;
  const audio = prores ? ['-c:a', 'pcm_s16le'] : r.copyAudio === false ? ['-c:a', 'aac', '-b:a', String(s.audioBitrate), '-ar', '48000', '-ac', '2'] : ['-c:a', 'copy'];
  return ['-y', '-hide_banner', '-i', r.input, '-map', '0:v:0', '-map', '0:a:0?', '-vf', vf, '-c:v', encoder, ...rateControlArgs(encoder, s),
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    ...audio, ...(prores ? [] : ['-movflags', '+faststart']), r.output];
}

export interface FfmpegProgress { outTimeSec: number; frame: number; speed: number; done: boolean }

/** Parse one `-progress pipe:1` block (key=value lines). Unknown keys are ignored. */
export function parseFfmpegProgress(block: string): FfmpegProgress {
  const kv = new Map<string, string>();
  for (const line of block.split(/\r?\n/)) { const i = line.indexOf('='); if (i > 0) kv.set(line.slice(0, i).trim(), line.slice(i + 1).trim()); }
  const us = Number(kv.get('out_time_us') ?? kv.get('out_time_ms'));
  let outTimeSec = Number.isFinite(us) ? us / 1e6 : 0;
  const ot = kv.get('out_time');
  if ((!Number.isFinite(us) || us < 0) && ot) {
    const m = ot.match(/(\d+):(\d+):([\d.]+)/);
    if (m) outTimeSec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  return { outTimeSec: Math.max(0, outTimeSec), frame: Number(kv.get('frame') ?? 0) || 0, speed: parseFloat(kv.get('speed') ?? '0') || 0, done: kv.get('progress') === 'end' };
}
