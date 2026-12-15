// Browser test page for @s47/render. Bundled by Vite (run.mjs) and driven by Playwright.
// window.__results is filled with { name, ok, detail } entries.
import { createRegistries, type Effect, type ElementPlugin, type CaptionStyle, type FrameProvider, type FrameSource, type RenderGraph, type RenderLayer, type ResolvedTransform, type Transition, type Registries } from '@s47/core';
import { WebGLCompositor, createCompositor, checkShader, type RenderCompositorOptions } from '../../src/compositor.ts';
import { RenderWorkerClient, MainThreadRenderer, createRenderer } from '../../src/worker/client.ts';
import { Player } from '../../src/player.ts';
import type { MatteProvider } from '../../src/layers/matte.ts';

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];
(window as unknown as { __results: Result[] }).__results = results;

const W = 108, H = 192; // small 9:16 target for golden checks (project is 1080x1920)
const T: ResolvedTransform = { x: 0.5, y: 0.5, scale: 1, rotation: 0, anchorX: 0.5, anchorY: 0.5, rotX: 0, rotY: 0 };

// ---------------------------------------------------------------- fixtures
function solid(color: string, w = 64, h = 64): OffscreenCanvas {
  const c = new OffscreenCanvas(w, h);
  const x = c.getContext('2d')!;
  x.fillStyle = color; x.fillRect(0, 0, w, h);
  return c;
}
const SOURCES: Record<string, FrameSource> = {
  red: solid('#ff0000', 90, 160), blue: solid('#0000ff', 90, 160), green: solid('#00ff00', 90, 160),
  grey: solid('#808080', 90, 160), white: solid('#ffffff', 90, 160),
  halfRed: solid('rgba(255,0,0,0.5)', 90, 160),
};
const frames: FrameProvider = { async getFrame(id) { return SOURCES[id] ?? null; } };
const assets = { get: () => undefined, image: () => undefined };
const fonts = { async ensure() { /* system fonts only */ }, isLoaded: () => true };

const invert: Effect & { pointwise: boolean } = { pointwise: true, id: 'test-invert', name: 'Invert', category: 'stylize', schema: { properties: { amount: { type: 'number', default: 1 } } },
  passes: [{ shader: `uniform float uAmount;
vec4 effect(vec2 uv) { vec4 c = getColor(uv); return vec4(mix(c.rgb, 1.0 - c.rgb, uAmount), c.a); }`, uniforms: (p) => ({ amount: p.amount }) }] };
// Two passes + full-shader form + colour param + uOriginal: out = mix(tint, original, 0.5) after a no-op pass.
const tint2: Effect = { id: 'test-tint2', name: 'Tint2', category: 'color', schema: { properties: { color: { type: 'string', default: '#00ff00' } } },
  passes: [
    { shader: `vec4 effect(vec2 uv) { return vec4(0.0, 0.0, 0.0, getColor(uv).a); }`, uniforms: () => ({}) },
    { shader: `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uTex; uniform sampler2D uOriginal; uniform vec3 color;
void main() { vec4 o = texture(uOriginal, vUv); vec4 c = texture(uTex, vUv); outColor = vec4(mix(color, o.rgb, 0.5), c.a); }`,
      uniforms: (p) => ({ color: p.color }) },
  ] };
const crossfade: Transition = { id: 'test-crossfade', name: 'Crossfade', defaultDuration: 0.5, sfx: [], schema: {},
  shader: `vec4 transition(vec2 uv) { return mix(getFromColor(uv), getToColor(uv), progress); }` };
const wipe: Transition = { id: 'test-wipe', name: 'Wipe', defaultDuration: 0.5, sfx: [], schema: { properties: { direction: { enum: ['L', 'R'] , default: 'L' } } },
  shader: `uniform int direction;
vec4 transition(vec2 uv) { float x = direction == 0 ? uv.x : 1.0 - uv.x; return x < progress ? getToColor(uv) : getFromColor(uv); }` };
const broken: Transition = { id: 'test-broken', name: 'Broken', defaultDuration: 0.5, sfx: [], schema: {}, shader: 'vec4 transition(vec2 uv) { return oops; }' };
let drawCalls = 0;
const label: ElementPlugin = { id: 'test-label', name: 'Label', schema: {}, defaults: { text: 'HELLO', color: '#ffffff' },
  draw(c, _t, props) {
    drawCalls++;
    const x = c.ctx2d;
    x.fillStyle = String(props.color); x.font = 'bold 200px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(props.text), c.width / 2, c.height / 2);
  } };
