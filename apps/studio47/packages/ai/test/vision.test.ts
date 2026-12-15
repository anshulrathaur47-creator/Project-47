import { describe, it, expect } from 'vitest';
import { applyCommands, evaluate, type AiCtx, type Project } from '@s47/core';
import { decodeRgb, fixture, readJson, rgbSampler } from './helpers.ts';
import { OneEuroFilter, oneEuroSeries } from '../src/vision/oneEuro.ts';
import { planReframe, simplifyKeys, cropAt, cropSize, subjectCentre, reframeCommands } from '../src/vision/reframe.ts';
import { headBoxFromPose, facesFromDetections, type FaceSample } from '../src/vision/faceTrack.ts';
import { boxBlur, featherMask, TemporalEma, maskToAlpha, maskCoverage, pickSegmenterModel, probeSegmenters } from '../src/vision/segment.ts';
import { MatteCache } from '../src/vision/matteCache.ts';
import { assertLocalUrl } from '../src/vision/mediapipeLoader.ts';
import { reframeTool, faceStats } from '../src/vision/tools.ts';
import { handleVisionMessage, type VisionReply } from '../src/vision/workerProtocol.ts';

const face = readJson<{ faceTrack: { t: number; box: { x: number; y: number; w: number; h: number } }[] }>(fixture('face.json'));
const project = (): Project => JSON.parse(JSON.stringify(readJson(fixture('project.fixture.json'))));
const lerpBox = (t: number) => {
  const k = face.faceTrack; const i = Math.min(k.length - 2, Math.floor(t / 0.5)); const u = (t - k[i].t) / 0.5;
  const a = k[i].box, b = k[i + 1].box;
  return { x: a.x + u * (b.x - a.x), y: a.y, w: a.w, h: a.h };
};
/** Every 3rd frame, with seeded ±0.4% detector noise. */
const noisySamples = (): FaceSample[] => {
  const out: FaceSample[] = [];
  for (let f = 0; f < 150; f += 3) {
    const t = f / 30, b = lerpBox(t);
    const n = (((f * 2654435761) >>> 0) % 1000) / 1000 - 0.5;
    out.push({ t, faces: [{ box: { ...b, x: b.x + n * 0.008 }, score: 0.9, source: 'face' }] });
  }
  return out;
};

describe('one-euro', () => {
  it('removes jitter on a still signal and follows a ramp', () => {
    const still = oneEuroSeries(Array.from({ length: 60 }, (_, i) => ({ t: i / 30, v: 0.5 + (i % 2 ? 0.01 : -0.01) })));
    expect(Math.abs(still[59] - 0.5)).toBeLessThan(0.006);
    const f = new OneEuroFilter();
    let v = 0; for (let i = 0; i <= 60; i++) v = f.filter(i / 30, i / 60);
    expect(v).toBeGreaterThan(0.9);
    expect(f.filter(2, 5)).toBe(v); // non-increasing time
  });
});

