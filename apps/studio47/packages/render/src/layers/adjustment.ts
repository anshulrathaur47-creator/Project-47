// `adjustment` layers: run effects over everything drawn below (the stack's accumulator).
import type { RenderLayer } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import type { Accum } from '../engine.ts';

type AdjustmentLayer = Extract<RenderLayer, { kind: 'adjustment' }>;

/**
 * accumulator (premultiplied; blitted to a texture first when it is the canvas) → straight →
 * effect passes → written back over the accumulator (replace, not blend).
 */
export function renderAdjustmentLayer(e: WebGLCompositor, L: AdjustmentLayer, acc: Accum) {
  if (!L.effects.length) return;
  const src = e.readable(acc.cur);
  const straight = e.targets.acquire(e.width, e.height);
  e.copy(src.tex, straight, 1);                           // premultiplied → straight
  e.releaseReadable(src, acc.cur);
  const seed = e.seedFor('adjustment:' + L.effects.map((x) => x.id).join(','));
  const out = e.runEffects(straight, L.effects, { clipId: 'adjustment', seed, localT: e.graph.t, matte: null, drawCtx: () => e.drawCtx(null, seed) });
  e.copy(out.tex, acc.cur, 2);                            // straight → premultiplied, replaces
  e.targets.release(out);
}
