import { describe, it, expect } from 'vitest';
import {
  frameClock, toFrame, interpolate, Easings, bezier, spring, springClosedForm, measureSpring, easingFn, springEasing,
  hashString, mulberry32, random, createRandom, valueNoise1D, fractalNoise1D, sequenceTime, sequenceFrame,
} from '../src/index.ts';

describe('frame clock', () => {
  it('converts with tolerance', () => {
    const c = frameClock(30);
    expect(c.toFrame(0.1)).toBe(3);
    expect(c.toFrame(1 / 30 - 1e-9)).toBe(1);
    expect(c.toTime(45)).toBeCloseTo(1.5);
    expect(c.frames(1.0)).toBe(30);
    expect(c.snap(0.049)).toBeCloseTo(1 / 30);
    expect(toFrame(3 - 1e-10, 30)).toBe(90);
    expect(() => frameClock(0)).toThrow();
  });
  it('Sequence helper', () => {
    expect(sequenceTime(1.5, 1, 2)).toBeCloseTo(0.5);
    expect(sequenceTime(0.5, 1, 2)).toBeNull();
    expect(sequenceTime(3, 1, 2)).toBeNull();
    expect(sequenceFrame(12, 10, 5)).toBe(2);
    expect(sequenceFrame(15, 10, 5)).toBeNull();
  });
});

describe('easing', () => {
  it('maps endpoints', () => {
    for (const [name, f] of Object.entries(Easings)) {
      if (name === 'hold') continue;
      expect(f(0), name).toBeCloseTo(0, 9);
      expect(f(1), name).toBeCloseTo(1, 9);
    }
  });
  it('golden values', () => {
    expect(Easings.easeIn(0.5)).toBeCloseTo(0.125);
    expect(Easings.easeOut(0.5)).toBeCloseTo(0.875);
    expect(Easings.easeInOut(0.25)).toBeCloseTo(0.0625);
    expect(Easings.hold(0.999)).toBe(0);
    expect(Easings.bounce(0.5)).toBeCloseTo(0.765625);
  });
  it('back and pop overshoot', () => {
    const maxOf = (f: (x: number) => number) => Math.max(...Array.from({ length: 1001 }, (_, i) => f(i / 1000)));
    expect(maxOf(Easings.back)).toBeGreaterThan(1.05);
    expect(maxOf(Easings.pop)).toBeGreaterThan(maxOf(Easings.backOut));
    expect(Math.min(...Array.from({ length: 101 }, (_, i) => Easings.back(i / 100)))).toBeLessThan(0); // anticipation
  });
  it('bezier matches CSS ease and linear', () => {
    const ease = bezier(0.25, 0.1, 0.25, 1);
    expect(ease(0.5)).toBeCloseTo(0.8024033877399112, 4);
    expect(ease(0.25)).toBeCloseTo(0.4085, 3);
    const lin = bezier(0.3, 0.3, 0.7, 0.7);
    expect(lin(0.42)).toBeCloseTo(0.42);
    expect(bezier(0.42, 0, 0.58, 1)(0.5)).toBeCloseTo(0.5, 6); // symmetric ease-in-out
    expect(() => bezier(1.5, 0, 0, 1)).toThrow();
  });
  it('easingFn resolves model Easing values', () => {
    expect(easingFn('easeIn')(0.5)).toBeCloseTo(0.125);
    expect(easingFn({ bezier: [0.42, 0, 0.58, 1] })(0.5)).toBeCloseTo(0.5, 6);
    const sp = easingFn({ spring: { damping: 10, stiffness: 100, mass: 1 } });
    expect(sp(0)).toBe(0); expect(sp(1)).toBe(1);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => sp(i / 50)))).toBeGreaterThan(1.1); // overshoots
  });
});

describe('interpolate', () => {
  it('maps and extrapolates like Remotion', () => {
    expect(interpolate(15, [0, 30], [0, 1])).toBeCloseTo(0.5);
    expect(interpolate(45, [0, 30], [0, 1])).toBeCloseTo(1.5);
    expect(interpolate(45, [0, 30], [0, 1], { extrapolateRight: 'clamp' })).toBe(1);
    expect(interpolate(-10, [0, 30], [0, 1], { extrapolateLeft: 'clamp' })).toBe(0);
    expect(interpolate(-10, [0, 30], [0, 1], { extrapolateLeft: 'identity' })).toBe(-10);
    expect(interpolate(5, [0, 10, 20], [0, 100, 0])).toBe(50);
    expect(interpolate(15, [0, 10, 20], [0, 100, 0])).toBe(50);
    expect(interpolate(0.5, [0, 1], [0, 1], 'easeIn')).toBeCloseTo(0.125);
    expect(interpolate(0.5, [0, 1], [10, 20], { easing: Easings.easeOut })).toBeCloseTo(18.75);
  });
  it('validates ranges', () => {
    expect(() => interpolate(1, [0, 1], [0])).toThrow();
    expect(() => interpolate(1, [1, 0], [0, 1])).toThrow();
    expect(() => interpolate(NaN, [0, 1], [0, 1])).toThrow();
  });
});

