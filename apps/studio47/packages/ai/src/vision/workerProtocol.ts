// Message handling of the vision worker, split from the entry so it is importable (and testable)
// without a worker global, plus the main-thread client.
import type { FaceBox, FaceDetectorLike, VisionDetectors } from './faceTrack.ts';
import type { MaskFrame, SegmenterLike, SegmenterModel } from './segment.ts';
import type { Delegate } from './mediapipeLoader.ts';

export type VisionRequest =
  | { type: 'init'; id: number; wasmBase: string; modelUrls: Record<string, string>; faces?: boolean; pose?: boolean; segmenter?: SegmenterModel; srcAspect?: number; delegate?: Delegate | 'auto' }
  | { type: 'faces' | 'pose' | 'segment'; id: number; image: ImageBitmap; tMs: number }
  | { type: 'close'; id: number };
export type VisionReply =
  | { id: number; ok: true; delegate?: Delegate; faces?: FaceBox[]; mask?: MaskFrame | null }
  | { id: number; ok: false; error: string };

/** Worker-side state: how to create the MediaPipe tasks, and the live ones. */
export interface VisionState {
  init(req: Extract<VisionRequest, { type: 'init' }>): Promise<{ det?: VisionDetectors; seg?: SegmenterLike }>;
  det?: VisionDetectors;
  seg?: SegmenterLike;
}

/** Handle one request (used by vision.worker.ts). Never throws: errors are replied. */
export async function handleVisionMessage(st: VisionState, req: VisionRequest, post: (m: VisionReply, transfer?: Transferable[]) => void): Promise<void> {
  try {
    switch (req.type) {
      case 'init': {
        st.det?.close(); st.seg?.close?.();
        const r = await st.init(req);
        st.det = r.det; st.seg = r.seg;
        post({ id: req.id, ok: true, delegate: r.det?.delegate ?? r.seg?.delegate });
        return;
      }
      case 'faces': case 'pose': {
        try {
          const d = req.type === 'faces' ? st.det?.face : st.det?.pose;
          if (!d) throw new Error(`vision worker: ${req.type} detector not initialised`);
          post({ id: req.id, ok: true, faces: await d.detect(req.image, req.tMs) });
        } finally { req.image.close(); }
        return;
      }
      case 'segment': {
        try {
          if (!st.seg) throw new Error('vision worker: segmenter not initialised');
          const mask = await st.seg.segment(req.image, req.tMs);
          post({ id: req.id, ok: true, mask }, mask ? [mask.data.buffer as ArrayBuffer] : []);
        } finally { req.image.close(); }
        return;
      }
      case 'close':
        st.det?.close(); st.seg?.close?.(); st.det = undefined; st.seg = undefined;
        post({ id: req.id, ok: true });
        return;
    }
  } catch (e) {
    post({ id: (req as { id: number }).id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
}

/** Minimal Worker surface the client needs. */
export interface WorkerLike {
  postMessage(m: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', fn: (e: MessageEvent<VisionReply>) => void): void;
  terminate?(): void;
}

export interface VisionWorkerClient {
  init(o: Omit<Extract<VisionRequest, { type: 'init' }>, 'type' | 'id'>): Promise<{ delegate?: Delegate }>;
  /** Async FaceDetectorLike / SegmenterLike views for trackFaces / segmentRange. */
  face: FaceDetectorLike;
  pose: FaceDetectorLike;
  segmenter: SegmenterLike;
  close(): Promise<void>;
}

/**
 * Main-thread client of vision.worker.ts. Canvases passed to `detect`/`segment` are snapshotted
 * with createImageBitmap and transferred, so the caller can reuse its canvas immediately.
 */
export function createVisionWorkerClient(worker: WorkerLike): VisionWorkerClient {
  let next = 1;
  const pending = new Map<number, { res: (r: VisionReply & { ok: true }) => void; rej: (e: Error) => void }>();
  worker.addEventListener('message', (e) => {
    const r = e.data;
    const p = pending.get(r.id);
    if (!p) return;
    pending.delete(r.id);
    if (r.ok) p.res(r); else p.rej(new Error(r.error));
  });
  const call = (req: Record<string, unknown>, transfer: Transferable[] = []) => new Promise<VisionReply & { ok: true }>((res, rej) => {
    const id = next++;
    pending.set(id, { res, rej });
    worker.postMessage({ ...req, id }, transfer);
  });
  const snap = (img: unknown) => createImageBitmap(img as ImageBitmapSource);
  const detector = (type: 'faces' | 'pose'): FaceDetectorLike => ({
    async detect(image, tMs) {
      const bmp = await snap(image);
      return (await call({ type, image: bmp, tMs }, [bmp])).faces ?? [];
    },
  });
  return {
    async init(o) { const r = await call({ type: 'init', ...o }); return { delegate: r.delegate }; },
    face: detector('faces'),
    pose: detector('pose'),
    segmenter: {
      async segment(image, tMs) {
        const bmp = await snap(image);
        return (await call({ type: 'segment', image: bmp, tMs }, [bmp])).mask ?? null;
      },
    },
    async close() { await call({ type: 'close' }); worker.terminate?.(); },
  };
}