const box: ElementPlugin = { id: 'test-box', name: 'Box', schema: {}, defaults: {},
  draw(c, t) { const x = c.ctx2d; x.fillStyle = '#ffd400'; x.fillRect(100 + t * 200, 1400, 600, 200); } };
const caption: CaptionStyle & { cacheBucket: number } = { id: 'test-cap', name: 'Cap', tags: [], fonts: [], defaults: { color: '#ffffff' }, schema: {}, cacheBucket: Infinity,
  paginate: () => [],
  draw(c, page, _t, props) { drawCalls++; const x = c.ctx2d; x.fillStyle = String(props.color); x.fillRect(0, 1300, c.width, 300); x.fillStyle = '#000'; x.font = '120px sans-serif'; x.fillText(page.text, 100, 1500); } };

function registries(): Registries {
  const r = createRegistries();
  r.effects.register(invert); r.effects.register(tint2);
  r.transitions.register(crossfade); r.transitions.register(wipe); r.transitions.register(broken);
  r.elements.register(label); r.elements.register(box); r.captionStyles.register(caption);
  return r;
}
function comp(extra: Partial<RenderCompositorOptions> = {}, w = W, h = H): WebGLCompositor {
  return new WebGLCompositor({ width: w, height: h, registries: registries(), frames, assets, fonts, analysis: () => undefined, ...extra });
}
const media = (assetId: string, o: Partial<Extract<RenderLayer, { kind: 'media' }>> = {}, tr: Partial<ResolvedTransform> = {}): RenderLayer =>
  ({ kind: 'media', clipId: 'c-' + assetId + (o.clipId ?? ''), assetId, srcTime: 0, transform: { ...T, ...tr }, opacity: 1, effects: [], blend: 'normal', ...o });
const drawL = (pluginId: string, props: Record<string, unknown> = {}, o: Partial<Extract<RenderLayer, { kind: 'draw' }>> = {}): RenderLayer =>
  ({ kind: 'draw', clipId: 'd-' + pluginId, pluginKind: 'element', pluginId, localT: 0, props, transform: { ...T }, opacity: 1, effects: [], ...o });
const graph = (layers: RenderLayer[], t = 0): RenderGraph => ({ t, width: 1080, height: 1920, layers });

function px(p: Uint8Array, w: number, x: number, y: number): number[] { const i = (y * w + x) * 4; return [p[i], p[i + 1], p[i + 2], p[i + 3]]; }
function near(a: number[], b: number[], tol = 2) { return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol); }
function mean(p: Uint8Array): number[] { const s = [0, 0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 4; k++) s[k] += p[i + k]; return s.map((v) => v / (p.length / 4)); }

async function test(name: string, fn: () => Promise<string | void> | string | void) {
  console.log('START ' + name);
  try { const d = await fn(); results.push({ name, ok: true, detail: d || '' }); }
  catch (e) { results.push({ name, ok: false, detail: e instanceof Error ? e.stack || e.message : String(e) }); }
}
function assert(c: unknown, msg: string): asserts c { if (!c) throw new Error(msg); }

