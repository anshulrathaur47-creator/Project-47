// ModelRefs used by the AI tools, taken from the @s47/assets model catalog (single source of truth
// for file names, sizes and sha256). Resolved to URLs/paths at runtime by `AiCtx.modelUrl`.
import type { ModelRef } from '@s47/core';
import { modelsCatalog } from '@s47/assets';

/** Catalog ids this package uses. */
export type AiModelId =
  | 'blaze_face_short_range' | 'pose_landmarker_lite' | 'face_landmarker'
  | 'selfie_segmenter' | 'selfie_segmenter_landscape' | 'selfie_multiclass_256x256'
  | 'silero_vad' | 'omnilingual_asr_300m_int8';

/** Look up a catalog entry as a plain ModelRef (throws if the catalog lacks it). */
export function modelRef(id: AiModelId): ModelRef {
  const m = modelsCatalog.find((x) => x.id === id);
  if (!m) throw new Error(`model not in @s47/assets catalog: ${id}`);
  return { id: m.id, file: m.file, bytes: m.bytes, sha256: m.sha256, bundled: m.bundled, url: m.url };
}

/**
 * Pseudo model ref for the MediaPipe tasks-vision WASM folder (vision_wasm_internal.{js,wasm}).
 * Ships inside the app (copied from node_modules/@mediapipe/tasks-vision/wasm), never fetched from a CDN.
 * `AiCtx.modelUrl` must resolve it to the local folder URL (e.g. './assets/mediapipe/wasm').
 */
export const MEDIAPIPE_WASM_REF: ModelRef = {
  id: 'mediapipe_tasks_vision_wasm', file: 'mediapipe/wasm/', bytes: 0, sha256: '', bundled: true,
};

/** Default local wasm folder when neither an option nor `modelUrl` provides one (BRIEF §3.1). */
export const DEFAULT_WASM_BASE = './assets/mediapipe/wasm';
