// Studio47 time utilities: frame clock, easing, interpolate, spring, seeded random, value noise.
// Everything here is pure and deterministic (no Math.random, no Date.now).
import type { Easing, Sec } from './model.ts';

// ---------------------------------------------------------------------------------------------
// Frame clock
// ---------------------------------------------------------------------------------------------

/** Tolerance used when converting seconds to frames so that 0.1*30 = 2.9999999 still maps to frame 3. */
export const FRAME_EPS = 1e-6;

/** Frame index that is showing at time `t` (floor with a small tolerance). */
export function toFrame(t: Sec, fps: number): number {
  return Math.floor(t * fps + FRAME_EPS);
}
/** Start time of frame `frame`. */
export function toTime(frame: number, fps: number): Sec {
  return frame / fps;
}
/** Snap a time to the start of the frame showing at that time. */
export function snapToFrame(t: Sec, fps: number): Sec {
  return toFrame(t, fps) / fps;
}
/** Round a time to the nearest frame boundary. */
export function roundToFrame(t: Sec, fps: number): Sec {
  return Math.round(t * fps) / fps;
}

export interface FrameClock {
  fps: number;
  /** Seconds per frame. */
  frameDuration: Sec;
  toFrame(t: Sec): number;
  toTime(frame: number): Sec;
  /** Floor-snap a time to its frame start. */
  snap(t: Sec): Sec;
  /** Round a time to the nearest frame boundary. */
  round(t: Sec): Sec;
  /** Number of frames needed to cover `duration` seconds (ceil with tolerance). */
  frames(duration: Sec): number;
}
export function frameClock(fps: number): FrameClock {
  if (!(fps > 0)) throw new Error(`frameClock: fps must be > 0 (got ${fps})`);
  return {
    fps,
    frameDuration: 1 / fps,
    toFrame: (t) => toFrame(t, fps),
    toTime: (f) => toTime(f, fps),
    snap: (t) => snapToFrame(t, fps),
    round: (t) => roundToFrame(t, fps),
    frames: (d) => Math.max(0, Math.ceil(d * fps - FRAME_EPS)),
  };
}

/**
 * Remotion-style `<Sequence>` helper for code-driven engines: converts an absolute time into the
 * local time of a sequence starting at `start` lasting `duration` (Infinity by default).
 * Returns `null` when `t` is outside the sequence.
 */
export function sequenceTime(t: Sec, start: Sec, duration: Sec = Infinity): Sec | null {
  const local = t - start;
  if (local < -FRAME_EPS || local >= duration - FRAME_EPS) return null;
  return Math.max(0, local);
}
/** Frame flavour of {@link sequenceTime}: local frame inside a sequence, or null. */
export function sequenceFrame(frame: number, from: number, durationInFrames: number = Infinity): number | null {
  const local = frame - from;
  if (local < 0 || local >= durationInFrames) return null;
  return local;
}
export const Sequence = { time: sequenceTime, frame: sequenceFrame };

// ---------------------------------------------------------------------------------------------
// Easing
// ---------------------------------------------------------------------------------------------

/** An easing function maps progress 0..1 to eased progress (may overshoot for back/pop/spring). */
export type EasingFn = (x: number) => number;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Overshoot constant used by the classic Penner "back" easing (10% overshoot). */
export const BACK_S = 1.70158;
/** Overshoot constant used by `pop` (about 20% overshoot, a punchy settle). */
export const POP_S = 2.6;

function easeOutBounce(x: number): number {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
  if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
  x -= 2.625 / d1; return n1 * x * x + 0.984375;
}

