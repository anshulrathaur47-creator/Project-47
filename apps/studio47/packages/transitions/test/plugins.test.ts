import { describe, expect, it } from 'vitest';
import { createRegistries, createProject, applyCommands, sequentialIds, type Command, type Transition } from '@s47/core';
import { TRANSITION_SFX_IDS, sfxById } from '@s47/assets';
import {
  registerAll, TRANSITIONS, TRANSITION_IDS, getTransition, transitionUniforms, encodeParam, transitionSeed,
  cuesForProject, cuesForTransition, cueTime, sfxPeak, SFX_TIMING, CUSTOM_SFX_GAIN,
  cpuTransition, CPU_TRANSITIONS, settleWobble, SETTLE_DURATION, buildTransitionShader,
} from '../src/index.ts';

const BRIEF: Record<string, [number, string[]]> = {
  'whip': [0.42, ['whip-pan']], 'zoom-through': [0.55, ['whoosh-deep', 'boom']], 'cube-flip': [0.62, ['whoosh-fast']],
  'swipe-up': [0.45, ['whoosh-soft']], 'push': [0.45, ['whoosh-soft']], 'iris': [0.5, ['camera-shutter', 'sparkle']],
  'shutter': [0.35, ['camera-shutter']], 'flash-white': [0.2, ['pop']], 'dip-black': [0.6, []], 'crossfade': [0.5, []],
  'glitch': [0.3, ['glitch']], 'light-leak': [0.6, ['swoosh-reverse']], 'luma-wipe': [0.5, []], 'zoom-blur': [0.4, ['whoosh-fast']],
};

