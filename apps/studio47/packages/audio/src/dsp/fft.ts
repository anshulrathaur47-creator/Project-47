// Iterative radix-2 complex FFT with cached twiddles and bit-reversal tables.

const plans = new Map<number, FFT>();

/** Radix-2 decimation-in-time FFT of a fixed power-of-two size. Reuse via {@link getFFT}. */
export class FFT {
  readonly size: number;
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly rev: Uint32Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;

  constructor(size: number) {
    if (!(size >= 2) || (size & (size - 1)) !== 0) throw new Error(`FFT size must be a power of two ≥ 2, got ${size}`);
    this.size = size;
    const half = size >> 1;
    this.cos = new Float64Array(half);
    this.sin = new Float64Array(half);
    for (let i = 0; i < half; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / size); this.sin[i] = -Math.sin((2 * Math.PI * i) / size); }
    const bits = Math.log2(size);
    this.rev = new Uint32Array(size);
    for (let i = 0; i < size; i++) {
      let r = 0;
      for (let b = 0, v = i; b < bits; b++, v >>= 1) r = (r << 1) | (v & 1);
      this.rev[i] = r;
    }
    this.re = new Float64Array(size);
    this.im = new Float64Array(size);
  }

  /** In-place forward transform of (re, im). */
  transform(re: Float64Array, im: Float64Array): void {
    const n = this.size, rev = this.rev;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0, w = 0; k < half; k++, w += step) {
          const wr = this.cos[w], wi = this.sin[w];
          const a = i + k, b = a + half;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi;
          re[a] += xr; im[a] += xi;
        }
      }
    }
  }

  /**
   * Magnitude spectrum of a real frame: writes |X[k]| for k = 0..size/2 into `out`
   * (length size/2 + 1). `window` (optional) is multiplied in.
   */
  realMagnitudes(frame: ArrayLike<number>, out: Float32Array, window?: Float32Array): Float32Array {
    const n = this.size, re = this.re, im = this.im;
    for (let i = 0; i < n; i++) { re[i] = i < frame.length ? frame[i] * (window ? window[i] : 1) : 0; im[i] = 0; }
    this.transform(re, im);
    for (let k = 0; k <= n >> 1; k++) out[k] = Math.hypot(re[k], im[k]);
    return out;
  }
}

/** Shared FFT plan per size. */
export function getFFT(size: number): FFT {
  let p = plans.get(size);
  if (!p) { p = new FFT(size); plans.set(size, p); }
  return p;
}

export const nextPow2 = (n: number): number => 1 << Math.ceil(Math.log2(Math.max(2, n)));
