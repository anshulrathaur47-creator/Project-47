import { describe, expect, it } from 'vitest';
import { createProject, type Project, type RenderGraph, type ResolvedTransform } from '@s47/core';
import { apply, coverSize, layerMatrix, sanitizeCrop } from '../src/math.ts';
import { paramToUniform, toUniformArray, uName } from '../src/gl/shaderCache.ts';
import { isFullShader, normalizeFullShader, pluginFragment } from '../src/gl/shaders.ts';
import { DrawCache, drawKey, propsSignature } from '../src/text2d.ts';
import { Player, safeZoneRects } from '../src/player.ts';
import { blendMode } from '../src/engine.ts';
import { withSchemaDefaults, parseBackground } from '../src/compositor.ts';
import { RemoteSourceProvider } from '../src/worker/host.ts';
import { cloneableAnalysis } from '../src/worker/protocol.ts';
import { matteBytes } from '../src/layers/matte.ts';
import * as api from '../src/index.ts';

const T0: ResolvedTransform = { x: 0.5, y: 0.5, scale: 1, rotation: 0, anchorX: 0.5, anchorY: 0.5, rotX: 0, rotY: 0 };
/** Layer-space point → target px. */
function toPx(t: ResolvedTransform, lw: number, lh: number, u: number, v: number, W = 1080, H = 1920, tw = W, th = H) {
  const g = layerMatrix(t, lw, lh, W, H, tw, th);
  const [x, y, , w] = apply(g.mvp, u, v);
  return [((x / w) + 1) / 2 * tw, (1 - (y / w)) / 2 * th];
}

