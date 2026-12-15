// Face tracking for auto-reframe and face-aware captions: MediaPipe BlazeFace (short range) in VIDEO
// mode on 320 px wide frames every 3rd frame, with a pose-landmarker-lite fallback (head box from
// the face landmarks) when no face is found.
import type { AiCtx, Rect, Sec } from '@s47/core';
import type { Detection, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { Downscaler, frameTimes, type FrameSampler } from '../frames.ts';
import { modelRef } from '../models.ts';
import { createFaceDetector, createPoseLandmarker, loadFileset, resolveModelUrl, resolveWasmBase, type Delegate } from './mediapipeLoader.ts';

/** One subject box in normalised source coordinates (0..1). */
export interface FaceBox { box: Rect; score: number; source: 'face' | 'pose' }
/** Detections at one source time. */
export interface FaceSample { t: Sec; faces: FaceBox[] }

/** Anything that turns an image into face boxes (MediaPipe-backed, or a stub in tests). */
export interface FaceDetectorLike {
  /** May be sync (MediaPipe on this thread) or async (a vision-worker client). */
  detect(image: TexImageSource | OffscreenCanvas | HTMLCanvasElement, tMs: number): FaceBox[] | Promise<FaceBox[]>;
  close?(): void;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Clip a rect to the unit square. */
export function clampRect(r: Rect): Rect {
  const x0 = clamp01(r.x), y0 = clamp01(r.y), x1 = clamp01(r.x + r.w), y1 = clamp01(r.y + r.h);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

/** MediaPipe detections (pixel boxes on a `w`x`h` image) → normalised face boxes. */
export function facesFromDetections(dets: readonly Detection[], w: number, h: number): FaceBox[] {
  const out: FaceBox[] = [];
  for (const d of dets) {
    const b = d.boundingBox;
    if (!b || !(b.width > 0) || !(b.height > 0)) continue;
    const box = clampRect({ x: b.originX / w, y: b.originY / h, w: b.width / w, h: b.height / h });
    if (box.w <= 0 || box.h <= 0) continue;
    out.push({ box, score: d.categories?.[0]?.score ?? 0.5, source: 'face' });
  }
  return out;
}

/**
 * Head box from one pose (33 normalised landmarks; 0–10 are nose, eyes, ears, mouth).
 * Width ≈ 1.35 × ear-to-ear (or 2.6 × eye distance), height = 1.3 × width, centred slightly above the
 * nose. `aspect` = image width / height so the box is square-ish in pixels.
 */
export function headBoxFromPose(lm: readonly NormalizedLandmark[], aspect: number): FaceBox | null {
  const head = lm.slice(0, 11).filter((p) => (p.visibility ?? 1) > 0.4 && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (head.length < 3) return null;
  const nose = lm[0];
  const ear = (a: NormalizedLandmark | undefined, b: NormalizedLandmark | undefined) => (a && b && (a.visibility ?? 1) > 0.4 && (b.visibility ?? 1) > 0.4 ? Math.hypot((a.x - b.x) * aspect, a.y - b.y) : 0);
  const earW = ear(lm[7], lm[8]) * 1.35;
  const eyeW = ear(lm[2], lm[5]) * 2.6;
  const xs = head.map((p) => p.x), ys = head.map((p) => p.y);
  const spanW = (Math.max(...xs) - Math.min(...xs)) * aspect * 1.4;
  const wPx = Math.max(earW, eyeW, spanW, 0.02); // in units of image height
  const w = wPx / aspect, h = wPx * 1.3;
  const cx = nose && (nose.visibility ?? 1) > 0.4 ? nose.x : (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (nose && (nose.visibility ?? 1) > 0.4 ? nose.y : ys.reduce((a, b) => a + b, 0) / ys.length) - h * 0.08;
  const score = 0.8 * (head.reduce((s, p) => s + (p.visibility ?? 1), 0) / head.length);
  const box = clampRect({ x: cx - w / 2, y: cy - h / 2, w, h });
  return box.w > 0 && box.h > 0 ? { box, score, source: 'pose' } : null;
}

/** The primary face of a sample: largest area × score. */
export function primaryFace(faces: readonly FaceBox[]): FaceBox | undefined {
  let best: FaceBox | undefined, bw = -1;
  for (const f of faces) { const w = f.box.w * f.box.h * f.score; if (w > bw) { bw = w; best = f; } }
  return best;
}

export interface TrackFacesOptions {
  from?: Sec; to: Sec; fps: number;
  /** Analyse every n-th frame (default 3). */
  stride?: number;
  /** Detector input width in px (default 320). */
  width?: number;
  signal?: AbortSignal;
  onProgress?: (p: number) => void;
}

/**
 * Run detection over a time range. Uses the face detector on every sampled frame and the pose
 * fallback only on frames without a face. Timestamps passed to MediaPipe are strictly increasing.
 */
export async function trackFaces(sample: FrameSampler, detectors: { face: FaceDetectorLike; pose?: FaceDetectorLike }, o: TrackFacesOptions): Promise<FaceSample[]> {
  const ds = new Downscaler(o.width ?? 320);
  const times = frameTimes(o.from ?? 0, o.to, o.fps, o.stride ?? 3);
  const out: FaceSample[] = [];
  let lastMs = -1;
  for (let i = 0; i < times.length; i++) {
    if (o.signal?.aborted) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }
    const t = times[i];
    const frame = await sample(t);
    if (!frame) break;
    const img = ds.draw(frame);
    const ms = Math.max(lastMs + 1, Math.round(t * 1000));
    lastMs = ms;
    let faces = await detectors.face.detect(img, ms);
    if (!faces.length && detectors.pose) faces = await detectors.pose.detect(img, ms);
    out.push({ t, faces });
    o.onProgress?.((i + 1) / times.length);
  }
  return out;
}

export interface VisionDetectors { face: FaceDetectorLike; pose?: FaceDetectorLike; delegate: Delegate; close(): void }

/**
 * Create MediaPipe-backed detectors from local files. Options: `wasmBase`, `modelUrls`, `delegate`
 * ('auto' | 'GPU' | 'CPU'), `pose` (default true), `minFaceConfidence` (default 0.5).
 */
export async function createVisionDetectors(ctx: Pick<AiCtx, 'modelUrl'> | undefined, options: Record<string, unknown> = {}): Promise<VisionDetectors> {
  const fileset = await loadFileset(await resolveWasmBase(ctx, options), options.useModule as boolean | undefined);
  const delegate = (options.delegate as Delegate | 'auto' | undefined) ?? 'auto';
  const faceUrl = await resolveModelUrl(ctx, modelRef('blaze_face_short_range'), options);
  const fd = await createFaceDetector(fileset, faceUrl, { delegate, minDetectionConfidence: (options.minFaceConfidence as number | undefined) ?? 0.5 });
  const face: FaceDetectorLike = {
    detect(image, tMs) {
      const r = fd.task.detectForVideo(image as never, tMs);
      const { width, height } = image as { width: number; height: number };
      return facesFromDetections(r.detections, width, height);
    },
    close: () => fd.task.close(),
  };
  let pose: FaceDetectorLike | undefined;
  if (options.pose !== false) {
    const poseUrl = await resolveModelUrl(ctx, modelRef('pose_landmarker_lite'), options);
    const pl = await createPoseLandmarker(fileset, poseUrl, { delegate: fd.delegate });
    pose = {
      detect(image, tMs) {
        const r = pl.task.detectForVideo(image as never, tMs);
        const { width, height } = image as { width: number; height: number };
        return r.landmarks.map((lm) => headBoxFromPose(lm, width / height)).filter((b): b is FaceBox => !!b);
      },
      close: () => pl.task.close(),
    };
  }
  return { face, pose, delegate: fd.delegate, close() { face.close?.(); pose?.close?.(); } };
}

/** Face track in AssetAnalysis form (primary face per sample, samples without a face are skipped). */
export function toAnalysisTrack(samples: readonly FaceSample[]): { t: Sec; box: Rect }[] {
  const out: { t: Sec; box: Rect }[] = [];
  for (const s of samples) {
    const f = primaryFace(s.faces);
    if (f) out.push({ t: Math.round(s.t * 1000) / 1000, box: { x: +f.box.x.toFixed(4), y: +f.box.y.toFixed(4), w: +f.box.w.toFixed(4), h: +f.box.h.toFixed(4) } });
  }
  return out;
}
