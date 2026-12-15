// Sample-rate conversion. Windowed-sinc (Blackman-Harris, 32 zero crossings) for quality
// offline work (denoise, analysis); cubic Hermite for cheap per-voice playback in the PCM mixer.

/**
 * Band-limited resampling of one channel from `fromRate` to `toRate`. When downsampling the
 * kernel cutoff follows the target Nyquist (anti-aliasing). Deterministic.
 */
export function resample(x: Float32Array, fromRate: number, toRate: number, zeroCrossings = 16): Float32Array {
  if (fromRate === toRate) return x.slice();
  const ratio = toRate / fromRate;
  const outLen = Math.max(0, Math.round(x.length * ratio));
  const out = new Float32Array(outLen);
  const cutoff = Math.min(1, ratio) * 0.97; // fraction of source Nyquist kept
  const halfW = Math.ceil(zeroCrossings / cutoff);
  for (let j = 0; j < outLen; j++) {
    const pos = j / ratio;
    const c = Math.floor(pos);
    let acc = 0, wsum = 0;
    for (let i = c - halfW + 1; i <= c + halfW; i++) {
      const d = pos - i;
      const u = d * cutoff;
      const sinc = u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
      const z = d / (halfW + 1); // window argument in [-1, 1]
      if (z <= -1 || z >= 1) continue;
      const ph = Math.PI * (z + 1); // Blackman-Harris over [0, 2π]
      const w = 0.35875 - 0.48829 * Math.cos(ph) + 0.14128 * Math.cos(2 * ph) - 0.01168 * Math.cos(3 * ph);
      const k = sinc * w;
      wsum += k;
      if (i >= 0 && i < x.length) acc += x[i] * k;
    }
    out[j] = wsum > 0 ? (acc / wsum) * 1 : 0;
  }
  return out;
}

/** Cubic Hermite (Catmull-Rom) interpolation of x at fractional index `pos` (0 outside). */
export function hermiteAt(x: Float32Array, pos: number): number {
  const i = Math.floor(pos), f = pos - i;
  const n = x.length;
  const xm1 = i - 1 >= 0 && i - 1 < n ? x[i - 1] : 0;
  const x0 = i >= 0 && i < n ? x[i] : 0;
  const x1 = i + 1 >= 0 && i + 1 < n ? x[i + 1] : 0;
  const x2 = i + 2 >= 0 && i + 2 < n ? x[i + 2] : 0;
  const c1 = 0.5 * (x1 - xm1);
  const c2 = xm1 - 2.5 * x0 + 2 * x1 - 0.5 * x2;
  const c3 = 0.5 * (x2 - xm1) + 1.5 * (x0 - x1);
  return ((c3 * f + c2) * f + c1) * f + x0;
}