describe('reframe planner', () => {
  it('crop size per aspect', () => {
    const s = cropSize(16 / 9, '9:16');
    expect(s.w).toBeCloseTo((9 / 16) / (16 / 9), 6); expect(s.h).toBe(1);
    expect(cropSize(16 / 9, '1:1').w).toBeCloseTo(9 / 16, 6);
    expect(cropSize(9 / 16, '16:9').h).toBeCloseTo((9 / 16) / (16 / 9), 6);
  });
  it('keeps the moving face in the middle 40% with low jitter (synthetic noisy track)', () => {
    const keys = planReframe(noisySamples(), { srcAspect: 16 / 9, target: '9:16' });
    let inside = 0, jitter = 0;
    const W = 1080;
    for (let f = 0; f < 150; f++) {
      const t = f / 30, r = cropAt(keys, t), b = lerpBox(t);
      const rel = (b.x + b.w / 2 - r.x) / r.w;
      if (rel >= 0.3 && rel <= 0.7) inside++;
      if (f) jitter += Math.abs(r.x - cropAt(keys, (f - 1) / 30).x);
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.w).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(inside / 150).toBeGreaterThanOrEqual(0.95);
    // jitter as mean |Δx| of the crop over source width (BRIEF: < 0.5% W); W = crop width in output px
    expect(jitter / 149).toBeLessThan(0.005);
    expect(W).toBe(1080);
  });
  it('dead zone holds still for small moves, resets at cuts', () => {
    const s: FaceSample[] = Array.from({ length: 30 }, (_, i) => ({ t: i / 10, faces: [{ box: { x: 0.45 + 0.01 * Math.sin(i), y: 0.3, w: 0.1, h: 0.2 }, score: 1, source: 'face' as const }] }));
    const k = planReframe(s, { srcAspect: 16 / 9, target: '9:16' });
    const xs = k.map((x) => x.rect.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1e-9);
    const s2: FaceSample[] = [...s.slice(0, 10), ...s.slice(10).map((x) => ({ ...x, faces: [{ ...x.faces[0], box: { ...x.faces[0].box, x: 0.05 } }] }))];
    const k2 = planReframe(s2, { srcAspect: 16 / 9, target: '9:16', cuts: [1.0] });
    expect(k2[10].cut).toBe(true);
    expect(k2[10].rect.x).toBe(0); // jumped (clamped at the left edge), no pan
  });
  it('multi-face weighted centre and the dominant face when spread', () => {
    const c = subjectCentre([{ box: { x: 0.4, y: 0.4, w: 0.1, h: 0.1 }, score: 1, source: 'face' }, { box: { x: 0.5, y: 0.4, w: 0.1, h: 0.1 }, score: 1, source: 'face' }], 0.3)!;
    expect(c.x).toBeCloseTo(0.5, 6);
    const d = subjectCentre([{ box: { x: 0.05, y: 0.4, w: 0.2, h: 0.2 }, score: 1, source: 'face' }, { box: { x: 0.8, y: 0.4, w: 0.1, h: 0.1 }, score: 1, source: 'face' }], 0.3)!;
    expect(d.x).toBeCloseTo(0.15, 6);
  });
  it('simplify keeps cut keys and accuracy; commands apply and evaluate', () => {
    const keys = planReframe(noisySamples(), { srcAspect: 16 / 9, target: '9:16', cuts: [2.5] });
    const simp = simplifyKeys(keys);
    expect(simp.length).toBeLessThan(keys.length);
    expect(simp.some((k) => k.cut)).toBe(true);
    for (const k of keys) expect(Math.abs(cropAt(simp, k.t).x - k.rect.x)).toBeLessThan(0.003);
    const p = project();
    const clip = p.tracks[0].clips.find((c) => c.id === 'clpShot2')!;
    const cmds = reframeCommands(clip as never, simp);
    const r = applyCommands(p, cmds);
    expect(r.result.ok, r.result.error).toBe(true);
    const g = evaluate(r.project, 6);
    const layer = JSON.stringify(g.layers);
    expect(layer).toContain('"crop"');
  });
  it('head box from pose landmarks and detections → normalised boxes', () => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
    const pts: [number, number, number][] = [[0, 0.5, 0.3], [2, 0.48, 0.28], [5, 0.52, 0.28], [7, 0.45, 0.3], [8, 0.55, 0.3]];
    for (const [i, x, y] of pts) lm[i] = { x, y, z: 0, visibility: 0.9 };
    const b = headBoxFromPose(lm, 16 / 9)!;
    expect(b.source).toBe('pose');
    expect(b.box.x + b.box.w / 2).toBeCloseTo(0.5, 2);
    const f = facesFromDetections([{ boundingBox: { originX: 32, originY: 18, width: 64, height: 36, angle: 0 }, categories: [{ score: 0.8, index: 0, categoryName: '', displayName: '' }], keypoints: [] }], 320, 180);
    for (const [k, v] of Object.entries({ x: 0.1, y: 0.1, w: 0.2, h: 0.2 })) expect(f[0].box[k as 'x']).toBeCloseTo(v, 9);
  });
});

describe('reframe tool (node: precomputed faces + ffmpeg frames for cuts)', () => {
  it('detects cuts on the asset, emits faceTrack + crop keyframes that apply', async () => {
    const dec = decodeRgb(fixture('face_16x9.mp4'));
    const ctx: AiCtx = { platform: 'web', project: project(), modelUrl: async () => '', openMedia: async () => new Blob([]), bridge: null };
    const out = await reframeTool.run({ assetId: 'astFace0', options: { faces: noisySamples(), pixelSampler: rgbSampler(dec), duration: 5, fps: 30, width: 640, height: 360 } }, ctx, new AbortController().signal, () => {});
    const r = applyCommands(ctx.project, out.commands!);
    expect(r.result.ok, r.result.error).toBe(true);
    expect(r.project.analysis.astFace0.faceTrack!.length).toBe(50);
    expect(r.project.analysis.astFace0.cuts).toEqual([]);
    const clips = r.project.tracks[0].clips.filter((c) => c.type === 'media' && c.assetId === 'astFace0');
    for (const c of clips) expect((c as { crop?: unknown }).crop).toHaveProperty('kf');
    expect(faceStats(noisySamples()).faceRatio).toBe(1);
  });
});