/** Named easing functions (all map 0→0 and 1→1). */
export const Easings = {
  linear: (x: number) => x,
  /** Step: holds the start value until the very end of the segment. */
  hold: (x: number) => (x >= 1 ? 1 : 0),
  /** Cubic ease-in. */
  easeIn: (x: number) => x * x * x,
  /** Cubic ease-out. */
  easeOut: (x: number) => 1 - Math.pow(1 - x, 3),
  /** Cubic ease-in-out. */
  easeInOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  quadIn: (x: number) => x * x,
  quadOut: (x: number) => 1 - (1 - x) * (1 - x),
  quadInOut: (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  sineInOut: (x: number) => -(Math.cos(Math.PI * x) - 1) / 2,
  expoOut: (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  /** Back in-out: a small anticipation at the start and a ~10% overshoot at the end. */
  back: (x: number) => {
    const c2 = BACK_S * 1.525;
    return x < 0.5
      ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
      : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
  },
  backIn: (x: number) => (BACK_S + 1) * x * x * x - BACK_S * x * x,
  backOut: (x: number) => 1 + (BACK_S + 1) * Math.pow(x - 1, 3) + BACK_S * Math.pow(x - 1, 2),
  /** Pop: fast ease-out with a ~20% overshoot (stickers, captions popping in). */
  pop: (x: number) => 1 + (POP_S + 1) * Math.pow(x - 1, 3) + POP_S * Math.pow(x - 1, 2),
  /** Bounce out (ball dropping onto the floor). */
  bounce: easeOutBounce,
  bounceIn: (x: number) => 1 - easeOutBounce(1 - x),
  /** Elastic out: springy wobble. */
  elastic: (x: number) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
  },
} satisfies Record<string, EasingFn>;
export type EasingName = keyof typeof Easings;

/**
 * Cubic-bezier easing identical to CSS `cubic-bezier(x1, y1, x2, y2)`.
 * Newton-Raphson with a bisection fallback (the same approach as the `bezier-easing` package).
 */
export function bezier(x1: number, y1: number, x2: number, y2: number): EasingFn {
  if (!(x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1)) throw new Error('bezier: x values must be in [0, 1]');
  if (x1 === y1 && x2 === y2) return Easings.linear;
  const A = (a1: number, a2: number) => 1 - 3 * a2 + 3 * a1;
  const B = (a1: number, a2: number) => 3 * a2 - 6 * a1;
  const C = (a1: number) => 3 * a1;
  const calc = (t: number, a1: number, a2: number) => ((A(a1, a2) * t + B(a1, a2)) * t + C(a1)) * t;
  const slope = (t: number, a1: number, a2: number) => 3 * A(a1, a2) * t * t + 2 * B(a1, a2) * t + C(a1);
  const SAMPLES = 11, STEP = 1 / (SAMPLES - 1);
  const samples = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) samples[i] = calc(i * STEP, x1, x2);
  const tForX = (x: number) => {
    let start = 0, i = 1;
    for (; i !== SAMPLES - 1 && samples[i] <= x; i++) start += STEP;
    i--;
    const dist = (x - samples[i]) / (samples[i + 1] - samples[i]);
    let guess = start + dist * STEP;
    const s = slope(guess, x1, x2);
    if (s >= 0.001) {
      for (let k = 0; k < 8; k++) {
        const sl = slope(guess, x1, x2);
        if (sl === 0) break;
        guess -= (calc(guess, x1, x2) - x) / sl;
      }
      return guess;
    }
    if (s === 0) return guess;
    let a = start, b = start + STEP, cur = 0, t = 0, it = 0;
    do { t = a + (b - a) / 2; cur = calc(t, x1, x2) - x; if (cur > 0) b = t; else a = t; } while (Math.abs(cur) > 1e-7 && ++it < 20);
    return t;
  };
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : calc(tForX(x), y1, y2));
}

// ---------------------------------------------------------------------------------------------
// Spring (Remotion-compatible)
// ---------------------------------------------------------------------------------------------

export interface SpringConfig { damping: number; stiffness: number; mass: number; overshootClamping?: boolean }
/** Remotion's default spring config. */
export const DEFAULT_SPRING: Required<SpringConfig> = { damping: 10, stiffness: 100, mass: 1, overshootClamping: false };

interface SpringState { lastTimestamp: number; current: number; toValue: number; velocity: number; prevPosition: number }

