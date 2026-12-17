import { describe, it, expect } from 'vitest';
import { resolveParam, lerpValue, lerpColor, parseHex, toHex, splitParam, getAtPath, setAtPath, addKeyframe, removeKeyframe, isKeyframed, resolveProps, type Param, type Rect } from '../src/index.ts';

const kf = <T,>(...ks: [number, T, any?][]): Param<T> => ({ kf: ks.map(([t, v, ease]) => ({ t, v, ease: ease ?? 'linear' })) });

describe('resolveParam keyframe golden values', () => {
  const p = kf<number>([0, 0], [1, 10, 'easeIn'], [2, 20, 'hold'], [3, 0]);
  it('static values pass through', () => { expect(resolveParam(5, 3)).toBe(5); expect(resolveParam(undefined, 1, 9)).toBe(9); });
  it('linear segment', () => { expect(resolveParam(p, 0.5)).toBeCloseTo(5); expect(resolveParam(p, 0.25)).toBeCloseTo(2.5); });
  it('ease of the left keyframe shapes the segment', () => { expect(resolveParam(p, 1.5)).toBeCloseTo(10 + 10 * 0.125); });
  it('hold keeps the value until the next key', () => { expect(resolveParam(p, 2.5)).toBe(20); expect(resolveParam(p, 2.999)).toBe(20); expect(resolveParam(p, 3)).toBe(0); });
  it('clamps outside the keys', () => { expect(resolveParam(p, -1)).toBe(0); expect(resolveParam(p, 99)).toBe(0); });
  it('exact keyframe times', () => { expect(resolveParam(p, 1)).toBe(10); expect(resolveParam(p, 2)).toBe(20); });
  it('bezier and spring easings', () => {
    const b = kf<number>([0, 0, { bezier: [0.42, 0, 0.58, 1] }], [2, 100]);
    expect(resolveParam(b, 1)).toBeCloseTo(50, 4);
    const s = kf<number>([0, 0, { spring: { damping: 10, stiffness: 100, mass: 1 } }], [1, 1]);
    expect(resolveParam(s, 1)).toBe(1);
    expect(Math.max(...Array.from({ length: 40 }, (_, i) => resolveParam(s, i / 40)))).toBeGreaterThan(1);
  });
  it('unsorted keyframes still resolve', () => { expect(resolveParam({ kf: [{ t: 2, v: 20, ease: 'linear' }, { t: 0, v: 0, ease: 'linear' }] }, 1)).toBeCloseTo(10); });
});

describe('value lerp', () => {
  it('colours', () => {
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpColor('#f00', '#00f', 0.25)).toBe('#bf0040');
    expect(parseHex('#11223380')).toEqual([17, 34, 51, 128 / 255]);
    expect(toHex([255, 0, 0, 0.5])).toBe('#ff000080');
    expect(resolveParam(kf<string>([0, '#ff0000'], [1, '#00ff00']), 0.5)).toBe('#808000');
  });
  it('rects, arrays and objects', () => {
    const r = resolveParam(kf<Rect>([0, { x: 0, y: 0, w: 1, h: 1 }], [2, { x: 0.2, y: 0.1, w: 0.6, h: 0.8 }]), 1);
    expect(r.x).toBeCloseTo(0.1); expect(r.y).toBeCloseTo(0.05); expect(r.w).toBeCloseTo(0.8); expect(r.h).toBeCloseTo(0.9);
    expect(lerpValue([0, 10], [10, 20], 0.5)).toEqual([5, 15]);
    expect(lerpValue('a', 'b', 0.5)).toBe('a');
    expect(lerpValue('a', 'b', 1)).toBe('b');
    expect(lerpValue(true, false, 0.9)).toBe(true);
  });
  it('resolveProps', () => { expect(resolveProps({ a: 1, b: kf<number>([0, 0], [1, 1]) }, 0.5)).toEqual({ a: 1, b: 0.5 }); });
});

describe('splitParam continuity', () => {
  it('values match on both sides of the split', () => {
    const p = kf<number>([0, 0, 'easeInOut'], [2, 100, 'linear'], [4, 0]);
    for (const at of [0.7, 2, 3.1]) {
      const [l, r] = splitParam(p, at);
      for (const t of [0, 0.3, 0.69, at]) if (t <= at) expect(resolveParam(l, t)).toBeCloseTo(resolveParam(p, t), 6);
      for (const t of [at, at + 0.2, 3.9]) if (t >= at) expect(resolveParam(r, t - at)).toBeCloseTo(resolveParam(p, t), t === at ? 6 : 0);
    }
    expect(splitParam(5, 1)).toEqual([5, 5]);
  });
});

describe('paths and keyframe edit helpers', () => {
  const clip = { transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 }, effects: [{ id: 'e1', effectId: 'blur', enabled: true, params: { amount: 3 } }] };
  it('get/set by path including effects.<id>', () => {
    expect(getAtPath(clip, 'transform.scale')).toBe(1);
    expect(getAtPath(clip, 'effects.e1.params.amount')).toBe(3);
    expect(getAtPath(clip, 'effects.zz.params.amount')).toBeUndefined();
    const c2 = setAtPath(clip, 'effects.e1.params.amount', 7);
    expect(getAtPath(c2, 'effects.e1.params.amount')).toBe(7);
    expect(clip.effects[0].params.amount).toBe(3); // immutable
    expect(c2.transform).toBe(clip.transform);       // structural sharing
  });
  it('add/remove keyframes', () => {
    let p: Param<number> = 5;
    p = addKeyframe(p, { t: 1, v: 10, ease: 'linear' });
    p = addKeyframe(p, { t: 0, v: 0, ease: 'linear' });
    p = addKeyframe(p, { t: 1, v: 20, ease: 'linear' }); // replaces at same t
    expect(isKeyframed(p) && p.kf.map((k) => [k.t, k.v])).toEqual([[0, 0], [1, 20]]);
    p = removeKeyframe(p, 0);
    expect(isKeyframed(p) && p.kf.length).toBe(1);
  });
});