describe('geometry', () => {
  it('identity transform of a frame-sized layer covers the target exactly', () => {
    expect(toPx(T0, 1080, 1920, 0, 0)).toEqual([0, 0]);
    const [x, y] = toPx(T0, 1080, 1920, 1, 1);
    expect(x).toBeCloseTo(1080); expect(y).toBeCloseTo(1920);
  });
  it('x/y are normalised anchor positions; scale is about the anchor', () => {
    const t = { ...T0, x: 0.25, y: 0.75, scale: 0.5 };
    const c = toPx(t, 1080, 1920, 0.5, 0.5);
    expect(c[0]).toBeCloseTo(270); expect(c[1]).toBeCloseTo(1440);
    const tl = toPx(t, 1080, 1920, 0, 0);
    expect(tl[0]).toBeCloseTo(270 - 270); expect(tl[1]).toBeCloseTo(1440 - 480);
  });
  it('rotation is clockwise on screen, around the anchor', () => {
    const t = { ...T0, rotation: 90 };
    // the layer's top-centre point moves to the right of the centre
    const p = toPx(t, 1000, 1000, 0.5, 0, 1000, 1000);
    expect(p[0]).toBeCloseTo(1000); expect(p[1]).toBeCloseTo(500);
  });
  it('anchor at the top-left pins that corner to (x, y)', () => {
    const t = { ...T0, anchorX: 0, anchorY: 0, x: 0.1, y: 0.2, scale: 2, rotation: 33 };
    const p = toPx(t, 300, 200, 0, 0);
    expect(p[0]).toBeCloseTo(108); expect(p[1]).toBeCloseTo(384);
  });
  it('render scale maps project px to target px', () => {
    const p = toPx({ ...T0, x: 0.5, y: 0.5, scale: 0.5 }, 1080, 1920, 1, 1, 1080, 1920, 540, 960);
    expect(p[0]).toBeCloseTo(270 + 135); expect(p[1]).toBeCloseTo(480 + 240);
  });
  it('rotY gives perspective: the far edge gets shorter', () => {
    const t = { ...T0, rotY: 40 };
    const right = [toPx(t, 1080, 1920, 1, 0), toPx(t, 1080, 1920, 1, 1)];
    const left = [toPx(t, 1080, 1920, 0, 0), toPx(t, 1080, 1920, 0, 1)];
    const hR = right[1][1] - right[0][1], hL = left[1][1] - left[0][1];
    expect(Math.abs(hR - hL)).toBeGreaterThan(50);
    expect(layerMatrix(t, 1, 1, 1080, 1920, 540, 960).axisAligned).toBe(false);
  });
  it('coverSize covers the frame keeping the aspect ratio; crops are sanitised', () => {
    const full = coverSize(1920, 1080, { x: 0, y: 0, w: 1, h: 1 }, 1080, 1920);
    expect(full.w).toBeCloseTo(1920 * 1920 / 1080, 6); expect(full.h).toBeCloseTo(1920, 6);
    const c = coverSize(1920, 1080, { x: 0.25, y: 0, w: 0.5, h: 1 }, 1080, 1920);
    expect(c.h).toBeCloseTo(1920); expect(c.w).toBeCloseTo(1920 * (960 / 1080));
    expect(sanitizeCrop({ x: -1, y: 0.5, w: 5, h: 0.9 })).toEqual({ x: 0, y: 0.5, w: 1, h: 0.5 });
    expect(sanitizeCrop({ x: NaN, y: 0, w: 1, h: 1 })).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
});

describe('uniform conversion', () => {
  it('converts scalars, arrays, colours and objects', () => {
    expect(toUniformArray(2, 1)).toEqual([2]);
    expect(toUniformArray(0.5, 3)).toEqual([0.5, 0.5, 0.5]);
    expect(toUniformArray(true, 1)).toEqual([1]);
    expect(toUniformArray('#ff0000', 3)).toEqual([1, 0, 0]);
    expect(toUniformArray('#ff000080', 4)![3]).toBeCloseTo(128 / 255);
    expect(toUniformArray('#00ff00', 4)).toEqual([0, 1, 0, 1]);
    expect(toUniformArray({ x: 1, y: 2 }, 2)).toEqual([1, 2]);
    expect(toUniformArray({ x: 1, y: 2, w: 3, h: 4 }, 4)).toEqual([1, 2, 3, 4]);
    expect(toUniformArray([1, 2, 3], 4)).toEqual([1, 2, 3, 1]);
    expect(toUniformArray('3.5', 1)).toEqual([3.5]);
    expect(toUniformArray('abc', 1)).toBeNull();
    expect(toUniformArray(NaN, 1)).toBeNull();
  });
  it('maps enum strings to their schema index', () => {
    const schema = { properties: { direction: { enum: ['L', 'R', 'U', 'D'] } } };
    expect(paramToUniform('direction', 'U', schema)).toBe(2);
    expect(paramToUniform('direction', 'X', schema)).toBeUndefined();
    expect(paramToUniform('color', '#fff', schema)).toBe('#fff');
    expect(uName('amount')).toBe('uAmount');
  });
  it('merges schema defaults under params', () => {
    expect(withSchemaDefaults({ properties: { a: { default: 1 }, b: { default: 2 } } }, { b: 5 })).toEqual({ a: 1, b: 5 });
    expect(parseBackground('#ff0000')).toEqual([1, 0, 0, 1]);
    expect(parseBackground(undefined)).toEqual([0, 0, 0, 1]);
    expect(blendMode('screen')).toBe('screen');
    expect(blendMode('weird')).toBe('normal');
  });
});

describe('shader wrapping', () => {
  it('wraps function-style snippets and normalises full shaders', () => {
    const e = pluginFragment('vec4 effect(vec2 uv){ return getColor(uv); }', 'effect');
    expect(e.startsWith('#version 300 es')).toBe(true);
    expect(e).toContain('uniform sampler2D uTex;');
    expect(e).toContain('outColor = effect(vUv)');
    const t = pluginFragment('vec4 transition(vec2 uv){ return mix(getFromColor(uv), getToColor(uv), progress); }', 'transition');
    expect(t).toContain('uniform sampler2D uFrom;');
    expect(t).toContain('outColor = transition(vUv)');
    const full = 'in vec2 vUv; out vec4 outColor; uniform sampler2D uTex; void main(){ outColor = texture(uTex, vUv); }';
    expect(isFullShader(full)).toBe(true);
    const n = normalizeFullShader('#version 300 es\n' + full);
    expect(n.match(/#version/g)!.length).toBe(1);
    expect(n).toContain('precision highp float;');
  });
});

describe('draw cache', () => {
  it('keys are stable for identical props and bucket by plugin hint', () => {
    const words = [{ w: 'a', t: 0, e: 1 }];
    const base = { pluginKind: 'caption', pluginId: 's', clipId: 'c', page: 0, fps: 30, width: 540, height: 960 };
    const k1 = drawKey({ ...base, localT: 0.1, props: { words, size: 3 } });
    const k2 = drawKey({ ...base, localT: 0.1, props: { size: 3, words } });
    expect(k1).toBe(k2);
    expect(drawKey({ ...base, localT: 0.2, props: { words, size: 3 } })).not.toBe(k1);
    expect(drawKey({ ...base, localT: 0.1, bucket: 0.5, props: {} })).toBe(drawKey({ ...base, localT: 0.4, bucket: 0.5, props: {} }));
    expect(drawKey({ ...base, localT: 0.1, bucket: Infinity, props: {} })).toBe(drawKey({ ...base, localT: 9, bucket: Infinity, props: {} }));
    expect(propsSignature({ a: [1] })).not.toBe(propsSignature({ a: [1] })); // identity, not structure
  });
  it('LRU evicts by bytes and hands textures back', () => {
    const evicted: unknown[] = [];
    const c = new DrawCache(100, (t) => evicted.push(t));
    const t1 = {} as WebGLTexture, t2 = {} as WebGLTexture, t3 = {} as WebGLTexture;
    c.set('a', t1, 40); c.set('b', t2, 40);
    expect(c.get('a')).toBe(t1);                  // a is now most recent
    c.set('c', t3, 40);                            // over budget → evict b
    expect(evicted).toEqual([t2]);
    expect(c.has('a') && c.has('c')).toBe(true);
    c.clear();
    expect(evicted.length).toBe(3);
  });
});

describe('safe zones', () => {
  it('scales the 1080x1920 zones to the overlay', () => {
    const r = safeZoneRects(540, 960);
    expect(r.top.h).toBe(110); expect(r.bottom.h).toBe(210); expect(r.right.w).toBe(65);
    expect(r.bottom.y).toBe(750); expect(r.right.y).toBe(110); expect(r.right.h).toBe(960 - 110 - 210);
  });
});

// ---------------------------------------------------------------- player
function makeProject(dur = 2): Project {
  const p = createProject({ name: 'p', now: 0, id: 'p1' });
  p.tracks[0].clips.push({ id: 'c1', type: 'element', elementId: 'x', props: {}, start: 0, duration: dur, effects: [] } as never);
  return p;
}
function harness(opts: Partial<ConstructorParameters<typeof Player>[0]> = {}, renderMs = () => 5) {
  let clockNow = 0;
  const renders: { t: number; w: number }[] = [];
  const sizes: [number, number][] = [];
  let pendingRaf: ((ts: number) => void) | null = null;
  const p = makeProject();
  const renderer = {
    width: 0, height: 0,
    resize(w: number, h: number) { this.width = w; this.height = h; sizes.push([w, h]); },
    async render(g: RenderGraph) { renders.push({ t: g.t, w: this.width }); },
  };
  const player = new Player({
    renderer, project: () => p, clock: { now: () => clockNow },
    raf: (cb) => { pendingRaf = cb; return 1; }, cancelRaf: () => { pendingRaf = null; }, ...opts,
  });
  const frame = async (dt: number) => {
    clockNow += dt;
    const cb = pendingRaf; pendingRaf = null; cb?.(clockNow * 1000);
    await Promise.resolve(); await Promise.resolve();
  };
  return { player, renders, sizes, frame, setClock: (v: number) => { clockNow = v; }, renderMs };
}

describe('Player', () => {
  it('follows the master clock and renders the frame showing at that time', async () => {
    const h = harness();
    await h.frame(0);
    expect(h.renders.at(-1)!.t).toBe(0);
    h.player.play();
    await h.frame(0.5);
    expect(h.player.time).toBeCloseTo(0.5);
    expect(h.renders.at(-1)!.t).toBeCloseTo(15 / 30);
    h.player.setRate(2);
    await h.frame(0.25);
    expect(h.player.time).toBeCloseTo(1.0);
  });
  it('compensates output latency', async () => {
    const h = harness({ latency: () => 0.1 });
    h.player.play();
    await h.frame(0.5);
    expect(h.player.time).toBeCloseTo(0.5);    // anchor already subtracts the latency at play time
  });
  it('stops at the end, loops a region, and steps frames', async () => {
    const h = harness();
    h.player.play();
    await h.frame(3);
    expect(h.player.playing).toBe(false);
    expect(h.player.time).toBe(2);
    h.player.setLoop([0.5, 1]);
    h.player.seek(0.5);
    h.player.play();
    await h.frame(0.7);                          // 0.5 + 0.7 = 1.2 → wraps to 0.7
    expect(h.player.time).toBeCloseTo(0.7);
    h.player.step(3);
    expect(h.player.playing).toBe(false);
    expect(h.player.time).toBeCloseTo(24 / 30);
    h.player.step(-30);
    expect(h.player.time).toBe(0);
  });
  it('JKL shuttle doubles speed and reverses', () => {
    const h = harness();
    h.player.shuttle('l'); expect(h.player.rate).toBe(1);
    h.player.shuttle('l'); expect(h.player.rate).toBe(2);
    h.player.shuttle('j'); expect(h.player.rate).toBe(-1);
    h.player.shuttle('k'); expect(h.player.playing).toBe(false);
  });
  it('drops resolution when frames are over budget and recovers', () => {
    const h = harness({ dropAfter: 3, recoverAfter: 5, budgetMs: 20 });
    expect(h.sizes[0]).toEqual([540, 960]);
    h.player.play();
    for (let i = 0; i < 3; i++) h.player.measure(40);
    expect(h.player.level).toBe(1);
    expect(h.sizes.at(-1)).toEqual([270, 480]);
    for (let i = 0; i < 40; i++) h.player.measure(2);
    expect(h.player.level).toBe(0);
    h.player.pause();
    expect(h.sizes.at(-1)).toEqual([540, 960]);
  });
  it('skips frames while a render is in flight instead of queueing', async () => {
    let release: () => void = () => {};
    const h = harness();
    const r = (h.player as unknown as { o: { renderer: { render: (g: RenderGraph) => Promise<void> } } }).o.renderer;
    let calls = 0;
    r.render = () => { calls++; return new Promise<void>((res) => { release = res; }); };
    h.player.play();
    await h.frame(0.1);
    await h.frame(0.1);
    await h.frame(0.1);
    expect(calls).toBe(1);
    expect(h.player.getStats().dropped).toBeGreaterThan(0);
    release();
  });
});

describe('worker plumbing', () => {
  it('RemoteSourceProvider asks over the port and closes what it received', async () => {
    const sent: unknown[] = [];
    const port = { postMessage: (m: unknown) => sent.push(m), addEventListener() {} };
    const rp = new RemoteSourceProvider(port);
    const p = rp.getFrame('a1', 1.5, 'export');
    const req = sent[0] as { reqId: number; kind: string; assetId: string; srcTime: number };
    expect(req).toMatchObject({ kind: 'frame', assetId: 'a1', srcTime: 1.5 });
    let closed = 0;
    const src = { width: 2, height: 2, close() { closed++; } };
    rp.supply(req.reqId, src);
    expect(await p).toBe(src);
    rp.endFrame();
    expect(closed).toBe(1);
    rp.supply(999, src);                         // unknown request: closed right away
    expect(closed).toBe(2);
  });
  it('strips peaks from analysis and converts float mattes', () => {
    const a = cloneableAnalysis({ x: { bpm: 120, peaks: new Float32Array(3) } })!;
    expect(a.x).toEqual({ bpm: 120 });
    expect(Array.from(matteBytes(new Float32Array([0, 0.5, 1, 2])))).toEqual([0, 128, 255, 255]);
  });
  it('index exports the public API and a no-op registerAll', () => {
    for (const k of ['createCompositor', 'WebGLCompositor', 'Player', 'createRenderer', 'serveRenderWorker', 'RenderWorkerClient', 'registerAll', 'checkShader'])
      expect(typeof (api as Record<string, unknown>)[k]).toBe('function');
    expect(() => api.registerAll({} as never)).not.toThrow();
  });
});