/** One step of the analytic damped-oscillator solution (same maths as Remotion's `advance`). */
function springAdvance(s: SpringState, nowMs: number, c: SpringConfig): SpringState {
  const deltaTime = Math.min(nowMs - s.lastTimestamp, 64);
  const { damping, mass, stiffness } = c;
  const v0 = -s.velocity;
  const x0 = s.toValue - s.current;
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const omega0 = Math.sqrt(stiffness / mass);
  const omega1 = omega0 * Math.sqrt(1 - zeta * zeta);
  const t = deltaTime / 1000;
  const sin1 = Math.sin(omega1 * t), cos1 = Math.cos(omega1 * t);
  const env = Math.exp(-zeta * omega0 * t);
  const frag1 = env * (sin1 * ((v0 + zeta * omega0 * x0) / omega1) + x0 * cos1);
  const underPos = s.toValue - frag1;
  const underVel = zeta * omega0 * frag1 - env * (cos1 * (v0 + zeta * omega0 * x0) - omega1 * x0 * sin1);
  const critEnv = Math.exp(-omega0 * t);
  const critPos = s.toValue - critEnv * (x0 + (v0 + omega0 * x0) * t);
  const critVel = critEnv * (v0 * (t * omega0 - 1) + t * x0 * omega0 * omega0);
  const under = zeta < 1;
  return {
    toValue: s.toValue, prevPosition: s.current, lastTimestamp: nowMs,
    current: under ? underPos : critPos, velocity: under ? underVel : critVel,
  };
}

/** Iterative per-frame spring exactly like Remotion's `springCalculation` (0 → 1). */
function springCalc(frame: number, fps: number, config: SpringConfig): SpringState {
  let st: SpringState = { lastTimestamp: 0, current: 0, toValue: 1, velocity: 0, prevPosition: 0 };
  const fc = Math.max(0, frame);
  const uneven = fc % 1;
  const whole = Math.floor(fc);
  for (let f = 0; f <= whole; f++) {
    const ff = f === whole ? f + uneven : f;
    st = springAdvance(st, (ff / fps) * 1000, config);
  }
  return st;
}

/**
 * Closed-form position of a 0→1 spring at time `t` seconds (no per-frame stepping).
 * Under-damped and critically damped solutions; over-damped springs use the critically damped
 * formula, exactly like Remotion (so both agree).
 */
export function springClosedForm(t: Sec, config: Partial<SpringConfig> = {}, from = 0, to = 1): number {
  const c = { ...DEFAULT_SPRING, ...config };
  if (t <= 0) return from;
  const x0 = 1, v0 = 0;
  const zeta = c.damping / (2 * Math.sqrt(c.stiffness * c.mass));
  const w0 = Math.sqrt(c.stiffness / c.mass);
  let pos: number;
  if (zeta < 1) {
    const w1 = w0 * Math.sqrt(1 - zeta * zeta);
    pos = 1 - Math.exp(-zeta * w0 * t) * (Math.sin(w1 * t) * ((v0 + zeta * w0 * x0) / w1) + x0 * Math.cos(w1 * t));
  } else {
    pos = 1 - Math.exp(-w0 * t) * (x0 + (v0 + w0 * x0) * t);
  }
  if (c.overshootClamping) pos = Math.min(pos, 1);
  return from + (to - from) * pos;
}

/**
 * Number of frames until a spring settles (Remotion's `measureSpring`): the first frame after
 * which the value stays within `threshold` of 1.
 */
export function measureSpring({ fps, config = {}, threshold = 0.005 }: { fps: number; config?: Partial<SpringConfig>; threshold?: number }): number {
  const c = { ...DEFAULT_SPRING, ...config };
  if (threshold === 0) throw new Error('measureSpring: threshold 0 never settles');
  let frame = 0;
  let finishedFrame = 0;
  // Step state incrementally (O(n)) instead of re-running springCalc per frame.
  let st: SpringState = { lastTimestamp: 0, current: 0, toValue: 1, velocity: 0, prevPosition: 0 };
  st = springAdvance(st, 0, c);
  const done = (s: SpringState) => Math.abs(s.current - s.toValue) <= threshold;
  while (!done(st) && frame < 100000) { frame++; st = springAdvance(st, (frame / fps) * 1000, c); }
  finishedFrame = frame;
  // Make sure it stays settled for 20 frames (Remotion checks the same).
  for (let i = 0; i < 20; i++) {
    frame++; st = springAdvance(st, (frame / fps) * 1000, c);
    if (!done(st)) { finishedFrame = frame; i = -1; }
    if (frame > 100000) break;
  }
  return finishedFrame;
}

