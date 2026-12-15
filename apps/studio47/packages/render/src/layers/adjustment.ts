// `adjustment` layers: run effects over everything drawn below (the stack's accumulator).
import type { RenderLayer } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import type { Accum } from '../engine.ts';

type AdjustmentLayer = Extract<RenderLayer, { kind: 'adjustment' }>;

export function renderAdjustmentLayer(e: WebGLCompositor, L: AdjustmentLayer, acc: Accum) {
  if (!L.effects.length) return;
  const straight = e.targets.acquire(e.width, e.height);
  e.copy(acc.cur.tex, straight, 1);                       // premultiplied → straight
  const seed = e.seedFor('adjustment:' + L.effects.map((x) => x.id).join(','));
  const out = e.runEffects(straight, L.effects, { clipId: 'adjustment', seed, localT: e.graph.t, matte: null, drawCtx: () => e.drawCtx(null, seed) });
  e.copy(out.tex, acc.other, 2);                          // straight → premultiplied, replaces
  e.targets.release(out);
  const t = acc.cur; acc.cur = acc.other; acc.other = t;
}
