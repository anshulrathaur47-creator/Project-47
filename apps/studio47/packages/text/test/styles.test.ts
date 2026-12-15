import { describe, expect, it } from 'vitest';
import type { Caption, DrawCtx, Registries } from '@s47/core';
import { createRegistries } from '@s47/core';
import { fontFamilies, sfxById } from '@s47/assets';
import { registerAll, allStyles, CAPTION_STYLE_IDS, TEXT_STYLE_IDS, getStyle, captionClipCues, makePaginate, captionBox, CAPTION_STYLE_SPECS, fontsAvailable } from '../src/index.ts';

/** Minimal recording 2D context (node has no canvas): enough to run every draw path. */
function mockCtx() {
  const calls: { name: string; args: unknown[] }[] = [];
  const state: Record<string, unknown> = { font: '10px sans-serif', globalAlpha: 1, letterSpacing: '0px' };
  const stack: Record<string, unknown>[] = [];
  const grad = { addColorStop() {} };
  const target: Record<string, unknown> = {
    save() { stack.push({ ...state }); },
    restore() { Object.assign(state, stack.pop() ?? {}); },
    measureText(t: string) {
      const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(String(state.font))?.[1] ?? '10');
      return { width: [...t].length * px * 0.55, fontBoundingBoxAscent: px * 0.9, fontBoundingBoxDescent: px * 0.25, actualBoundingBoxAscent: px * 0.7, actualBoundingBoxDescent: px * 0.1 };
    },
    createLinearGradient: () => grad, createRadialGradient: () => grad,
  };
  const ctx = new Proxy(target, {
    get(t, k: string) {
      if (k in t) return t[k];
      if (k in state) return state[k];
      return (...args: unknown[]) => { calls.push({ name: k, args }); };
    },
    set(_t, k: string, v) { state[k] = v; return true; },
    has(t, k) { return k in t || k in state || k === 'letterSpacing'; },
  });
  return { ctx: ctx as unknown as OffscreenCanvasRenderingContext2D, calls, stack };
}

function drawCtx(ctx: OffscreenCanvasRenderingContext2D, faceBox?: DrawCtx['faceBox']): DrawCtx {
  return {
    gl: null as unknown as WebGL2RenderingContext, ctx2d: ctx, width: 1080, height: 1920, t: 0.5, fps: 30, seed: 7,
    assets: { get: () => undefined, image: () => undefined }, fonts: { ensure: () => Promise.resolve(), isLoaded: () => true },
    textures: { acquire: () => null as unknown as WebGLTexture, release() {} }, analysis: () => undefined, faceBox,
  };
}

const page: Caption = {
  text: 'मेरा दिल तो Pagal hai', startMs: 0, endMs: 2000,
  words: [{ w: 'मेरा', t: 0, e: 0.3 }, { w: 'दिल', t: 0.3, e: 0.6, key: true }, { w: 'तो', t: 0.6, e: 0.8 }, { w: 'Pagal', t: 0.8, e: 1.2 }, { w: 'hai', t: 1.2, e: 1.5 }],
};

