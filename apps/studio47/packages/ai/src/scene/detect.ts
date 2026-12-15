// Full scene analysis: hard cuts (histCut) + black segments / fades (fade) → one sorted cut list.
import type { Sec } from '@s47/core';
import type { PixelSampler } from '../frames.ts';
import { detectCuts, type SceneCut, type SceneCutOptions, type SceneSample } from './histCut.ts';
import { cutsFromBlack, detectBlack, type BlackOptions, type BlackSegment } from './fade.ts';

export interface SceneDetectOptions extends SceneCutOptions { duration: Sec; black?: BlackOptions }
export interface SceneDetectResult {
  /** All scene boundaries (seconds, sorted, ≥ minShot apart): hard cuts + black-segment edges. */
  cuts: Sec[];
  hardCuts: SceneCut[];
  black: BlackSegment[];
  samples: SceneSample[];
}

/** Analyse a source for scene boundaries (see histCut.ts / fade.ts for the algorithms). */
export async function detectScenes(sample: PixelSampler, o: SceneDetectOptions, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<SceneDetectResult> {
  const fps = o.fps ?? 30;
  const scan = await detectCuts(sample, o.duration, o, (p) => onProgress?.(p * 0.9), signal);
  const black = await detectBlack(scan.samples, o.refine === false ? null : sample, { fps, ...o.black });
  const hard = scan.cuts.map((c) => c.t);
  const extra = cutsFromBlack(black, hard, 1.5 / fps);
  const minShot = o.minShot ?? 0.4;
  const all = [...hard, ...extra].sort((a, b) => a - b);
  const cuts: Sec[] = [];
  const from = o.from ?? 0;
  for (const t of all) {
    if (t <= from + 1e-6) continue;
    if (cuts.length && t - cuts[cuts.length - 1] < minShot - 1e-6) continue;
    cuts.push(Math.round(t * 1e6) / 1e6);
  }
  onProgress?.(1);
  return { cuts, hardCuts: scan.cuts, black, samples: scan.samples };
}
