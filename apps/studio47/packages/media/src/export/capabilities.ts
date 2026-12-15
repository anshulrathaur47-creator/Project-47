/**
 * Encoder capability probing with the retry ladder from BRIEF §1.11 / §3.5:
 * video: requested size with prefer-hardware → no-preference → 16-aligned size (1080 → 1088) with
 * prefer-hardware → no-preference → (caller falls back to ffmpeg.wasm);
 * audio: native AAC → WASM AAC (`registerAacEncoder()`) → Opus (last resort, flagged).
 * Probe functions are injectable so tests (and odd WebViews) can force each branch.
 */
import { canEncodeAudio as mbCanEncodeAudio, canEncodeVideo as mbCanEncodeVideo } from 'mediabunny';
import { ensureWasmAac } from './aacFallback.ts';

export type VideoCodecId = 'avc' | 'hevc';
export type HwPref = 'prefer-hardware' | 'no-preference' | 'prefer-software';

export interface VideoProbeRequest { codec: VideoCodecId; width: number; height: number; fps: number; bitrate: number }
export interface VideoEncodePlan {
  codec: VideoCodecId;
  /** Encoded size (may be 16-aligned, e.g. 1088x1920 for a 1080x1920 canvas). */
  width: number; height: number;
  hardwareAcceleration: HwPref;
  /** True when the size had to be aligned (the frame is scaled by < 1.5 % to fill it). */
  aligned: boolean;
  /** Ladder step that succeeded (0-based) and every attempt made, for the export report. */
  step: number;
  attempts: { width: number; height: number; hardwareAcceleration: HwPref; ok: boolean }[];
}
export type CanEncodeVideoFn = (codec: VideoCodecId, o: { width: number; height: number; bitrate: number; frameRate: number; hardwareAcceleration: HwPref }) => Promise<boolean>;
export type CanEncodeAudioFn = (codec: 'aac' | 'opus', o: { numberOfChannels: number; sampleRate: number; bitrate: number }) => Promise<boolean>;

/** Round up to a multiple of `n`. */
export const alignUp = (x: number, n = 16) => Math.ceil(x / n) * n;

/** The ladder of (size, hw) configs tried for a request. Exported for tests. */
export function videoLadder(req: Pick<VideoProbeRequest, 'width' | 'height'>): { width: number; height: number; hardwareAcceleration: HwPref }[] {
  const steps: { width: number; height: number; hardwareAcceleration: HwPref }[] = [
    { width: req.width, height: req.height, hardwareAcceleration: 'prefer-hardware' },
    { width: req.width, height: req.height, hardwareAcceleration: 'no-preference' },
  ];
  const aw = alignUp(req.width), ah = alignUp(req.height);
  if (aw !== req.width || ah !== req.height) {
    steps.push({ width: aw, height: ah, hardwareAcceleration: 'prefer-hardware' }, { width: aw, height: ah, hardwareAcceleration: 'no-preference' });
  }
  return steps;
}

/** Walk the video ladder; returns the first config the encoder accepts, or null (→ ffmpeg.wasm). */
export async function planVideoEncoder(req: VideoProbeRequest, probe: CanEncodeVideoFn = defaultVideoProbe): Promise<VideoEncodePlan | null> {
  const attempts: VideoEncodePlan['attempts'] = [];
  const ladder = videoLadder(req);
  for (let i = 0; i < ladder.length; i++) {
    const s = ladder[i];
    let ok = false;
    try { ok = await probe(req.codec, { ...s, bitrate: req.bitrate, frameRate: req.fps }); } catch { ok = false; }
    attempts.push({ ...s, ok });
    if (ok) return { codec: req.codec, ...s, aligned: s.width !== req.width || s.height !== req.height, step: i, attempts };
  }
  return null;
}

const defaultVideoProbe: CanEncodeVideoFn = (codec, o) => mbCanEncodeVideo(codec, o);
const defaultAudioProbe: CanEncodeAudioFn = (codec, o) => mbCanEncodeAudio(codec, o);

export interface AudioEncodePlan {
  codec: 'aac' | 'opus';
  /** 'native' WebCodecs, 'wasm' = @mediabunny/aac-encoder registered as a custom encoder. */
  encoder: 'native' | 'wasm';
  sampleRate: number; channels: number; bitrate: number;
  warnings: string[];
}

/**
 * Pick the audio encoder. `probe` answers "does the platform encode this natively?"; when AAC is not
 * native the WASM AAC encoder is registered and re-checked with mediabunny's own probe.
 */
export async function planAudioEncoder(
  o: { sampleRate?: number; channels?: number; bitrate?: number } = {},
  deps: { probe?: CanEncodeAudioFn; registerAac?: () => void; verify?: CanEncodeAudioFn } = {},
): Promise<AudioEncodePlan | null> {
  const cfg = { sampleRate: o.sampleRate ?? 48000, numberOfChannels: o.channels ?? 2, bitrate: o.bitrate ?? 192_000 };
  const probe = deps.probe ?? defaultAudioProbe;
  const verify = deps.verify ?? defaultAudioProbe;
  const base = { sampleRate: cfg.sampleRate, channels: cfg.numberOfChannels, bitrate: cfg.bitrate };
  if (await probe('aac', cfg).catch(() => false)) return { codec: 'aac', encoder: 'native', ...base, warnings: [] };
  (deps.registerAac ?? ensureWasmAac)();
  if (await verify('aac', cfg).catch(() => false)) return { codec: 'aac', encoder: 'wasm', ...base, warnings: ['Native AAC encoder nahi mila; WASM AAC use ho raha hai (thoda slow).'] };
  if (await verify('opus', cfg).catch(() => false)) {
    return { codec: 'opus', encoder: 'native', ...base, warnings: ['AAC encoder nahi mila; audio Opus mein hai. Instagram pe upload se pehle check karein.'] };
  }
  return null;
}

/** One-shot capability report for the export dialog / diagnostics. */
export interface CapabilityReport {
  webcodecs: boolean; avc1080x1920: VideoEncodePlan | null; hevc1080x1920: boolean; aacNative: boolean; opus: boolean;
}
export async function probeCapabilities(): Promise<CapabilityReport> {
  const webcodecs = typeof VideoEncoder !== 'undefined';
  const avc = webcodecs ? await planVideoEncoder({ codec: 'avc', width: 1080, height: 1920, fps: 30, bitrate: 10_000_000 }) : null;
  const hevc = webcodecs ? await mbCanEncodeVideo('hevc', { width: 1080, height: 1920, bitrate: 10_000_000 }).catch(() => false) : false;
  const aacNative = await mbCanEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192_000 }).catch(() => false);
  const opus = await mbCanEncodeAudio('opus', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 }).catch(() => false);
  return { webcodecs, avc1080x1920: avc, hevc1080x1920: hevc, aacNative, opus };
}