export interface SpringOptions {
  frame: number; fps: number; config?: Partial<SpringConfig>;
  from?: number; to?: number;
  /** Stretch the spring so it settles in exactly this many frames. */
  durationInFrames?: number;
  durationRestThreshold?: number;
  /** Frames to wait before starting. */
  delay?: number;
  /** Play the animation backwards (from `to` back to `from`). Requires durationInFrames or uses the natural duration. */
  reverse?: boolean;
}

/**
 * Remotion-compatible `spring({frame, fps, config, from, to, durationInFrames, delay, reverse})`.
 * Uses the same per-frame analytic stepping as Remotion so values match it to ~1e-12.
 */
export function spring(opts: SpringOptions): number {
  const { fps, from = 0, to = 1, delay = 0, reverse = false, durationRestThreshold } = opts;
  const config: SpringConfig = { ...DEFAULT_SPRING, ...opts.config };
  const { durationInFrames } = opts;
  const natural = reverse || durationInFrames !== undefined
    ? measureSpring({ fps, config, threshold: durationRestThreshold ?? 0.005 }) : 0;
  const reversed = reverse ? (durationInFrames ?? natural) - opts.frame : opts.frame;
  const delayed = reversed + (reverse ? delay : -delay);
  const frame = durationInFrames === undefined ? delayed : delayed / (durationInFrames / natural);
  if (durationInFrames !== undefined && delayed > durationInFrames) return to;
  const st = springCalc(frame, fps, config);
  let v = st.current;
  if (config.overshootClamping) v = Math.min(v, 1);
  return from + (to - from) * v;
}

const springSettleCache = new Map<string, Sec>();
/** Natural settling time in seconds of a spring (threshold 0.005), cached per config. */
export function springSettleTime(config: Partial<SpringConfig>): Sec {
  const c = { ...DEFAULT_SPRING, ...config };
  const key = `${c.damping}|${c.stiffness}|${c.mass}`;
  let v = springSettleCache.get(key);
  if (v === undefined) { v = Math.max(1, measureSpring({ fps: 120, config: c })) / 120; springSettleCache.set(key, v); }
  return v;
}
/**
 * Spring used as a keyframe easing: normalised progress x (0..1) is mapped onto the spring's
 * natural settling time, so the spring has settled exactly when the next keyframe is reached.
 * It may overshoot past 1 in between (that is the point of a spring).
 */
export function springEasing(config: Partial<SpringConfig>): EasingFn {
  const T = springSettleTime(config);
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : springClosedForm(x * T, config));
}

/** Turn a model `Easing` value (name, bezier or spring) into a function. Unknown names fall back to linear. */
export function easingFn(e: Easing | EasingFn | EasingName | undefined): EasingFn {
  if (e === undefined) return Easings.linear;
  if (typeof e === 'function') return e;
  if (typeof e === 'string') return (Easings as Record<string, EasingFn>)[e] ?? Easings.linear;
  if ('bezier' in e) return bezier(...e.bezier);
  if ('spring' in e) return springEasing(e.spring);
  return Easings.linear;
}

// ---------------------------------------------------------------------------------------------
// interpolate (Remotion-compatible)
// ---------------------------------------------------------------------------------------------

export type ExtrapolateType = 'clamp' | 'extend' | 'identity';
export interface InterpolateOptions {
  easing?: Easing | EasingFn | EasingName;
  /** Behaviour left of the first input value. Default 'extend' (like Remotion). */
  extrapolateLeft?: ExtrapolateType;
  /** Behaviour right of the last input value. Default 'extend' (like Remotion). */
  extrapolateRight?: ExtrapolateType;
}

/**
 * Map `input` from `inputRange` to `outputRange` (piecewise, monotonic input range).
 * The 4th argument is either an easing (name, bezier/spring object or function) or an options
 * object `{ easing, extrapolateLeft, extrapolateRight }`. The easing applies to every segment.
 *
 * @example interpolate(15, [0, 30], [0, 1], { extrapolateRight: 'clamp' }) // 0.5
 */
