// True-peak measurement by 4× polyphase oversampling (BS.1770-4 Annex 2 method; windowed-sinc
// interpolator, 12 taps per phase, cutoff just below the original Nyquist).

const PHASES = 4, TAPS = 12;
let kernel: Float64Array[] | null = null;

/** Polyphase interpolation kernels: kernel[p][k] for output phase p/4. */
export function oversamplingKernels(): Float64Array[] {
  if (kernel) return kernel;
  const half = TAPS / 2;
  kernel = [];
  for (let p = 0; p < PHASES; p++) {
    const frac = p / PHASES;
    const k = new Float64Array(TAPS);
    let sum = 0;
    for (let i = 0; i < TAPS; i++) {
      const d = i - (half - 1) - frac; // distance from tap i to the output position
      const u = d * 0.95;
      const sinc = u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
      const z = d / (half + 0.5);
      const w = Math.abs(z) >= 1 ? 0 : 0.42 + 0.5 * Math.cos(Math.PI * z) + 0.08 * Math.cos(2 * Math.PI * z); // Blackman
      k[i] = sinc * w * 0.95;
      sum += k[i];
    }
    for (let i = 0; i < TAPS; i++) k[i] /= sum; // unity DC gain per phase
    kernel.push(k);
  }
  return kernel;
}

/**
 * Per-sample true-peak envelope: out[i] = max |x̂| over the 4 oversampled points in [i, i+1).
 * Sample-exact points are included (phase 0 is the sample itself).
 */
export function truePeakEnvelope(x: Float32Array): Float32Array {
  const ks = oversamplingKernels();
  const half = TAPS / 2;
  const n = x.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = Math.abs(x[i]);
    for (let p = 1; p < PHASES; p++) {
      const k = ks[p];
      let acc = 0;
      for (let t = 0; t < TAPS; t++) {
        const j = i - (half - 1) + t;
        if (j >= 0 && j < n) acc += x[j] * k[t];
      }
      const a = Math.abs(acc);
      if (a > m) m = a;
    }
    out[i] = m;
  }
  return out;
}

/** True peak (linear) of one channel. */
export function truePeak(x: Float32Array): number {
  const env = truePeakEnvelope(x);
  let m = 0;
  for (let i = 0; i < env.length; i++) if (env[i] > m) m = env[i];
  return m;
}
