// @s47/ai: offline AI tools for Studio47 (ASR, captions, reframe, matte, scene cuts, highlights,
// director). No side effects on import; MediaPipe is loaded lazily when a vision tool runs.
import type { Registries } from '@s47/core';
import { asrTool } from './asr/tool.ts';
import { autoCaptionsTool } from './asr/captions.ts';
import { faceTrackTool, reframeTool, bgRemoveTool } from './vision/tools.ts';
import { sceneDetectTool } from './scene/tool.ts';
import { clipMinerTool } from './highlights/tool.ts';
import { directorTool } from './director/tool.ts';

/** Every AiTool of this package, in registration order. */
export const aiTools = [asrTool, autoCaptionsTool, faceTrackTool, reframeTool, bgRemoveTool, sceneDetectTool, clipMinerTool, directorTool];

/** Register asr, auto-captions, face-track, reframe, bg-remove, scene-detect, clip-miner, director. */
export function registerAll(reg: Registries): void {
  for (const t of aiTools) reg.aiTools.register(t);
}

export * from './models.ts';
export * from './frames.ts';
export { throwIfAborted, subProgress } from './util.ts';
// asr
export * from './asr/wordsFromTokens.ts';
export * from './asr/vadChunk.ts';
export * from './asr/script.ts';
export * from './asr/tool.ts';
export * from './asr/captions.ts';
// vision
export * from './vision/oneEuro.ts';
export * from './vision/mediapipeLoader.ts';
export * from './vision/faceTrack.ts';
export * from './vision/reframe.ts';
export * from './vision/segment.ts';
export * from './vision/matteCache.ts';
export * from './vision/source.ts';
export * from './vision/tools.ts';
export * from './vision/workerProtocol.ts';
// scene
export * from './scene/histCut.ts';
export * from './scene/fade.ts';
export * from './scene/detect.ts';
export * from './scene/tool.ts';
// highlights / director
export * from './highlights/clipMiner.ts';
export * from './highlights/tool.ts';
export * from './director/router.ts';
export * from './director/tool.ts';
