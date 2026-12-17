// Browser test page for @s47/ai (bundled by Vite, driven by run.mjs with Playwright + Chromium).
// Everything is served from the local test server: /wasm (MediaPipe), /models, /fixtures.
import type { AiCtx, ModelRef, Project } from '@s47/core';
import { applyCommands } from '@s47/core';
import {
  createVisionDetectors, reframeTool, bgRemoveTool, cropAt, defaultMatteCache, MatteCache, createVisionWorkerClient,
  loadVideoElement, videoElementSampler, Downscaler, maskCoverage, type CropKey, type FaceSample,
} from '../../src/index.ts';

type Box = { x: number; y: number; w: number; h: number };
const log: string[] = [];
const ctxFor = (project: Project): AiCtx => ({
  platform: 'web', project, bridge: null,
  modelUrl: async (r: ModelRef) => (r.id === 'mediapipe_tasks_vision_wasm' ? '/wasm' : `/models/${r.file}`),
  openMedia: async (ref) => (await fetch(`/${ref.path}`)).blob(),
});

async function testLoad() {
  const t0 = performance.now();
  const det = await createVisionDetectors(ctxFor({} as Project), {});
  const ms = performance.now() - t0;
  det.close();
  return { ok: true, delegate: det.delegate, loadMs: Math.round(ms), pose: !!det.pose };
}

async function testReframe() {
  const project = (await (await fetch('/fixtures/project.fixture.json')).json()) as Project;
  const truth = (await (await fetch('/fixtures/face.json')).json()) as { faceTrack: { t: number; box: Box }[] };
  const t0 = performance.now();
  const out = await reframeTool.run({ assetId: 'astFace0', options: { aspect: '9:16' } }, ctxFor(project), new AbortController().signal, () => {});
  const ms = performance.now() - t0;
  const d = out.data as { keys: CropKey[]; stats: { withFace: number; fromPose: number; samples: number; faceRatio: number } };
  const samples = out.analysis!.faceTrack!;
  // ground-truth face centre (fixture generator moves it linearly)
  const k = truth.faceTrack;
  const gt = (t: number) => { const i = Math.min(k.length - 2, Math.floor(t / 0.5)); const u = (t - k[i].t) / 0.5; return k[i].box.x + u * (k[i + 1].box.x - k[i].box.x) + k[i].box.w / 2; };
  let inside = 0, jitter = 0, detErr = 0;
  const N = 150;
  let prevX = 0;
  for (let f = 0; f < N; f++) {
    const t = f / 30, r = cropAt(d.keys, t);
    const rel = (gt(t) - r.x) / r.w;
    if (rel >= 0.3 && rel <= 0.7) inside++;
    if (f) jitter += Math.abs(r.x - prevX);
    prevX = r.x;
  }
  for (const s of samples) detErr += Math.abs(s.box.x + s.box.w / 2 - gt(s.t));
  const applied = applyCommands(project, out.commands!);
  return {
    ok: applied.result.ok, error: applied.result.error, ms: Math.round(ms), stats: d.stats, keys: d.keys.length,
    insideFrac: inside / N, meanAbsDx: jitter / (N - 1), detMeanErr: samples.length ? detErr / samples.length : 1, warnings: out.warnings,
  };
}

async function testSegment() {
  const project = (await (await fetch('/fixtures/project.fixture.json')).json()) as Project;
  const cache = new MatteCache();
  const out = await bgRemoveTool.run({ assetId: 'astFace0', range: [1, 2], options: { cache, model: 'auto' } }, ctxFor(project), new AbortController().signal, () => {});
  const data = out.data as { frames: number; coverage: number; model?: string };
  const m = cache.get('astFace0', 1.5)!;
  let nonZero = 0, centre = 0;
  for (let i = 0; i < m.alpha.length; i++) if (m.alpha[i] > 128) nonZero++;
  // face of the fixture at t=1.5 is around x≈0.39 (centre), y≈0.54
  const cx = Math.round(0.39 * m.width), cy = Math.round(0.5 * m.height);
  centre = m.alpha[cy * m.width + cx];
  const bmp = await cache.bitmap('astFace0', 1.5);
  const applied = applyCommands(project, out.commands!);
  return { ok: applied.result.ok, model: data.model, frames: data.frames, coverage: data.coverage, nonZeroFrac: nonZero / m.alpha.length, centre, maskW: m.width, maskH: m.height, bitmap: bmp ? [bmp.width, bmp.height] : null, defaultCacheUntouched: defaultMatteCache.size === 0 };
}

async function testWorker() {
  const worker = new Worker(new URL('../../src/vision/vision.worker.ts', import.meta.url), { type: 'module' });
  const client = createVisionWorkerClient(worker);
  const files = { blaze_face_short_range: '/models/blaze_face_short_range.tflite', pose_landmarker_lite: '/models/pose_landmarker_lite.task', selfie_segmenter_landscape: '/models/selfie_segmenter_landscape.tflite', selfie_segmenter: '/models/selfie_segmenter.tflite' };
  const init = await client.init({ wasmBase: new URL('/wasm', location.href).href, modelUrls: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, new URL(v, location.href).href])), segmenter: 'auto', srcAspect: 16 / 9 });
  const blob = await (await fetch('/fixtures/face_16x9.mp4')).blob();
  const { video } = await loadVideoElement(blob);
  const frame = await videoElementSampler(video)(1.5);
  const canvas = new Downscaler(256).draw(frame!);
  const faces = await client.face.detect(canvas, 2000);
  const mask = await client.segmenter.segment(canvas, 2000);
  await client.close();
  const mean = mask ? mask.data.reduce((a, b) => a + b, 0) / mask.data.length : -1;
  return { ok: true, delegate: init.delegate, faces, maskCoverage: mask ? maskCoverage(mask) : 0, maskMean: mean, maskSize: mask ? [mask.width, mask.height, mask.data.length] : null };
}

const run = async (name: string, fn: () => Promise<unknown>) => {
  try { return { name, ...(await fn() as object) }; } catch (e) { return { name, ok: false, error: String((e as Error)?.stack ?? e) }; }
};
(window as unknown as { runTests: () => Promise<unknown[]> }).runTests = async () => [
  await run('load', testLoad), await run('reframe', testReframe), await run('segment', testSegment), await run('worker', testWorker),
];
void log;
(window as unknown as { ready: boolean }).ready = true;
