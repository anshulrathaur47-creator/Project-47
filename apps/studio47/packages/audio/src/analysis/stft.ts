// Short-time Fourier transform (magnitude), centred frames like librosa (`center=True`):
// frame i is centred on sample i·hop, the signal is zero-padded by nFft/2 on both sides.
import { getFFT } from '../dsp/fft.ts';
import { hann } from '../dsp/util.ts';

export interface StftOptions {
  /** FFT size (power of two). Default 1024. */
  nFft?: number;
  /** Hop size in samples. Default 512. */
  hop?: number;
}

export interface Spectrogram {
  /** Magnitudes, frame-major: frame f, bin k at `data[f * bins + k]`. */
  data: Float32Array;
  frames: number;
  /** nFft/2 + 1. */
  bins: number;
  nFft: number;
  hop: number;
  sampleRate: number;
  /** Seconds per frame step. */
  frameTime: number;
}

/** Magnitude STFT of a mono signal with a periodic Hann window. */
export function stft(x: Float32Array, sampleRate: number, opts: StftOptions = {}): Spectrogram {
  const nFft = opts.nFft ?? 1024, hop = opts.hop ?? 512;
  const fft = getFFT(nFft);
  const win = hann(nFft);
  const bins = (nFft >> 1) + 1;
  const frames = Math.max(1, 1 + Math.floor(x.length / hop));
  const data = new Float32Array(frames * bins);
  const frame = new Float32Array(nFft);
  const mag = new Float32Array(bins);
  const half = nFft >> 1;
  for (let f = 0; f < frames; f++) {
    const s0 = f * hop - half;
    for (let i = 0; i < nFft; i++) { const j = s0 + i; frame[i] = j >= 0 && j < x.length ? x[j] : 0; }
    fft.realMagnitudes(frame, mag, win);
    data.set(mag, f * bins);
  }
  return { data, frames, bins, nFft, hop, sampleRate, frameTime: hop / sampleRate };
}

/** Frame index → time (s) of its centre. */
export const frameToTime = (spec: Pick<Spectrogram, 'hop' | 'sampleRate'>, f: number): number => (f * spec.hop) / spec.sampleRate;

/** Sum of squared magnitudes of bins below `maxHz` per frame (low-band energy, e.g. kick/bass). */
export function bandEnergy(spec: Spectrogram, minHz: number, maxHz: number): Float32Array {
  const out = new Float32Array(spec.frames);
  const binHz = spec.sampleRate / spec.nFft;
  const k0 = Math.max(0, Math.ceil(minHz / binHz)), k1 = Math.min(spec.bins - 1, Math.floor(maxHz / binHz));
  for (let f = 0; f < spec.frames; f++) {
    let s = 0;
    const base = f * spec.bins;
    for (let k = k0; k <= k1; k++) { const m = spec.data[base + k]; s += m * m; }
    out[f] = s;
  }
  return out;
}