export function interpolate(input: number, inputRange: readonly number[], outputRange: readonly number[],
  opts?: InterpolateOptions | Easing | EasingFn | EasingName): number {
  if (inputRange.length !== outputRange.length) throw new Error('interpolate: inputRange and outputRange must have the same length');
  if (inputRange.length < 2) throw new Error('interpolate: ranges need at least 2 values');
  for (let i = 1; i < inputRange.length; i++) {
    if (!(inputRange[i] >= inputRange[i - 1])) throw new Error('interpolate: inputRange must be monotonically non-decreasing');
  }
  if (Number.isNaN(input)) throw new Error('interpolate: input is NaN');
  const o: InterpolateOptions = isOpts(opts) ? opts : { easing: opts as Easing | EasingFn | undefined };
  const ease = easingFn(o.easing);
  const left = o.extrapolateLeft ?? 'extend';
  const right = o.extrapolateRight ?? 'extend';
  let i = 1;
  for (; i < inputRange.length - 1; i++) if (inputRange[i] > input) break;
  const i0 = i - 1, i1 = i;
  const inMin = inputRange[i0], inMax = inputRange[i1];
  const outMin = outputRange[i0], outMax = outputRange[i1];
  let x = input;
  if (x < inMin) {
    if (left === 'identity') return x;
    if (left === 'clamp') x = inMin;
  }
  if (x > inMax) {
    if (right === 'identity') return x;
    if (right === 'clamp') x = inMax;
  }
  if (outMin === outMax) return outMin;
  if (inMin === inMax) return x <= inMin ? outMin : outMax;
  let p = (x - inMin) / (inMax - inMin);
  // Easing is only applied inside the range; extension is linear (Remotion behaviour for 'extend').
  if (p >= 0 && p <= 1) p = ease(p);
  return outMin + p * (outMax - outMin);
}
function isOpts(o: unknown): o is InterpolateOptions {
  return !!o && typeof o === 'object' && ('easing' in o || 'extrapolateLeft' in o || 'extrapolateRight' in o);
}

// ---------------------------------------------------------------------------------------------
// Seeded hash / random / noise
// ---------------------------------------------------------------------------------------------

/** 32-bit string hash (cyrb53 folded to 32 bits). Stable across platforms. */
export function hashString(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}
/** Integer hash (lowbias32) — good avalanche, used for lattice noise. */
export function hashInt(x: number): number {
  x = (x | 0) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15; x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}
/** Combine several numbers/strings into one 32-bit seed. */
export function hashCombine(...parts: (number | string)[]): number {
  let h = 0x9e3779b9;
  for (const p of parts) {
    const v = typeof p === 'number' ? hashInt(Math.floor(p) ^ hashInt(Math.round((p % 1) * 1e6))) : hashString(p);
    h = hashInt(h ^ (v + 0x9e3779b9 + (h << 6) + (h >>> 2)));
  }
  return h >>> 0;
}
/** mulberry32 PRNG: returns a function giving floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Create a seeded PRNG from a string or number seed. */
export function createRandom(seed: string | number): () => number {
  return mulberry32(typeof seed === 'string' ? hashString(seed) : hashInt(seed));
}
/** Remotion-style `random(seed)`: a deterministic float in [0, 1) for a seed. */
export function random(seed: string | number): number {
  return createRandom(seed)();
}
/** Deterministic float in [lo, hi) for a seed. */
export function randomRange(seed: string | number, lo: number, hi: number): number {
  return lo + (hi - lo) * random(seed);
}

const lattice = (i: number, seed: number) => (hashInt(i ^ hashInt(seed)) / 4294967296) * 2 - 1;
/** Smooth 1D value noise in [-1, 1]; continuous in x, deterministic for (x, seed). */
export function valueNoise1D(x: number, seed: number | string = 0): number {
  const s = typeof seed === 'string' ? hashString(seed) : seed;
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10); // quintic smoothstep
  return lerp(lattice(i, s), lattice(i + 1, s), u);
}
/** Fractal (fBm) value noise: sum of `octaves` layers, normalised to [-1, 1]. */
export function fractalNoise1D(x: number, seed: number | string = 0, octaves = 4, lacunarity = 2, gain = 0.5): number {
  const s = typeof seed === 'string' ? hashString(seed) : seed;
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise1D(x * freq, s + o * 1013);
    norm += amp; amp *= gain; freq *= lacunarity;
  }
  return sum / norm;
}
/** Handheld camera-shake helper: smooth noise offset at time t (seconds) with a frequency in Hz. */
export function shake(t: Sec, seed: number | string, amplitude = 1, frequency = 2): number {
  return amplitude * fractalNoise1D(t * frequency, seed, 3);
}

export { clamp01 };
