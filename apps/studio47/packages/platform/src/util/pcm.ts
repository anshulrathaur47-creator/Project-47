/**
 * Decode any browser-decodable audio/video to mono Float32 PCM at 16 kHz (what the ASR models
 * expect). Used when native code cannot decode the file itself (desktop without ffmpeg → `NEEDS_PCM`,
 * or media that only exists in OPFS). Browser-only (OfflineAudioContext).
 */
import { PlatformError, throwIfAborted } from '../errors.ts';

export const ASR_SAMPLE_RATE = 16000;

export async function decodeToMono16k(
  src: Blob | ArrayBuffer,
  opts: { signal?: AbortSignal; range?: [number, number] } = {},
): Promise<{ pcm: Float32Array; sampleRate: number; durationSec: number }> {
  const OAC = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  if (!OAC) throw new PlatformError('UNSUPPORTED', 'Audio decode ke liye browser audio engine chahiye.');
  const buf = src instanceof Blob ? await src.arrayBuffer() : src;
  throwIfAborted(opts.signal);
  let decoded: AudioBuffer;
  try {
    decoded = await new OAC(1, 1, 44100).decodeAudioData(buf.slice(0));
  } catch (e) {
    throw new PlatformError('NO_AUDIO_TRACK', 'Is file ka audio decode nahi ho paya (audio track nahi hai ya format support nahi hai).', { cause: e });
  }
  throwIfAborted(opts.signal);
  const t0 = Math.max(0, opts.range?.[0] ?? 0);
  const t1 = Math.min(decoded.duration, opts.range?.[1] ?? decoded.duration);
  const dur = Math.max(0, t1 - t0);
  const frames = Math.max(1, Math.ceil(dur * ASR_SAMPLE_RATE));
  const ctx = new OAC(1, frames, ASR_SAMPLE_RATE);
  const node = ctx.createBufferSource();
  node.buffer = decoded;
  node.connect(ctx.destination); // multi-channel sources are down-mixed to mono ("speakers" rule)
  node.start(0, t0, dur);
  const out = await ctx.startRendering();
  return { pcm: out.getChannelData(0), sampleRate: ASR_SAMPLE_RATE, durationSec: dur };
}
