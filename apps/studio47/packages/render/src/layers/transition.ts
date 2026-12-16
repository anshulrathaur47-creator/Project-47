// `transition` layers: render from/to sub-stacks into targets, then run the transition shader.
import { easingFn, hashString } from '@s47/core';
import type { RenderLayer, Transition } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import { withSchemaDefaults } from '../compositor.ts';
import type { Accum } from '../engine.ts';
import { bindTarget } from '../gl/fbo.ts';
import { FALLBACK_TRANSITION, FULLSCREEN_VS, pluginFragment } from '../gl/shaders.ts';

type TransitionLayer = Extract<RenderLayer, { kind: 'transition' }>;

/** Params the evaluator adds for bookkeeping; never sent as uniforms. */
const RESERVED = new Set(['sfx', 'clipId', 'seed']);

export function renderTransitionLayer(e: WebGLCompositor, L: TransitionLayer, acc: Accum) {
  let plugin: Transition | undefined;
  try { plugin = e.registries.transitions.get(L.transitionId); }
  catch { e.warn(`transition not registered: ${L.transitionId} (crossfade used)`); }
  let prog = e.shaders.get(FULLSCREEN_VS, pluginFragment(plugin?.shader ?? FALLBACK_TRANSITION, 'transition'));
  if (!prog.program) {
    e.warn(`transition ${L.transitionId} shader error (crossfade used): ${prog.error}`);
    prog = e.shaders.get(FULLSCREEN_VS, pluginFragment(FALLBACK_TRANSITION, 'transition'));
  }
  const linear = Math.min(1, Math.max(0, Number.isFinite(L.progress) ? L.progress : 0));
  const eased = plugin?.progressEase ? easingFn(plugin.progressEase)(linear) : linear;

  const from = e.newAccum();
  e.renderStack(L.from, from);
  const to = e.newAccum();
  e.renderStack(L.to, to);
  const out = e.targets.acquire(e.width, e.height);
  const gl = e.gl;
  bindTarget(gl, out);
  gl.useProgram(prog.program);
  const b = e.binder;
  b.begin();
  b.set(prog, 'uFrom', { texture: from.cur.tex });
  b.set(prog, 'uTo', { texture: to.cur.tex });
  b.set(prog, 'uProgress', eased);
  b.set(prog, 'uLinearProgress', linear);
  b.set(prog, 'uRes', [e.width, e.height]);
  b.set(prog, 'uTexel', [1 / e.width, 1 / e.height]);
  b.set(prog, 'uTime', e.graph.t);
  b.set(prog, 'uRenderScale', e.scaleX);
  b.set(prog, 'uSeed', transitionSeed(L.params, L.transitionId));
  const params: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(withSchemaDefaults(plugin?.schema, L.params))) if (!RESERVED.has(k)) params[k] = v;
  b.setAll(prog, params, plugin?.schema);
  b.finish(prog);
  e.quad.draw();
  e.stats.passes++;
  e.releaseAccum(from); e.releaseAccum(to);
  e.copy(out.tex, acc.cur, 0, true);                      // premultiplied over
  e.targets.release(out);
}

/**
 * Transition `uSeed`, an integer-valued float in 0..999 (matches @s47/transitions): `params.seed`
 * when it is a number, else a hash of `params.clipId` (core evaluate adds the incoming clip id),
 * else a hash of the transition id.
 */
export function transitionSeed(params: Record<string, unknown>, fallbackId: string): number {
  if (typeof params.seed === 'number' && Number.isFinite(params.seed)) return Math.abs(Math.floor(params.seed)) % 1000;
  return hashString(typeof params.clipId === 'string' ? params.clipId : fallbackId) % 1000;
}
