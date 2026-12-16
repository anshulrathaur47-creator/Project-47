import { describe, expect, it } from 'vitest';
import { createRegistries, type DrawCtx } from '@s47/core';
import { sfx } from '@s47/assets';
import {
  registerAll, EFFECTS, ELEMENTS, LOOKS, LOOK_DEFS, getLookSet, applyLookCpu, deltaE, skinMask,
  parseCube, serializeCube, identityCube, buildCube, sampleCube, cubeTo3D, CubeParseError, createLutStore, lutTextureSpec,
  buildCurveLut, applyCurvesCpu, liteUniforms, monotoneTangents, logTo709Cpu, LOG_PROFILES, decodeLog,
  colorUniforms, lookUniforms, counterValue, formatNumber, burstPoints, scribblePath, letterboxBarPx, timecode,
  withDefaults, punchScale, shakeAt, gaussianWeights,
} from '../src/index.ts';

const stubCtx = { gl: null, width: 1080, height: 1920, t: 0, fps: 30, seed: 1 } as unknown as DrawCtx;
const SKIN: [number, number, number] = [0.86, 0.62, 0.5]; // typical Indian/medium skin tone (sRGB)
const BLUE: [number, number, number] = [0.2, 0.35, 0.75];

describe('registerAll', () => {
  it('registers every effect and the 24 elements', () => {
    const reg = createRegistries();
    registerAll(reg);
    expect(reg.effects.list().length).toBe(EFFECTS.length);
    expect(reg.elements.list().length).toBe(24);
    const want = ['counter', 'bars', 'lowerthird', 'titlecard', 'progress', 'ticker', 'rec', 'burst', 'stars', 'timer', 'chat', 'notification',
      'callout', 'arrow', 'scribble', 'equalizer', 'socialpost', 'checklist', 'steps', 'quote', 'lightleak', 'grain', 'vignette', 'letterbox'];
    expect(ELEMENTS.map((e) => e.id).sort()).toEqual([...want].sort());
    for (const id of ['color', 'grade', 'curves', 'curves-lite', 'hsl', 'log-to-709', 'look', 'lut', 'vignette', 'grain', 'sharpen', 'letterbox', 'blur',
      'gaussian-blur', 'dir-blur', 'radial-blur', 'chroma-key', 'pixelate', 'duotone', 'crt', 'halation', 'glitch', 'shake', 'ken-burns', 'zoom-punch']) {
      expect(() => reg.effects.get(id), id).not.toThrow();
    }
  });
  it('every effect has a schema, passes with the shader contract and total uniforms()', () => {
    const ids = new Set<string>();
    for (const e of EFFECTS) {
      expect(ids.has(e.id), `duplicate ${e.id}`).toBe(false); ids.add(e.id);
      expect(e.schema.type).toBe('object');
      expect(e.passes.length).toBeGreaterThan(0);
      for (const p of e.passes) {
        expect(p.shader).toMatch(/^#version 300 es/);
        for (const decl of ['in vec2 vUv;', 'out vec4 outColor;', 'uniform sampler2D uTex;', 'uniform vec2 uRes;', 'uniform float uTime;']) expect(p.shader).toContain(decl);
        for (const params of [withDefaults(e.schema, {}), {}, { amount: 'x', intensity: NaN, look: 42 }]) {
          const u = p.uniforms(params, stubCtx);
          for (const [k, v] of Object.entries(u)) {
            const flat = Array.isArray(v) ? v.flat(2) : [v];
            for (const x of flat) if (typeof x === 'number') expect(Number.isFinite(x), `${e.id}.${k}`).toBe(true);
          }
        }
      }
      if (e.needs?.includes('lut3d')) expect(e.passes[0].shader).toContain('uniform highp sampler3D uLut;');
    }
  });
  it('element cues only use SFX ids from @s47/assets', () => {
    const known = new Set(sfx.map((s) => s.id));
    for (const el of ELEMENTS) for (const c of el.cues?.(el.defaults) ?? []) expect(known.has(c.sfxId), `${el.id}: ${c.sfxId}`).toBe(true);
  });
});

describe('looks', () => {
  it('has the 39 looks of BRIEF §1.6 with Hinglish labels and descriptions', () => {
    const want = 'portra kodak-2383 ektachrome fuji-eterna fuji-velvia cinestill-800t kodachrome bleach-bypass cross-process golden-hour blue-hour moody high-key low-key desert nordic horror-green dreamy finance-navy indian-wedding wedding-pastel day-for-night infrared selective-red matrix teal-orange-pro clean-commercial documentary-natural music-video-neon sepia two-strip cyberpunk vintage-70s 90s-camcorder sunset cool-corporate food-pop real-estate-bright gaming-vivid'.split(' ');
    expect(LOOKS.map((l) => l.id).sort()).toEqual([...want].sort());
    for (const l of LOOKS) { expect(l.hi.length).toBeGreaterThan(1); expect(l.description.length).toBeGreaterThan(15); expect(l.swatch[0]).toMatch(/^#[0-9a-f]{6}$/); }
  });
  it('intensity 0 is identity for every look', () => {
    for (const d of LOOK_DEFS) {
      const s = getLookSet(d.id);
      for (const c of [[0, 0, 0], [1, 1, 1], [0.3, 0.6, 0.9], SKIN, BLUE]) {
        const o = applyLookCpu(c, s, { intensity: 0 });
        o.forEach((v, i) => expect(Math.abs(v - c[i])).toBeLessThan(1 / 255));
      }
    }
  });
  it('every look visibly changes a neutral grey card at intensity 1', () => {
    for (const d of LOOK_DEFS) {
      const s = getLookSet(d.id);
      const maxDe = Math.max(...[[0.2, 0.2, 0.2], [0.5, 0.5, 0.5], [0.8, 0.8, 0.8], BLUE].map((c) => deltaE(c, applyLookCpu(c, s))));
      expect(maxDe, d.id).toBeGreaterThan(d.id === 'documentary-natural' ? 1.2 : 2); // documentary is subtle by design
    }
  });
  it('skin protect: teal-orange-pro moves skin < 3 ΔE but blue noticeably', () => {
    const s = getLookSet('teal-orange-pro');
    expect(skinMask(SKIN)).toBeGreaterThan(0.95);
    expect(skinMask(BLUE)).toBe(0);
    const dSkin = deltaE(SKIN, applyLookCpu(SKIN, s, { intensity: 1 }));
    const dBlue = deltaE(BLUE, applyLookCpu(BLUE, s, { intensity: 1 }));
    expect(dSkin).toBeLessThan(3);
    expect(dBlue).toBeGreaterThan(8);
  });
  it('lookUniforms falls back to a known look and clamps intensity', () => {
    const u = lookUniforms({ look: 'nope', intensity: 7 });
    expect(u.uIntensity).toBe(1);
    expect((u.uMix as number[]).length).toBe(9);
  });
});

describe('.cube LUTs', () => {
  it('identity 33³ round-trips through text and maps colours to themselves', () => {
    const text = serializeCube(identityCube(33));
    expect(text).toContain('LUT_3D_SIZE 33');
    const lut = parseCube(text);
    expect(lut.kind).toBe('3d'); expect(lut.size).toBe(33); expect(lut.data.length).toBe(33 ** 3 * 3);
    for (const c of [[0, 0, 0], [1, 1, 1], [0.123, 0.5, 0.987], [0.33, 0.66, 0.01]]) {
      sampleCube(lut, c).forEach((v, i) => expect(Math.abs(v - c[i])).toBeLessThan(1e-5));
    }
    const spec = lutTextureSpec(lut, 'k');
    expect(spec.depth).toBe(33); expect(spec.data.length).toBe(33 ** 3 * 4);
  });
  it('parses comments, CRLF, titles, domains and 1D LUTs; rejects bad files with line numbers', () => {
    const one = parseCube('# hi\r\nTITLE "Gamma"\r\nLUT_1D_SIZE 3\r\nDOMAIN_MIN 0 0 0\r\nDOMAIN_MAX 1 1 1\r\n0 0 0\r\n0.25 0.25 0.25\r\n1 1 1\r\n');
    expect(one.kind).toBe('1d'); expect(one.title).toBe('Gamma');
    expect(sampleCube(one, [0.5, 0.5, 0.5])[0]).toBeCloseTo(0.25, 5);
    expect(cubeTo3D(one, 17).size).toBe(17);
    expect(() => parseCube('LUT_3D_SIZE 2\n0 0 0\n1 1 1\n')).toThrow(CubeParseError);
    expect(() => parseCube('LUT_3D_SIZE 2\n0 0 x\n')).toThrow(/line 2/);
    expect(() => parseCube('0 0 0\n')).toThrow(CubeParseError);
  });
  it('built-in look and log LUTs bake from the store', () => {
    const st = createLutStore();
    expect(st.has('look:portra')).toBe(true);
    expect(st.get('log:slog3')?.size).toBe(33);
    st.set('mine', buildCube(5, (r, g, b) => [1 - r, 1 - g, 1 - b]));
    expect(st.list()).toEqual(['mine']); expect(st.version('mine')).toBeGreaterThan(0);
  });
});

describe('colour maths', () => {
  it('curves are identity by default and monotone with no overshoot', () => {
    const id = buildCurveLut(undefined);
    id.forEach((v, i) => expect(Math.abs(v - i / 255)).toBeLessThan(1e-6));
    const s = buildCurveLut([[0, 0], [0.25, 0.15], [0.5, 0.5], [0.75, 0.88], [1, 1]]);
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeGreaterThanOrEqual(s[i - 1] - 1e-7);
    expect(applyCurvesCpu([0.5, 0.5, 0.5], {})).toEqual([0.5, 0.5, 0.5]);
    expect(monotoneTangents([0, 0.5, 1], [0, 1, 1])[1]).toBe(0);
    const lite = liteUniforms({});
    expect(lite.uY.length).toBe(20); expect(lite.uM.every((m) => Math.abs(m - 1) < 1e-9)).toBe(true);
  });
  it('log decoders hit their published 18% grey code values', () => {
    // 18% grey per the vendor white papers. S-Log3/V-Log take legal-range video decoded to 0..1
    // (10-bit code 420 / 433), the others full-range values.
    const grey: Record<string, number> = { slog3: (420 - 64) / 876, vlog: (433 - 64) / 876, clog3: 0.343, flog: 0.46, applelog: 0.488 };
    for (const p of LOG_PROFILES) {
      const lin = decodeLog(p, grey[p]);
      expect(lin, p).toBeGreaterThan(0.12); expect(lin, p).toBeLessThan(0.26);
    }
    const out = logTo709Cpu('slog3', [420 / 1023, 420 / 1023, 420 / 1023]);
    expect(out[0]).toBeGreaterThan(0.3); expect(out[0]).toBeLessThan(0.6);
  });
  it('colour defaults are neutral', () => {
    const u = colorUniforms({});
    expect(u.uWhite).toEqual([1, 1, 1]); expect(u.uGain).toEqual([1, 1, 1]); expect(u.uGammaExp).toEqual([1, 1, 1]);
  });
  it('gaussian weights sum to 1', () => {
    const w = gaussianWeights(8);
    const sum = w[0] + 2 * w.slice(1).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 4);
  });
});

describe('transforms + elements (pure parts)', () => {
  it('zoom punch peaks at hit times and shake is deterministic', () => {
    const p = { times: [1], scale: 0.2, attack: 0.05, decay: 0.3 };
    expect(punchScale(1, p)).toBeCloseTo(1.2, 3);
    expect(punchScale(3, p)).toBe(1);
    expect(shakeAt(0.7, 5, { amplitude: 20 })).toEqual(shakeAt(0.7, 5, { amplitude: 20 }));
    expect(shakeAt(0.7, 5, { amplitude: 20 }).offset).not.toEqual(shakeAt(0.7, 6, { amplitude: 20 }).offset);
  });
  it('counter / number formats', () => {
    expect(formatNumber(1234567, 'indian')).toBe('12,34,567');
    expect(formatNumber(1234567, 'intl')).toBe('1,234,567');
    expect(formatNumber(25_00_000, 'compact-in')).toBe('25 L');
    expect(formatNumber(3_20_00_000, 'compact-in')).toBe('3.2 Cr');
    expect(counterValue(100, { from: 0, to: 500 })).toBe(500);
    expect(counterValue(0, { from: 0, to: 500 })).toBe(0);
    expect(timecode(61.5, 30)).toBe('00:01:01:15');
  });
  it('geometry helpers are deterministic and sane', () => {
    expect(burstPoints(12, 100, 70, 0.5, 's')).toEqual(burstPoints(12, 100, 70, 0.5, 's'));
    expect(burstPoints(12, 100, 70, 0.5, 's').length).toBe(24);
    expect(scribblePath('circle', 400, 200, 0.6, 'a').length).toBeGreaterThan(50);
    expect(letterboxBarPx(1080, 1920, '10%')).toBe(192);
    expect(letterboxBarPx(1080, 1920, '2.39')).toBeCloseTo((1920 - 1080 / 2.39) / 2, 5);
  });
  it('element defaults come from schemas and Hinglish labels exist', () => {
    for (const el of ELEMENTS) {
      expect(el.schema.type).toBe('object');
      for (const [k, s] of Object.entries(el.schema.properties ?? {})) if (s.default !== undefined) expect(el.defaults[k], `${el.id}.${k}`).toEqual(s.default);
      expect(el.hi?.length).toBeGreaterThan(1);
    }
  });
});