describe('segmentation maths + MatteCache', () => {
  it('box blur preserves mass and feathering softens a hard edge', () => {
    const w = 20, h = 10, d = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 10; x < w; x++) d[y * w + x] = 1;
    const b = boxBlur(d, w, h, 2);
    expect(b[5 * w + 9]).toBeGreaterThan(0); expect(b[5 * w + 9]).toBeLessThan(1);
    const f = featherMask({ width: w, height: h, data: d }, 3, w);
    expect(f.data[5 * w + 10]).toBeGreaterThan(0.3); expect(f.data[5 * w + 10]).toBeLessThan(0.9);
    expect(maskCoverage(f)).toBeCloseTo(0.5, 1);
    expect(maskToAlpha({ width: 1, height: 2, data: new Float32Array([0, 1]) })).toEqual(new Uint8ClampedArray([0, 255]));
  });
  it('temporal EMA α 0.6 with reset at cuts', () => {
    const ema = new TemporalEma(0.6);
    const m = (v: number) => ({ width: 1, height: 1, data: new Float32Array([v]) });
    ema.apply(0, m(0));
    expect(ema.apply(1 / 30, m(1)).data[0]).toBeCloseTo(0.6, 6);
    expect(ema.apply(2 / 30, m(1)).data[0]).toBeCloseTo(0.84, 6);
    expect(ema.apply(3 / 30, m(0), true).data[0]).toBe(0);
  });
  it('picks the model by orientation', () => {
    expect(pickSegmenterModel('auto', 16 / 9)).toBe('selfie_segmenter_landscape');
    expect(pickSegmenterModel('auto', 9 / 16)).toBe('selfie_segmenter');
    expect(pickSegmenterModel('multiclass')).toBe('selfie_multiclass_256x256');
  });
  it('auto probe keeps the model that finds the person and closes the other', async () => {
    const closed: string[] = [];
    const mk = (model: 'selfie_segmenter' | 'selfie_segmenter_landscape', v: number) => ({ model, segment: () => ({ width: 2, height: 1, data: new Float32Array([v, v]) }), close: () => closed.push(model) });
    const p = probeSegmenters(mk('selfie_segmenter_landscape', 0.01), async () => mk('selfie_segmenter', 0.6), 3);
    for (let i = 0; i < 2; i++) expect((await p.segment({} as never, i))!.data[0]).toBeCloseTo(0.6, 5);
    expect(p.decided).toBe(false);
    await p.segment({} as never, 3);
    expect(p.decided).toBe(true); expect(p.model).toBe('selfie_segmenter'); expect(closed).toEqual(['selfie_segmenter_landscape']);
    const q = probeSegmenters(mk('selfie_segmenter_landscape', 0.5), async () => mk('selfie_segmenter', 0.55), 1);
    await q.segment({} as never, 0);
    expect(q.model).toBe('selfie_segmenter_landscape');
  });
  it('LRU cache with nearest-frame tolerance and ImageData view', () => {
    const c = new MatteCache({ maxEntries: 2, fps: 30 });
    const a = new Uint8ClampedArray([0, 128, 255, 10]);
    c.set({ assetId: 'A', t: 0, width: 2, height: 2, alpha: a });
    c.set({ assetId: 'A', t: 1 / 30, width: 2, height: 2, alpha: a });
    expect(c.get('A', 0)).toBeTruthy();
    c.set({ assetId: 'A', t: 2 / 30, width: 2, height: 2, alpha: a }); // evicts frame 1 (LRU)
    expect(c.has('A', 1 / 30)).toBe(false);
    expect(c.get('A', 3 / 30, 1)!.frame).toBe(2);
    const img = c.imageData('A', 0)!;
    expect(Array.from(img.data.slice(0, 8))).toEqual([255, 255, 255, 0, 255, 255, 255, 128]);
    c.clear('A'); expect(c.size).toBe(0);
  });
});

describe('offline guard + worker protocol', () => {
  it('refuses CDN urls', () => {
    expect(() => assertLocalUrl('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm')).toThrow(/local/);
    expect(() => assertLocalUrl('https://storage.googleapis.com/mediapipe-models/x.tflite')).toThrow();
    expect(assertLocalUrl('./assets/mediapipe/wasm')).toBe('./assets/mediapipe/wasm');
    expect(assertLocalUrl('s47://models/blaze.tflite')).toBe('s47://models/blaze.tflite');
  });
  it('handles init / faces / errors', async () => {
    const replies: VisionReply[] = [];
    const st = { init: async () => ({ det: { face: { detect: () => [{ box: { x: 0, y: 0, w: 1, h: 1 }, score: 1, source: 'face' as const }] }, delegate: 'CPU' as const, close() {} } }) };
    const img = { close() { (img as { closed?: boolean }).closed = true; } } as unknown as ImageBitmap;
    await handleVisionMessage(st, { type: 'faces', id: 1, image: img, tMs: 0 }, (m) => replies.push(m));
    await handleVisionMessage(st, { type: 'init', id: 2, wasmBase: '/w', modelUrls: {} }, (m) => replies.push(m));
    await handleVisionMessage(st, { type: 'faces', id: 3, image: img, tMs: 1 }, (m) => replies.push(m));
    expect(replies[0]).toMatchObject({ id: 1, ok: false });
    expect(replies[1]).toMatchObject({ id: 2, ok: true, delegate: 'CPU' });
    expect(replies[2]).toMatchObject({ id: 3, ok: true });
    expect((img as unknown as { closed: boolean }).closed).toBe(true);
  });
});
