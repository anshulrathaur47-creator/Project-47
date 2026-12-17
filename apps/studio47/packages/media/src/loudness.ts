/**
 * ITU-R BS.1770-4 / EBU R128 loudness, small and self-contained (used by export QC so media does not
 * depend on @s47/audio). Streaming: push planar blocks of any size; memory is one energy value per
 * 100 ms per channel.
 *
 * - K-weighting: the two biquads of BS.1770 (high-shelf + RLB high-pass), derived for any sample
 *   rate with the bilinear-transform parameterisation used by libebur128 (exact spec coefficients at
 *   48 kHz).
 * - Integrated loudness: 400 ms blocks, 75 % overlap, absolute gate −70 LUFS, relative gate −10 LU.
 * - Short-term max (3 s windows), momentary max (400 ms), loudness range (LRA, EBU Tech 3342) and
 *   sample peak.
 */

export interface Biquad { b0: number; b1: number; b2: number; a1: number; a2: number }

/** The two K-weighting stages for a sample rate. */
export function kWeightingFilters(sampleRate: number): [Biquad, Biquad] {
  // Stage 1: high shelf (head acoustics).
  let f0 = 1681.974450955533; const G = 3.999843853973347; let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sampleRate);
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0,
  };
  // Stage 2: RLB high-pass.
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sampleRate);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [shelf, hp];
}

const LUFS_OFFSET = -0.691;
const toLufs = (power: number) => (power > 0 ? LUFS_OFFSET + 10 * Math.log10(power) : -Infinity);

export interface LoudnessResult {
  /** Integrated loudness (LUFS); −Infinity for silence / too short (< 400 ms). */
  integrated: number;
  /** Highest momentary (400 ms) loudness. */
  momentaryMax: number;
  /** Highest short-term (3 s) loudness. */
  shortTermMax: number;
  /** Loudness range in LU (EBU Tech 3342). */
  lra: number;
  /** Highest absolute sample value (linear) and in dBFS. */
  samplePeak: number; samplePeakDb: number;
  duration: number;
}

/** Streaming BS.1770 meter. Channel weights: 1.0, except 5.1 (LFE 0, surrounds 1.41). */
export class LoudnessMeter {
  private readonly filters: [Biquad, Biquad];
  private readonly state: Float64Array[]; // per channel: x1,x2,y1,y2 (stage1), x1,x2,y1,y2 (stage2)
  private readonly sub: number[] = []; // weighted mean-square energy sums per 100 ms sub-block (summed over channels)
  private readonly subLen: number;
  private acc = 0; private accN = 0;
  private peak = 0; private total = 0;
  constructor(readonly sampleRate: number, readonly channels: number) {
    this.filters = kWeightingFilters(sampleRate);
    this.state = Array.from({ length: channels }, () => new Float64Array(8));
    this.subLen = Math.round(sampleRate / 10);
  }
  /** BS.1770 weights; 5.1 order L R C LFE Ls Rs (LFE excluded, surrounds +1.5 dB). */
  private weight(c: number): number { return this.channels === 6 ? [1, 1, 1, 0, 1.41, 1.41][c] : 1; }
  push(planes: Float32Array[]): void {
    const n = planes[0]?.length ?? 0;
    const [s, h] = this.filters;
    for (let i = 0; i < n; i++) {
      let e = 0;
      for (let c = 0; c < this.channels; c++) {
        const x = planes[Math.min(c, planes.length - 1)][i];
        const ax = x < 0 ? -x : x;
        if (ax > this.peak) this.peak = ax;
        const st = this.state[c];
        const y1 = s.b0 * x + s.b1 * st[0] + s.b2 * st[1] - s.a1 * st[2] - s.a2 * st[3];
        st[1] = st[0]; st[0] = x; st[3] = st[2]; st[2] = y1;
        const y2 = h.b0 * y1 + h.b1 * st[4] + h.b2 * st[5] - h.a1 * st[6] - h.a2 * st[7];
        st[5] = st[4]; st[4] = y1; st[7] = st[6]; st[6] = y2;
        e += this.weight(c) * y2 * y2;
      }
      this.acc += e;
      if (++this.accN === this.subLen) { this.sub.push(this.acc / this.subLen); this.acc = 0; this.accN = 0; }
    }
    this.total += n;
  }
  /** Mean power of windows of `k` sub-blocks (hop 1 sub-block). */
  private windows(k: number): number[] {
    const out: number[] = [];
    let run = 0;
    for (let i = 0; i < this.sub.length; i++) {
      run += this.sub[i];
      if (i >= k) run -= this.sub[i - k];
      if (i >= k - 1) out.push(run / k);
    }
    return out;
  }
  result(): LoudnessResult {
    const blocks = this.windows(4);
    const abs = blocks.filter((p) => toLufs(p) > -70);
    let integrated = -Infinity;
    if (abs.length) {
      const rel = toLufs(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
      const gated = abs.filter((p) => toLufs(p) > rel);
      if (gated.length) integrated = toLufs(gated.reduce((a, b) => a + b, 0) / gated.length);
    }
    const st = this.windows(30);
    // LRA: short-term values (3 s windows, here hop 100 ms), abs gate −70, relative gate −20, 10th–95th percentile.
    const stL = st.map(toLufs).filter((l) => l > -70);
    let lra = 0;
    if (stL.length) {
      const relGate = toLufs(st.filter((p) => toLufs(p) > -70).reduce((a, b) => a + b, 0) / stL.length) - 20;
      const g = stL.filter((l) => l > relGate).sort((a, b) => a - b);
      if (g.length) lra = g[Math.min(g.length - 1, Math.round(0.95 * (g.length - 1)))] - g[Math.round(0.1 * (g.length - 1))];
    }
    return {
      integrated, momentaryMax: blocks.length ? toLufs(Math.max(...blocks)) : -Infinity, shortTermMax: st.length ? toLufs(Math.max(...st)) : -Infinity,
      lra, samplePeak: this.peak, samplePeakDb: this.peak > 0 ? 20 * Math.log10(this.peak) : -Infinity, duration: this.total / this.sampleRate,
    };
  }
}

/** Integrated loudness (and friends) of in-memory planar audio. */
export function measureLoudness(planes: Float32Array[], sampleRate: number): LoudnessResult {
  const m = new LoudnessMeter(sampleRate, planes.length);
  m.push(planes);
  return m.result();
}