// ---------------------------------------------------------------- tests
async function run() {
  await test('solid clip fills the frame (cover)', async () => {
    const c = comp();
    await c.render(graph([media('red')]));
    const p = c.readPixels();
    for (const [x, y] of [[0, 0], [W - 1, H - 1], [W / 2, H / 2]]) assert(near(px(p, W, x, y), [255, 0, 0, 255]), `pixel ${x},${y} = ${px(p, W, x, y)}`);
    c.dispose();
  });

  await test('transform: scale 0.5 at x=0.25,y=0.25 + opacity 0.5', async () => {
    const c = comp();
    await c.render(graph([media('red', { opacity: 0.5 }, { scale: 0.5, x: 0.25, y: 0.25 })]));
    const p = c.readPixels();
    // layer covers x ∈ [0, 54), y ∈ [0, 96)
    assert(near(px(p, W, 20, 40), [128, 0, 0, 255]), 'inside: ' + px(p, W, 20, 40));
    assert(near(px(p, W, 80, 40), [0, 0, 0, 255]), 'right of layer: ' + px(p, W, 80, 40));
    assert(near(px(p, W, 20, 150), [0, 0, 0, 255]), 'below layer: ' + px(p, W, 20, 150));
    // edge pixel straddling x = 54 is not touched beyond ±1 px
    assert(near(px(p, W, 56, 40), [0, 0, 0, 255]), 'edge spill: ' + px(p, W, 56, 40));
    c.dispose();
  });

  await test('transform: rotation 90 and rotY perspective', async () => {
    const c = comp();
    // A 0.5-scaled square-ish layer rotated 90°: width/height swap around the centre.
    await c.render(graph([media('red', {}, { scale: 0.3, rotation: 90 })]));
    let p = c.readPixels();
    const rowRed = (y: number) => { let n = 0; for (let x = 0; x < W; x++) if (px(p, W, x, y)[0] > 128) n++; return n; };
    // unrotated: 0.3·108 ≈ 32 wide, 58 tall; rotated: ≈58 wide
    assert(rowRed(H / 2) >= 55 && rowRed(H / 2) <= 60, 'rotated width ' + rowRed(H / 2));
    await c.render(graph([media('red', {}, { rotY: 60 })]));
    p = c.readPixels();
    const w60 = rowRed(H / 2);
    assert(w60 < 80 && w60 > 30, 'rotY 60 width ' + w60);
    c.dispose();
    return `rot90 ${rowRed(H / 2)}`;
  });

  await test('crop selects a source region', async () => {
    const src = new OffscreenCanvas(100, 100); const x = src.getContext('2d')!;
    x.fillStyle = '#ff0000'; x.fillRect(0, 0, 50, 100); x.fillStyle = '#0000ff'; x.fillRect(50, 0, 50, 100);
    const c = comp({ frames: { async getFrame() { return src; } } });
    await c.render(graph([media('lr', { crop: { x: 0.5, y: 0, w: 0.5, h: 1 } })]));
    const p = c.readPixels();
    assert(near(px(p, W, 5, 5), [0, 0, 255, 255]) && near(px(p, W, W - 5, H - 5), [0, 0, 255, 255]), 'crop shows only blue: ' + px(p, W, 5, 5));
    c.dispose();
  });

  await test('VideoFrame source uploads', async () => {
    const vf = new VideoFrame(solid('#00ff00', 64, 64), { timestamp: 0 });
    const c = comp({ frames: { async getFrame() { return vf; } } });
    await c.render(graph([media('vf')]));
    const p = c.readPixels();
    vf.close();
    assert(near(px(p, W, 50, 50), [0, 255, 0, 255], 3), 'videoframe ' + px(p, W, 50, 50));
    c.dispose();
  });

  await test('blend modes (multiply / screen / add / overlay)', async () => {
    const c = comp();
    const out: Record<string, number[]> = {};
    for (const b of ['multiply', 'screen', 'add', 'overlay']) {
      await c.render(graph([media('grey'), media('grey', { blend: b, clipId: 'top' })]));
      out[b] = px(c.readPixels(), W, 50, 50);
    }
    const g = 128 / 255;
    const exp = { multiply: g * g, screen: 1 - (1 - g) * (1 - g), add: Math.min(1, 2 * g), overlay: 1 - 2 * (1 - g) * (1 - g) };
    for (const [k, v] of Object.entries(exp)) assert(near(out[k].slice(0, 3), [v * 255, v * 255, v * 255].map(Math.round), 2), `${k}: ${out[k]} vs ${Math.round(v * 255)}`);
    return JSON.stringify(out);
  });

  await test('crossfade at progress 0.5 = average ±2 (mean pixel)', async () => {
    const c = comp();
    await c.render(graph([{ kind: 'transition', transitionId: 'test-crossfade', progress: 0.5, params: {}, from: [media('red')], to: [media('blue')] }]));
    const m = mean(c.readPixels());
    assert(near(m.slice(0, 3), [127.5, 0, 127.5], 2), 'mean ' + m.map((v) => v.toFixed(2)));
    await c.render(graph([{ kind: 'transition', transitionId: 'test-crossfade', progress: 0, params: {}, from: [media('red')], to: [media('blue')] }]));
    assert(near(mean(c.readPixels()).slice(0, 3), [255, 0, 0], 1), 'progress 0 = from');
    c.dispose();
    return 'mean ' + m.map((v) => v.toFixed(2)).join(',');
  });

  await test('transition enum param + broken shader falls back to crossfade', async () => {
    const c = comp();
    await c.render(graph([{ kind: 'transition', transitionId: 'test-wipe', progress: 0.5, params: { direction: 'R' }, from: [media('red')], to: [media('blue')] }]));
    let p = c.readPixels();
    assert(near(px(p, W, W - 5, 50), [0, 0, 255, 255]) && near(px(p, W, 5, 50), [255, 0, 0, 255]), 'wipe R: right side shows "to"');
    await c.render(graph([{ kind: 'transition', transitionId: 'test-broken', progress: 0.5, params: {}, from: [media('red')], to: [media('blue')] }]));
    p = c.readPixels();
    assert(near(px(p, W, 50, 50), [128, 0, 128, 255], 2), 'fallback crossfade ' + px(p, W, 50, 50));
    assert(c.warnings.some((w) => w.includes('shader error')), 'warning recorded');
    c.dispose();
  });

  await test('effect pass: invert', async () => {
    const c = comp();
    await c.render(graph([media('red', { effects: [{ id: 'e1', effectId: 'test-invert', params: {} }] })]));
    assert(near(px(c.readPixels(), W, 50, 50), [0, 255, 255, 255]), 'invert of red ' + px(c.readPixels(), W, 50, 50));
    await c.render(graph([media('red', { effects: [{ id: 'e1', effectId: 'test-invert', params: { amount: 0.5 } }] })]));
    assert(near(px(c.readPixels(), W, 50, 50), [128, 128, 128, 255], 2), 'half invert ' + px(c.readPixels(), W, 50, 50));
    c.dispose();
  });

  await test('multi-pass effect with full shader, colour param and uOriginal', async () => {
    const c = comp();
    await c.render(graph([media('red', { effects: [{ id: 'e2', effectId: 'test-tint2', params: { color: '#0000ff' } }] })]));
    const v = px(c.readPixels(), W, 50, 50);
    assert(near(v, [128, 0, 128, 255], 2), 'tint2 ' + v);
    c.dispose();
  });

  await test('adjustment layer affects only layers below it', async () => {
    const c = comp();
    await c.render(graph([
      media('red'),
      { kind: 'adjustment', effects: [{ id: 'a', effectId: 'test-invert', params: {} }] },
      media('blue', { clipId: 'top' }, { scale: 0.25, x: 0.5, y: 0.5 }),
    ]));
    const p = c.readPixels();
    assert(near(px(p, W, 5, 5), [0, 255, 255, 255]), 'below inverted ' + px(p, W, 5, 5));
    assert(near(px(p, W, W / 2, H / 2), [0, 0, 255, 255]), 'above untouched ' + px(p, W, W / 2, H / 2));
    c.dispose();
  });

  await test('draw layer: element text appears and is cached', async () => {
    const c = comp({}, 540, 960);
    drawCalls = 0;
    await c.render(graph([media('blue'), drawL('test-label')]));
    const p = c.readPixels();
    let white = 0;
    for (let y = 400; y < 560; y++) for (let x = 0; x < 540; x++) { const v = px(p, 540, x, y); if (v[0] > 200 && v[1] > 200 && v[2] > 200) white++; }
    assert(white > 1500, 'white text pixels ' + white);
    const g = graph([media('blue'), drawL('test-label')]);
    await c.render(g); await c.render(g);
    assert(drawCalls === 1, 'draw calls (cached same frame) ' + drawCalls);
    c.dispose();
    return `${white} text px`;
  });

  await test('draw layer: caption style + transform + opacity', async () => {
    const c = comp({}, 540, 960);
    drawCalls = 0;
    const cue = { text: 'वक्त', startMs: 0, endMs: 1000 };
    const cues = [cue];
    const L = (lt: number) => ({ kind: 'draw', clipId: 'cap1', pluginKind: 'caption', pluginId: 'test-cap', localT: lt,
      props: { cue, cueIndex: 0, cues }, transform: { ...T, y: 0.4 }, opacity: 0.5, effects: [] }) as RenderLayer;
    await c.render(graph([L(0)]));
    const p = c.readPixels();
    // band drawn at project y 1300..1600 → render y 650..800, moved up 0.1·960 = 96 px
    const v = px(p, 540, 270, 700 - 96);
    assert(near(v, [128, 128, 128, 255], 2), 'caption band at half opacity ' + v);
    await c.render(graph([L(0.5)]));
    assert(drawCalls === 1, 'cacheBucket Infinity reuses the page render: ' + drawCalls);
    c.dispose();
  });

  await test('draw layer with effects (invert)', async () => {
    const c = comp({}, 540, 960);
    await c.render(graph([drawL('test-box', {}, { effects: [{ id: 'x', effectId: 'test-invert', params: {} }] })]));
    const v = px(c.readPixels(), 540, 300, 750);
    assert(near(v, [0, 43, 255, 255], 2), 'inverted yellow ' + v);
    c.dispose();
  });

  await test('matte layer: person / invert-person', async () => {
    const matte: MatteProvider = {
      getMatte() { const d = new Uint8Array(4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) d[y * 4 + x] = 255; return { width: 4, height: 4, data: d }; },
    };
    const c = comp({ matte });
    // the red source is 90x160 (same aspect as the frame) so the matte maps 1:1 onto the frame
    await c.render(graph([media('blue', { clipId: 'bg' }), media('red', { matte: 'person' })]));
    let p = c.readPixels();
    assert(near(px(p, W, 10, 50), [255, 0, 0, 255]) && near(px(p, W, W - 10, 50), [0, 0, 255, 255]), 'person: left red, right blue ' + px(p, W, 10, 50) + ' / ' + px(p, W, W - 10, 50));
    await c.render(graph([media('red', { matte: 'invert-person' })]));
    p = c.readPixels();
    assert(near(px(p, W, 10, 50), [0, 0, 0, 255]) && near(px(p, W, W - 10, 50), [255, 0, 0, 255]), 'invert-person: right visible ' + px(p, W, 10, 50) + ' / ' + px(p, W, W - 10, 50));
    c.dispose();
  });

  await test('determinism: same graph twice, preview vs export instance', async () => {
    const g = graph([
      media('red'), media('blue', { opacity: 0.6, effects: [{ id: 'e', effectId: 'test-invert', params: { amount: 0.3 } }] }, { scale: 0.7, rotation: 13, rotY: 20 }),
      { kind: 'transition', transitionId: 'test-crossfade', progress: 0.37, params: {}, from: [media('green')], to: [drawL('test-label')] },
    ]);
    const a = comp({ mode: 'preview' }, 270, 480), b = comp({ mode: 'export' }, 270, 480);
    await a.render(g); const p1 = a.readPixels();
    await a.render(graph([media('white')]));
    await a.render(g); const p2 = a.readPixels();
    await b.render(g); const p3 = b.readPixels();
    let d12 = 0, d13 = 0;
    for (let i = 0; i < p1.length; i++) { if (p1[i] !== p2[i]) d12++; if (p1[i] !== p3[i]) d13++; }
    assert(d12 === 0 && d13 === 0, `diffs ${d12} ${d13}`);
    a.dispose(); b.dispose();
  });

  await test('context loss: frame skipped, then restored and rendering again', async () => {
    const c = comp();
    await c.render(graph([media('red')]));
    const ext = c.gl.getExtension('WEBGL_lose_context')!;
    const lost = new Promise<void>((r) => (c.canvas as OffscreenCanvas).addEventListener('webglcontextlost', () => r(), { once: true }));
    ext.loseContext();
    await lost;
    await new Promise((r) => setTimeout(r, 0)); // let the event dispatch finish (restore is allowed after it)
    await c.render(graph([media('blue')]));
    assert(c.warnings.some((w) => w.includes('context lost')), 'skip warning');
    const restored = new Promise<void>((r) => (c.canvas as OffscreenCanvas).addEventListener('webglcontextrestored', () => r(), { once: true }));
    ext.restoreContext();
    await restored;
    await c.render(graph([media('blue')]));
    assert(near(px(c.readPixels(), W, 5, 5), [0, 0, 255, 255]), 'after restore ' + px(c.readPixels(), W, 5, 5));
    c.dispose();
  });

  await test('checkShader + precompile report errors', async () => {
    const c = comp();
    const ok = checkShader(c.gl, crossfade.shader, 'transition');
    const bad = checkShader(c.gl, broken.shader, 'transition');
    const list = c.precompile();
    assert(ok.ok && !bad.ok && !!bad.error, 'checkShader');
    assert(list.filter((x) => !x.ok).length === 1, 'precompile finds the one broken shader');
    c.dispose();
  });

  await test('resource reuse: no texture/target growth over 60 frames', async () => {
    const c = comp({}, 270, 480);
    const mk = (i: number) => graph([media('red'), media('blue', { effects: [{ id: 'e', effectId: 'test-invert', params: {} }] }, { scale: 0.5 }),
      { kind: 'transition', transitionId: 'test-crossfade', progress: i / 60, params: {}, from: [media('green')], to: [drawL('test-box', {}, { localT: i / 30 })] }], i / 30);
    for (let i = 0; i < 10; i++) await c.render(mk(i));
    const before = c.debugInfo();
    for (let i = 10; i < 60; i++) await c.render(mk(i));
    const after = c.debugInfo();
    assert(after.targets <= before.targets && after.slots <= before.slots && after.textures <= before.textures + 2, JSON.stringify({ before, after }));
    c.dispose();
    return JSON.stringify(after);
  });

  if (location.search.includes('profile')) await test('profile breakdown', async () => {
    const c = createCompositor({ width: 540, height: 960, registries: registries(), frames: perfFrames, assets, fonts, analysis: () => undefined }) as WebGLCompositor;
    const cfgs: Record<string, (i: number) => RenderLayer[]> = {
      empty: () => [],
      oneStatic: () => [media('p0')],
      oneMut: () => [media('p0')],
      p2fx: () => [media('p2', { blend: 'screen', effects: [{ id: 'e', effectId: 'test-invert', params: { amount: 0.2 } }] }, { scale: 0.4, x: 0.3 })],
      p2plain: () => [media('p2', {}, { scale: 0.4, x: 0.3 })],
      draw: (i) => [drawL('test-box', {}, { localT: i / 30 })],
      drawStatic: () => [drawL('test-box', {}, { localT: 0 })],
    };
    const out: string[] = [];
    for (const [k, f] of Object.entries(cfgs)) {
      const ts: number[] = [];
      for (let i = 0; i < 30; i++) {
        if (k !== 'oneStatic') for (const cv of perfCanvases) { const x = cv.getContext('2d')!; x.fillStyle = `hsl(${(i * 7) % 360},70%,50%)`; x.fillRect((i * 13) % 400, 0, 120, 960); }
        const t0 = performance.now();
        await c.render(graph(f(i), i / 30));
        c.gl.readPixels(0, 0, 1, 1, c.gl.RGBA, c.gl.UNSIGNED_BYTE, new Uint8Array(4));
        if (i >= 5) ts.push(performance.now() - t0);
      }
      ts.sort((a, b) => a - b);
      out.push(`${k}=${ts[ts.length >> 1].toFixed(1)}`);
    }
    c.dispose();
    return out.join(' ');
  });

  await test('perf: 3 video-ish layers + draw layer at 540x960 < 20 ms median', async () => {
    const c = createCompositor({ width: 540, height: 960, registries: registries(), frames: perfFrames, assets, fonts, analysis: () => undefined }) as WebGLCompositor;
    const times: number[] = [];
    for (let i = 0; i < 70; i++) {
      for (const cv of perfCanvases) { const x = cv.getContext('2d')!; x.fillStyle = `hsl(${(i * 7) % 360},70%,50%)`; x.fillRect((i * 13) % 400, 0, 120, 960); }
      const g = graph([
        media('p0'), media('p1', { opacity: 0.8 }, { scale: 0.6, rotation: 5 }),
        media('p2', { blend: 'screen', effects: [{ id: 'e', effectId: 'test-invert', params: { amount: 0.2 } }] }, { scale: 0.4, x: 0.3 }),
        drawL('test-box', {}, { localT: i / 30 }),
      ], i / 30);
      const t0 = performance.now();
      await c.render(g);
      c.gl.readPixels(0, 0, 1, 1, c.gl.RGBA, c.gl.UNSIGNED_BYTE, new Uint8Array(4)); // sync the GPU
      if (i >= 10) times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    const med = times[times.length >> 1];
    c.dispose();
    assert(med < 20, `median ${med.toFixed(2)} ms`);
    return `median ${med.toFixed(2)} ms, p90 ${times[Math.floor(times.length * 0.9)].toFixed(2)} ms`;
  });

  await test('render worker: transferred canvas, frame RPC, readPixels, bitmap', async () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const r = await createRenderer({
      canvas, width: W, height: H, registries: createRegistries(), frames, assets, fonts, analysis: () => undefined,
      worker: () => new Worker(new URL('../../src/render.worker.ts', import.meta.url), { type: 'module' }),
    });
    assert(r.kind === 'worker', 'kind ' + r.kind);
    await r.render(graph([media('red'), media('blue', { opacity: 0.5 }, { scale: 0.5 })]));
    const { pixels, width } = await r.readPixels();
    assert(near(px(pixels, width, 2, 2), [255, 0, 0, 255]) && near(px(pixels, width, W / 2, H / 2), [128, 0, 128, 255], 2), 'worker pixels ' + px(pixels, width, W / 2, H / 2));
    const bmp = await (r as RenderWorkerClient).renderToBitmap(graph([media('green')]));
    const cc = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')!; cc.drawImage(bmp, 0, 0);
    const d = cc.getImageData(3, 3, 1, 1).data;
    assert(near([...d], [0, 255, 0, 255]), 'bitmap ' + [...d]);
    r.resize(54, 96);
    await r.render(graph([media('blue')]));
    const s = await r.readPixels();
    assert(s.width === 54 && near(px(s.pixels, 54, 1, 1), [0, 0, 255, 255]), 'after resize');
    r.dispose();
    return (r as RenderWorkerClient).info?.renderer ?? '';
  });

  await test('main-thread fallback renderer', async () => {
    const canvas = document.createElement('canvas');
    const r = await createRenderer({ canvas, width: W, height: H, registries: registries(), frames, assets, fonts, analysis: () => undefined });
    assert(r instanceof MainThreadRenderer, 'fallback');
    await r.render(graph([media('green')]));
    const { pixels } = await r.readPixels();
    assert(near(px(pixels, W, 9, 9), [0, 255, 0, 255]), 'fallback pixels');
    r.dispose();
  });

  await test('player: rAF playback against a clock, safe-zone overlay', async () => {
    const r = new MainThreadRenderer({ width: W, height: H, registries: registries(), frames, assets, fonts, analysis: () => undefined });
    const project = { format: { width: 1080, height: 1920, fps: 30, aspect: '9:16' }, defaults: { safeZone: { top: 220, bottom: 420, right: 130 } },
      tracks: [{ id: 't', kind: 'video', name: 'v', clips: [{ id: 'c', type: 'element', elementId: 'test-box', props: {}, start: 0, duration: 1, effects: [] }] }], assets: {}, markers: [], analysis: {} } as never;
    const overlay = document.createElement('canvas'); overlay.width = 270; overlay.height = 480;
    let t0 = performance.now() / 1000;
    const times: number[] = [];
    const player = new Player({ renderer: r, project: () => project, clock: { now: () => performance.now() / 1000 - t0 }, overlay, onTime: (t) => times.push(t) });
    player.showSafeZones(true);
    const o = overlay.getContext('2d')!.getImageData(5, 5, 1, 1).data;
    assert(o[3] > 0, 'overlay drawn in the top band');
    player.play();
    await new Promise((res) => setTimeout(res, 400));
    player.pause();
    assert(player.time > 0.25 && player.time < 0.6, 'time ' + player.time);
    assert(player.getStats().rendered > 3, 'rendered ' + player.getStats().rendered);
    player.dispose(); r.dispose();
    t0 = 0;
    return `t=${player.time.toFixed(3)} rendered=${player.getStats().rendered}`;
  });
}

// Preview-mode sources come from CanvasSink at preview size (BRIEF §2.4), so 540x960 canvases.
const perfCanvases = [0, 1, 2].map(() => { const c = new OffscreenCanvas(540, 960); c.getContext('2d')!.fillRect(0, 0, 540, 960); return c; });
const perfFrames: FrameProvider = { async getFrame(id) { return perfCanvases[Number(id.slice(1))] ?? null; } };

run().then(() => { (window as unknown as { __done: boolean }).__done = true; });
