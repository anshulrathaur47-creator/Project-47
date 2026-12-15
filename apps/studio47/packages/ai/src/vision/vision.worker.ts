// Vision worker entry (module worker): runs MediaPipe face/pose detection and person segmentation
// off the main thread. Load with
//   new Worker(new URL('@s47/ai/vision.worker', import.meta.url), { type: 'module' })
// and talk to it with `createVisionWorkerClient` (vision/workerClient.ts).
//
// Protocol (every request carries an `id`; the reply echoes it):
//   { type: 'init', id, wasmBase, modelUrls, pose?, segmenter?: SegmenterModel, srcAspect?, delegate? }
//        → { id, ok: true, delegate }
//   { type: 'faces', id, image: ImageBitmap, tMs }      → { id, ok: true, faces: FaceBox[] }
//   { type: 'pose',  id, image: ImageBitmap, tMs }      → { id, ok: true, faces: FaceBox[] }
//   { type: 'segment', id, image: ImageBitmap, tMs }    → { id, ok: true, mask: { width, height, data } } (buffer transferred)
//   { type: 'close', id }                               → { id, ok: true }
// Errors reply { id, ok: false, error }. Images are closed by the worker after use.
import { createVisionDetectors, type VisionDetectors } from './faceTrack.ts';
import { createSegmenterRunner, type SegmenterLike, type SegmenterModel } from './segment.ts';
import { handleVisionMessage, type VisionRequest, type VisionState } from './workerProtocol.ts';

const state: VisionState = {
  async init(req) {
    const opts = { wasmBase: req.wasmBase, modelUrls: req.modelUrls, delegate: req.delegate, pose: req.pose !== false, useModule: true };
    let det: VisionDetectors | undefined;
    let seg: SegmenterLike | undefined;
    if (req.faces !== false) det = await createVisionDetectors(undefined, opts);
    if (req.segmenter) seg = await createSegmenterRunner(undefined, req.segmenter as SegmenterModel, req.srcAspect ?? 9 / 16, opts);
    return { det, seg };
  },
};

const scope = self as unknown as { onmessage: ((e: MessageEvent<VisionRequest>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = (e) => { void handleVisionMessage(state, e.data, (m, t) => scope.postMessage(m, t)); };