describe('registry', () => {
  it('registerAll registers every v1 caption style and the text styles', () => {
    const reg: Registries = createRegistries();
    registerAll(reg);
    const ids = reg.captionStyles.list().map((s) => s.id);
    expect(ids).toEqual([...CAPTION_STYLE_IDS, ...TEXT_STYLE_IDS]);
    expect(CAPTION_STYLE_SPECS.map(([s]) => s.id)).toEqual([...CAPTION_STYLE_IDS]);
  });
  it('every style uses bundled fonts and has a complete schema', () => {
    const fams = new Set(fontFamilies());
    for (const s of allStyles()) {
      expect(fontsAvailable(s.fonts).missing).toEqual([]);
      for (const f of s.fonts) expect(fams.has(f)).toBe(true);
      expect(s.schema.type).toBe('object');
      const props = s.schema.properties!;
      for (const [k, v] of Object.entries(props)) {
        expect(v.default, `${s.id}.${k}`).not.toBeUndefined();
        if (/color|Color|^box$|^card$|^chip$|^pill$|^panel$|^bar$|^dot$|^marker$/.test(k) && v.type === 'string' && k !== 'boxOpacity') expect(v.format, `${s.id}.${k}`).toBe('color');
        if (v.type === 'number' || v.type === 'integer') { expect(typeof v.minimum).toBe('number'); expect(typeof v.maximum).toBe('number'); expect(typeof v.step).toBe('number'); }
      }
      if (s.fonts.length) expect(props.font?.format).toBe('font');
      expect(Object.keys(s.defaults).length).toBeGreaterThan(0);
    }
  });
  it('cue SFX ids exist in @s47/assets', () => {
    for (const s of allStyles()) for (const q of s.cues?.(page) ?? []) { expect(sfxById(q.sfxId), `${s.id}:${q.sfxId}`).toBeTruthy(); expect(q.gain).toBeGreaterThan(0); }
    expect(getStyle('halo-cut')!.cues!(page)).toEqual([{ t: 0, sfxId: 'pop', gain: 0.35 }]);
    expect(getStyle('terminal')!.cues!(page).length).toBe(5);
    expect(getStyle('minimal-mono')!.cues!(page)).toEqual([]);
  });
  it('captionClipCues offsets to timeline time; makePaginate falls back', () => {
    const clip = { id: 'c', type: 'captions' as const, start: 10, duration: 5, effects: [], styleId: 'halo-cut', mode: 'word' as const, cues: [page, { ...page, startMs: 6000, endMs: 7000 }] };
    expect(captionClipCues(clip, getStyle('halo-cut')!)).toEqual([{ t: 10, sfxId: 'pop', gain: 0.35 }]);
    expect(makePaginate()('nope', page.words!).length).toBeGreaterThan(0);
  });
});

describe('draw (mock canvas)', () => {
  for (const s of allStyles()) {
    it(`${s.id} draws without throwing at several times and keeps save/restore balanced`, () => {
      for (const t of [0, 0.05, 0.31, 0.5, 1.0, 1.9, 1.999]) {
        const { ctx, calls, stack } = mockCtx();
        s.draw(drawCtx(ctx), page, t, { ...s.defaults, cues: [page, { ...page, startMs: 2000, endMs: 3000 }], cueIndex: 0, beats: [0, 0.5, 1], location: 'Jaipur' });
        expect(stack.length).toBe(0);
        if (t > 0.02 && t < 1.9) expect(calls.some((c) => c.name === 'fillText' || c.name === 'fill' || c.name === 'fillRect'), `${s.id}@${t}`).toBe(true);
      }
    });
  }
  it('face dodge moves the caption box off the face', () => {
    const spec = CAPTION_STYLE_SPECS.find(([x]) => x.id === 'halo-cut')![0];
    const { ctx } = mockCtx();
    const style = getStyle('halo-cut')!;
    const plain = captionBox(spec, drawCtx(ctx), page, 0.5, style.defaults)!;
    const face = { x: 0.2, y: (plain.y - 40) / 1920, w: 0.6, h: (plain.h + 80) / 1920 };
    const dodged = captionBox(spec, drawCtx(ctx, face), page, 0.5, style.defaults)!;
    expect(dodged.dodged).toBe(true);
    expect(dodged.y + dodged.h <= face.y * 1920 || dodged.y >= (face.y + face.h) * 1920).toBe(true);
  });
  it('handles empty pages and text clips without words', () => {
    for (const s of allStyles()) {
      const { ctx } = mockCtx();
      s.draw(drawCtx(ctx), { text: '', startMs: 0, endMs: 1000 }, 0.5, s.defaults);
      s.draw(drawCtx(ctx), { text: 'Title\nsub line', startMs: 0, endMs: 3000, words: [] }, 1, s.defaults);
    }
  });
});
