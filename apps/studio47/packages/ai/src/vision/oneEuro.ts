// One-Euro filter (Casiez, Roussel, Vogel, CHI 2012): an adaptive low-pass whose cutoff rises with
// speed, so slow jitter is removed while fast moves keep little lag. Used to smooth face tracks and
// reframe crop centres.
import type { Sec } from '@s47/core';

export interface OneEuroParams {
  /** Minimum cutoff frequency in Hz (lower = smoother when still). */
  minCutoff: number;
  /** Speed coefficient (higher = less lag when moving). */
  beta: number;
  /** Cutoff for the derivative in Hz. */
  dCutoff: number;
}

/** Defaults tuned for a reframe camera on normalised (0..1) coordinates. */
export const REFRAME_EURO: OneEuroParams = { minCutoff: 0.4, beta: 4, dCutoff: 1 };

const alpha = (cutoff: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

/** Scalar One-Euro filter. Feed (t, x) in increasing time order. */
export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private t: Sec = 0;
  constructor(public params: OneEuroParams = REFRAME_EURO) {}
  /** Filter `x` observed at time `t` (seconds). Equal or earlier times return the last value. */
  filter(t: Sec, x: number): number {
    if (this.x === null) { this.x = x; this.t = t; this.dx = 0; return x; }
    const dt = t - this.t;
    if (!(dt > 1e-9)) return this.x;
    const { minCutoff, beta, dCutoff } = this.params;
    const rawDx = (x - this.x) / dt;
    this.dx += alpha(dCutoff, dt) * (rawDx - this.dx);
    const cutoff = minCutoff + beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (x - this.x);
    this.t = t;
    return this.x;
  }
  /** Current filtered value (null before the first sample). */
  value(): number | null { return this.x; }
  /** Forget history (e.g. at a scene cut); optionally start from `x` at `t`. */
  reset(t?: Sec, x?: number): void {
    this.x = x ?? null; this.dx = 0; this.t = t ?? 0;
  }
}

/** Filter a whole series at once. */
export function oneEuroSeries(samples: readonly { t: Sec; v: number }[], params: OneEuroParams = REFRAME_EURO): number[] {
  const f = new OneEuroFilter(params);
  return samples.map((s) => f.filter(s.t, s.v));
}