describe('spring', () => {
  it('matches the closed form (iterative per-frame stepping == analytic solution)', () => {
    const configs = [{ damping: 10, stiffness: 100, mass: 1 }, { damping: 200, stiffness: 100, mass: 1 }, { damping: 20, stiffness: 100, mass: 1 }, { damping: 12, stiffness: 180, mass: 0.6 }];
    for (const config of configs) for (const fps of [24, 30, 60]) for (let f = 0; f <= 60; f += 3) {
      expect(spring({ frame: f, fps, config }), `${JSON.stringify(config)} fps${fps} f${f}`).toBeCloseTo(springClosedForm(f / fps, config), 9);
    }
  });
  it('matches hand-computed reference values (Remotion default config, 30 fps)', () => {
    // zeta = 0.5, w0 = 10, w1 = 8.660254; x(1/3 s) = 1 - e^{-5/3}(sin(w1 t)·5/w1 + cos(w1 t)) = 1.15527
    expect(spring({ frame: 10, fps: 30 })).toBeCloseTo(1.15527, 4);
    expect(spring({ frame: 0, fps: 30 })).toBe(0);
    expect(spring({ frame: 300, fps: 30 })).toBeCloseTo(1, 6);
    // peak overshoot of an under-damped spring: 1 + exp(-zeta*pi/sqrt(1-zeta^2)) = 1.16303
    const peak = Math.max(...Array.from({ length: 600 }, (_, i) => springClosedForm(i / 1000)));
    expect(peak).toBeCloseTo(1 + Math.exp(-0.5 * Math.PI / Math.sqrt(0.75)), 4);
  });
  it('from/to, delay, overshootClamping, durationInFrames, reverse', () => {
    expect(spring({ frame: 10, fps: 30, from: 100, to: 200 })).toBeCloseTo(100 + 100 * 1.15527, 2);
    expect(spring({ frame: 15, fps: 30, delay: 5 })).toBeCloseTo(spring({ frame: 10, fps: 30 }), 12);
    expect(spring({ frame: 10, fps: 30, config: { overshootClamping: true } })).toBe(1);
    const nat = measureSpring({ fps: 30 });
    expect(nat).toBeGreaterThan(20);
    expect(spring({ frame: 20, fps: 30, durationInFrames: 20 })).toBeCloseTo(spring({ frame: nat, fps: 30 }), 6);
    expect(spring({ frame: 25, fps: 30, durationInFrames: 20 })).toBe(1);
    expect(spring({ frame: 0, fps: 30, reverse: true, durationInFrames: 30 })).toBeCloseTo(1, 2);
    expect(springEasing({ damping: 30, stiffness: 200, mass: 1 })(1)).toBe(1);
  });
});

describe('seeded random and noise', () => {
  it('is deterministic and well spread', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
    expect(random('x')).toBe(random('x'));
    const r = mulberry32(1);
    const first = [r(), r(), r()];
    const r2 = mulberry32(1);
    expect([r2(), r2(), r2()]).toEqual(first);
    const g = createRandom('spread');
    const vals = Array.from({ length: 5000 }, g);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    expect(mean).toBeGreaterThan(0.47); expect(mean).toBeLessThan(0.53);
    expect(vals.every((v) => v >= 0 && v < 1)).toBe(true);
  });
  it('value noise is smooth, bounded and seeded', () => {
    for (let x = 0; x < 20; x += 0.37) {
      const v = valueNoise1D(x, 7);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(Math.abs(valueNoise1D(x + 1e-4, 7) - v)).toBeLessThan(1e-2);
      expect(Math.abs(fractalNoise1D(x, 'cam'))).toBeLessThanOrEqual(1);
    }
    expect(valueNoise1D(3, 1)).toBeCloseTo(valueNoise1D(3, 1));
    expect(valueNoise1D(3.5, 1)).not.toBe(valueNoise1D(3.5, 2));
  });
});