describe('plugins', () => {
  it('ships exactly the 14 v1 transitions with BRIEF lengths and SFX', () => {
    expect(TRANSITION_IDS).toEqual(Object.keys(BRIEF));
    for (const t of TRANSITIONS) {
      expect(t.defaultDuration, t.id).toBe(BRIEF[t.id][0]);
      expect(t.sfx, t.id).toEqual(BRIEF[t.id][1]);
      expect(t.progressEase).toBe('linear');
      expect(t.name.length).toBeGreaterThan(0);
    }
  });

  it('every SFX id exists in the @s47/assets manifest and TRANSITION_SFX_IDS', () => {
    for (const t of TRANSITIONS) for (const s of t.sfx) {
      expect((TRANSITION_SFX_IDS as readonly string[]).includes(s), `${t.id}:${s}`).toBe(true);
      expect(sfxById(s), s).toBeDefined();
      expect(SFX_TIMING[s], `timing for ${s}`).toBeDefined();
    }
  });

  it('shaders follow the contract and declare every schema uniform', () => {
    for (const t of TRANSITIONS) {
      const s = t.shader;
      expect(s.startsWith('#version 300 es\n')).toBe(true);
      for (const u of ['uniform sampler2D uFrom', 'uniform sampler2D uTo', 'uniform float uProgress', 'uniform vec2 uRes', 'in vec2 vUv', 'out vec4 outColor']) expect(s).toContain(u);
      expect(s).toMatch(/void main\(\)/);
      expect(s).not.toMatch(/\brandom\(|Math\.random/);
      for (const [param, prop] of Object.entries(t.schema.properties ?? {})) {
        const p = prop as { uniform: string; glsl: string; default: unknown };
        expect(p.uniform).toBe(`u${param[0].toUpperCase()}${param.slice(1)}`);
        expect(s, `${t.id} declares ${p.uniform}`).toMatch(new RegExp(`uniform (int|float|vec2|vec3) ${p.uniform};`));
        expect(t.defaults[param]).toEqual(p.default);
      }
    }
  });

  it('every schema default validates against its own bounds / enum', () => {
    for (const t of TRANSITIONS) for (const [k, prop] of Object.entries(t.schema.properties ?? {})) {
      const p = prop as { default: unknown; minimum?: number; maximum?: number; enum?: unknown[] };
      if (p.enum) expect(p.enum, `${t.id}.${k}`).toContain(p.default);
      if (typeof p.default === 'number') { expect(p.default).toBeGreaterThanOrEqual(p.minimum!); expect(p.default).toBeLessThanOrEqual(p.maximum!); }
    }
  });

  it('registerAll registers all 14 (no side effects on import)', () => {
    const reg = createRegistries();
    expect(reg.transitions.list()).toHaveLength(0);
    registerAll(reg);
    expect(reg.transitions.list().map((t) => t.id)).toEqual(TRANSITION_IDS);
    expect(reg.transitions.get('whip')).toBe(getTransition('whip'));
  });

  it('buildTransitionShader wraps third-party bodies with the prelude', () => {
    const s = buildTransitionShader('void main(){ outColor = mix(fromClamp(vUv), toClamp(vUv), uProgress); }');
    expect(s).toContain('uniform sampler2D uFrom');
  });
});

describe('uniforms', () => {
  it('encodes params with fallbacks to defaults', () => {
    const whip = getTransition('whip')!;
    const u = transitionUniforms(whip, { direction: 'down', blur: 1.5 }, 0.3, 540, 960);
    expect(u.uDirection).toEqual({ type: 'int', value: 3 });
    expect(u.uBlur.value).toBe(1.5);
    expect(u.uGap.value).toBe(0.2);
    expect(u.uRes.value).toEqual([540, 960]);
    expect(u.uProgress.value).toBe(0.3);
    expect(transitionUniforms(whip, { direction: 'sideways' }, 2, 1, 1).uDirection.value).toBe(0);
    expect(transitionUniforms(whip, {}, 2, 1, 1).uProgress.value).toBe(1);
    expect(transitionUniforms(whip, undefined, NaN, 1, 1).uProgress.value).toBe(0);
  });

  it('encodes colours, points and booleans', () => {
    expect(encodeParam('vec3', '#ff8000', '#000000')).toEqual([1, 128 / 255, 0]);
    expect(encodeParam('vec3', 'nope', '#ffffff')).toEqual([1, 1, 1]);
    expect(encodeParam('vec2', [0.2, 0.7], [0.5, 0.5])).toEqual([0.2, 0.7]);
    expect(encodeParam('vec2', [0.2], [0.5, 0.5])).toEqual([0.5, 0.5]);
    expect(encodeParam('float', true, false)).toBe(1);
    expect(encodeParam('float', undefined, false)).toBe(0);
    expect(encodeParam('float', Infinity, 0.4)).toBe(0.4);
  });

  it('seeds come from params.seed or a hash of the clip id', () => {
    expect(transitionSeed({ seed: 1234.7 })).toBe(234);
    expect(transitionSeed({ clipId: 'abc' })).toBe(transitionSeed({ clipId: 'abc' }));
    expect(transitionSeed({ clipId: 'abc' })).not.toBe(transitionSeed({ clipId: 'abd' }));
    expect(transitionSeed({})).toBe(0);
  });
});

describe('SFX cues', () => {
  it('a whoosh peaks exactly on the cut, so it starts before the cut', () => {
    const [c] = cuesForTransition({ transitionId: 'whip', duration: 0.42, params: {}, sfx: 'auto' }, 5);
    expect(c.sfxId).toBe('whip-pan');
    expect(c.t).toBeCloseTo(5 - SFX_TIMING['whip-pan'].peak, 9);
    expect(c.t + sfxPeak('whip-pan')).toBeCloseTo(5, 9);
    expect(c.t).toBeLessThan(5);
  });

  it('every built-in transition places each cue at its spec offset', () => {
    const cut = 10;
    for (const t of TRANSITIONS) {
      const cues = cuesForTransition({ transitionId: t.id, duration: t.defaultDuration, params: {}, sfx: 'auto' }, cut);
      expect(cues.map((c) => c.sfxId), t.id).toEqual(t.cues.map((c) => c.sfx));
      cues.forEach((c, i) => {
        const spec = t.cues[i];
        const anchor = cut + (spec.at - 0.5) * t.defaultDuration;
        expect(c.t, `${t.id}/${spec.sfx}`).toBeCloseTo(anchor - (spec.align === 'peak' ? SFX_TIMING[spec.sfx].peak : 0), 9);
        // every cue lands within the transition window ± the sound's lead-in
        expect(c.t).toBeGreaterThanOrEqual(cut - t.defaultDuration / 2 - SFX_TIMING[spec.sfx].peak - 1e-9);
        expect(c.t).toBeLessThanOrEqual(cut + t.defaultDuration / 2);
        expect(c.gain).toBeGreaterThan(0); expect(c.gain).toBeLessThanOrEqual(1);
      });
    }
  });

  it('specific checks: zoom-through boom just after the cut, iris shutter at the window start, flash pop just before the cut', () => {
    const z = cuesForTransition({ transitionId: 'zoom-through', duration: 0.55, params: {}, sfx: 'auto' }, 3);
    expect(z.find((c) => c.sfxId === 'boom')!.t).toBeCloseTo(3 + 0.06 * 0.55, 9);
    const ir = cuesForTransition({ transitionId: 'iris', duration: 0.5, params: {}, sfx: 'auto' }, 3);
    expect(ir[0]).toMatchObject({ sfxId: 'camera-shutter' }); expect(ir[0].t).toBeCloseTo(2.75, 9);
    const f = cuesForTransition({ transitionId: 'flash-white', duration: 0.2, params: {}, sfx: 'auto' }, 3);
    expect(f[0].t).toBeCloseTo(3 - 0.08 * 0.2, 9);
  });

  it("handles 'none', a custom id, unknown ids, zero length and early cuts", () => {
    const inst = (sfx: string, d = 0.5) => ({ transitionId: 'crossfade', duration: d, params: {}, sfx });
    expect(cuesForTransition(inst('none'), 3)).toEqual([]);
    expect(cuesForTransition(inst('auto'), 3)).toEqual([]);  // crossfade is silent
    const [c] = cuesForTransition(inst('boom'), 3);
    expect(c).toEqual({ t: 3 - sfxPeak('boom'), sfxId: 'boom', gain: CUSTOM_SFX_GAIN });
    expect(cuesForTransition(inst('no-such-sfx'), 3)).toEqual([]);
    expect(cuesForTransition(inst('boom', 0), 3)).toEqual([]);
    expect(cuesForTransition({ transitionId: 'whip', duration: 0.42, params: {}, sfx: 'auto' }, 0.05)[0].t).toBe(0);
  });

  it('third-party transitions cue their first sfx on the cut', () => {
    const custom: Transition = { id: 'x', name: 'X', defaultDuration: 0.4, sfx: ['ding'], schema: {}, shader: '' };
    const [c] = cuesForTransition({ transitionId: 'x', duration: 0.4, params: {}, sfx: 'auto' }, 2, custom);
    expect(c.sfxId).toBe('ding'); expect(c.t).toBeCloseTo(2 - sfxPeak('ding'), 9);
    expect(cueTime({ sfx: 'pop', at: 0, align: 'onset', gain: 1 }, 2, 0.4)).toBeCloseTo(1.8, 9);
  });

  it('cuesForProject collects visible tracks, sorted, and skips hidden / non-solo tracks', () => {
    const ids = sequentialIds('s');
    let p = createProject({ now: 0, id: 'P', newId: ids });
    const main = p.tracks.find((t) => t.kind === 'video')!.id;
    const over = p.tracks.find((t) => t.kind === 'overlay')!.id;
    const cmds: Command[] = [{ type: 'asset.add', label: '', payload: { asset: { id: 'v', kind: 'video', name: 'v', uri: { scheme: 'file', path: '/v' }, duration: 60 } } }];
    for (let i = 0; i < 4; i++) cmds.push({ type: 'clip.add', label: '', payload: { trackId: main, clip: { id: `m${i}`, type: 'media', assetId: 'v', start: i * 2, duration: 2, in: 0, speed: 1, effects: [] } } });
    cmds.push({ type: 'clip.add', label: '', payload: { trackId: over, clip: { id: 'o1', type: 'media', assetId: 'v', start: 1, duration: 2, in: 0, speed: 1, effects: [] } } });
    cmds.push({ type: 'transition.set', label: '', payload: { clipId: 'm1', transition: { transitionId: 'whip', duration: 0.42, params: {}, sfx: 'auto' } } });
    cmds.push({ type: 'transition.set', label: '', payload: { clipId: 'm2', transition: { transitionId: 'iris', duration: 0.5, params: {}, sfx: 'auto' } } });
    cmds.push({ type: 'transition.set', label: '', payload: { clipId: 'm3', transition: { transitionId: 'glitch', duration: 0.3, params: {}, sfx: 'none' } } });
    cmds.push({ type: 'transition.set', label: '', payload: { clipId: 'o1', transition: { transitionId: 'flash-white', duration: 0.2, params: {}, sfx: 'auto' } } });
    const r = applyCommands(p, cmds, { now: 0, newId: ids });
    expect(r.result.ok, r.result.error).toBe(true);
    p = r.project;
    const cues = cuesForProject(p);
    expect(cues.map((c) => c.sfxId)).toEqual(['pop', 'whip-pan', 'camera-shutter', 'sparkle']);
    for (let i = 1; i < cues.length; i++) expect(cues[i].t).toBeGreaterThanOrEqual(cues[i - 1].t);
    const hidden = { ...p, tracks: p.tracks.map((t) => (t.id === over ? { ...t, hidden: true } : t)) };
    expect(cuesForProject(hidden).map((c) => c.sfxId)).toEqual(['whip-pan', 'camera-shutter', 'sparkle']);
    const solo = { ...p, tracks: p.tracks.map((t) => (t.id === over ? { ...t, solo: true } : t)) };
    expect(cuesForProject(solo).map((c) => c.sfxId)).toEqual(['pop']);
    // a registry override wins for the same id
    const reg = createRegistries(); registerAll(reg);
    reg.transitions.register({ ...getTransition('whip')!, cues: [{ sfx: 'ding', at: 0.5, align: 'onset', gain: 0.2 }] } as Transition);
    expect(cuesForProject(p, { registry: reg.transitions }).map((c) => c.sfxId)).toContain('ding');
  });
});

describe('CPU reference', () => {
  const N = 16;
  const solid = (r: number, g: number, b: number) => { const a = new Uint8Array(N * 4); for (let i = 0; i < N; i++) a.set([r, g, b, 255], i * 4); return a; };
  const A = solid(200, 40, 40), B = solid(20, 60, 220);
  const close = (out: Float32Array, src: Uint8Array) => { for (let i = 0; i < out.length; i++) expect(Math.abs(out[i] - src[i] / 255)).toBeLessThan(1e-6); };

  it('every CPU transition equals the endpoints exactly at 0 and 1', () => {
    for (const id of CPU_TRANSITIONS) { close(cpuTransition(id, A, B, 0), A); close(cpuTransition(id, A, B, 1), B); }
  });

  it('crossfade is the S-curve / linear mix; linear-light stays brighter than sRGB mid-way', () => {
    const mid = cpuTransition('crossfade', A, B, 0.5);
    expect(mid[0]).toBeCloseTo((200 + 20) / 2 / 255, 6);
    expect(cpuTransition('crossfade', A, B, 0.25, { mode: 'linear' })[0]).toBeCloseTo((200 * 0.75 + 20 * 0.25) / 255, 6);
    const ll = cpuTransition('crossfade', A, B, 0.5, { mode: 'linear-light' });
    expect(ll[0]).toBeGreaterThan(mid[0]);
  });

  it('dip-black is pure colour through the hold; flash-white peaks on the cut', () => {
    const d = cpuTransition('dip-black', A, B, 0.5);
    expect([d[0], d[1], d[2], d[3]]).toEqual([0, 0, 0, 1]);
    const tinted = cpuTransition('dip-black', A, B, 0.5, { color: '#ff0000' });
    expect(tinted[0]).toBe(1);
    const f = cpuTransition('flash-white', A, B, 0.5);
    expect(f[0]).toBeCloseTo(1, 6); expect(f[2]).toBeCloseTo(1, 6);
    const f2 = cpuTransition('flash-white', A, B, 0.5, { intensity: 0.5 });
    expect(f2[0]).toBeLessThan(1);
  });

  it('rejects mismatched buffers', () => { expect(() => cpuTransition('crossfade', A, new Uint8Array(8), 0.5)).toThrow(); });
});

describe('settle wobble', () => {
  it('is a single bump over 0.15 s', () => {
    expect(SETTLE_DURATION).toBe(0.15);
    expect(settleWobble(0)).toBe(0); expect(settleWobble(0.15)).toBe(0); expect(settleWobble(-1)).toBe(0);
    expect(settleWobble(0.075)).toBeCloseTo(0.014, 9);
  });
});
