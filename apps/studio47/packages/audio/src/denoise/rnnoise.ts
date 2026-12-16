// Noise reduction with RNNoise (Xiph/Jean-Marc Valin's recurrent noise suppressor), via
// @shiguredo/rnnoise-wasm (Apache-2.0; the wasm is inlined in its JS, so bundlers ship it locally
// and nothing is fetched at runtime). Runs offline on whole clips: 48 kHz, 480-sample frames,
// samples scaled to the 16-bit range RNNoise expects. Loaded lazily on first use; needs a browser
// window or worker (the build does not target Node).
import type { AudioInput, PcmAudio } from '../types.ts';
import { toPcm } from '../dsp/util.ts';
import { resample } from '../dsp/resample.ts';

/** RNNoise's fixed rate and frame size. */
export const RNNOISE_RATE = 48000;
export const RNNOISE_FRAME = 480;
/**
 * Input → output delay of this RNNoise build in 48 kHz samples: 960 (20 ms) — one frame of
 * overlap-add plus one frame of look-ahead in the analysis window. Measured by cross-correlating
 * speech in the browser test; compensated so the output lines up sample-accurately with the input.
 */
export const RNNOISE_DELAY = 960;

interface DenoiseStateLike { processFrame(frame: Float32Array): number; destroy(): void }
interface RnnoiseLike { frameSize: number; createDenoiseState(): DenoiseStateLike }

let loading: Promise<RnnoiseLike> | null = null;

/** Load (once) the RNNoise wasm module. */
export function loadRnnoise(): Promise<RnnoiseLike> {
  loading ??= import('@shiguredo/rnnoise-wasm').then((m) => m.Rnnoise.load() as Promise<RnnoiseLike>);
  loading.catch(() => { loading = null; });
  return loading;
}

export interface DenoiseOptions {
  /** Wet/dry mix: 1 = fully denoised (default), 0 = original. Values in between keep some air. */
  mix?: number;
  /** Progress 0..1 (called every ~1 s of audio per channel). */
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
  /** Delay compensation in 48 kHz samples. Default {@link RNNOISE_DELAY}. */
  delay?: number;
}

export interface DenoiseResult {
  pcm: PcmAudio;
  /** RNNoise voice probability per 10 ms frame (first channel), 0..1. */
  vad: Float32Array;
  /** Seconds per VAD frame (0.01). */
  vadStep: number;
}

/**
 * Denoise audio offline. Input at any sample rate (resampled to 48 kHz and back with a windowed
 * sinc); each channel gets its own RNNoise state. Output has the input's length and rate, aligned
 * sample-accurately (the 10 ms RNNoise delay is removed).
 */
export async function denoise(input: AudioInput, sampleRate?: number, opts: DenoiseOptions = {}): Promise<DenoiseResult> {
  const pcm = toPcm(input, sampleRate);
  const rn = await loadRnnoise();
  const F = rn.frameSize;
  const delay = Math.max(0, Math.round(opts.delay ?? RNNOISE_DELAY));
  const mix = Math.max(0, Math.min(1, opts.mix ?? 1));
  const sr = pcm.sampleRate, n = pcm.channels[0].length;
  const channels: Float32Array[] = [];
  let vad = new Float32Array(0);
  const total = pcm.channels.length;
  for (let c = 0; c < total; c++) {
    const x48 = sr === RNNOISE_RATE ? pcm.channels[c] : resample(pcm.channels[c], sr, RNNOISE_RATE);
    const len = x48.length;
    // pad: delay compensation at the end, whole frames
    const frames = Math.ceil((len + delay) / F);
    const out48 = new Float32Array(frames * F);
    const frame = new Float32Array(F);
    const v = new Float32Array(frames);
    const st = rn.createDenoiseState();
    try {
      for (let f = 0; f < frames; f++) {
        if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const o = f * F;
        for (let i = 0; i < F; i++) { const j = o + i; frame[i] = j < len ? x48[j] * 32768 : 0; }
        v[f] = st.processFrame(frame);
        for (let i = 0; i < F; i++) out48[o + i] = frame[i] / 32768;
        if (opts.onProgress && f % 100 === 99) opts.onProgress((c + f / frames) / total);
      }
    } finally { st.destroy(); }
    const aligned = out48.subarray(delay, delay + len);
    let y = sr === RNNOISE_RATE ? aligned.slice() : resample(aligned, RNNOISE_RATE, sr);
    if (y.length !== n) { const z = new Float32Array(n); z.set(y.subarray(0, n)); y = z; }
    if (mix < 1) { const dry = pcm.channels[c]; for (let i = 0; i < n; i++) y[i] = mix * y[i] + (1 - mix) * dry[i]; }
    channels.push(y);
    if (c === 0) vad = v;
  }
  opts.onProgress?.(1);
  return { pcm: { sampleRate: sr, channels }, vad, vadStep: F / RNNOISE_RATE };
}
