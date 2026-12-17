// `media` layers: frame upload → crop/transform → effects → matte → blend.
import type { RenderLayer } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import { blendMode, FAST_BLENDS, type Accum, type Placeable } from '../engine.ts';
import { coverSize, layerBox, layerMatrix, sanitizeCrop } from '../math.ts';
import { sourceSize } from '../gl/texturePool.ts';
import { uploadMatte } from './matte.ts';
import { setScissor, type RenderTarget } from '../gl/fbo.ts';
import type { EffectHint } from '../engine.ts';

type MediaLayer = Extract<RenderLayer, { kind: 'media' }>;

/**
 * Source px per output px above which a mip chain is built for clean minification. Preview
 * tolerates more (mips of a re-uploaded video frame cost a full extra pass each frame).
 */
export const MIP_THRESHOLD = { export: 2, preview: 3 } as const;

export function renderMediaLayer(e: WebGLCompositor, L: MediaLayer, acc: Accum) {
  if (!(L.opacity > 0) || !(Math.abs(L.transform.scale) > 0)) return;
  const frame = e.frameMap.get(L);
  if (!frame) return;
  const { w: sw, h: sh } = sourceSize(frame);
  if (!(sw > 0 && sh > 0)) { e.warn(`empty frame for asset ${L.assetId}`); return; }
  const crop = sanitizeCrop(L.crop);
  const g = e.graph;
  const nat = coverSize(sw, sh, crop, g.width, g.height);
  const geom = layerMatrix(L.transform, nat.w, nat.h, g.width, g.height, e.width, e.height);
  const outPx = nat.w * Math.abs(L.transform.scale) * e.scaleX;
  const mips = (sw * crop.w) / Math.max(1, outPx) > MIP_THRESHOLD[e.opts.mode ?? 'preview'];
  const up = e.uploadToSlot(L.clipId, frame, mips);
  const p: Placeable = { tex: up.tex, srcW: up.w, srcH: up.h, crop, geom };
  const blend = blendMode(L.blend);
  const matteSrc = L.matte ? e.matteMap.get(L) : null;
  placeLayer(e, p, acc, {
    blend, opacity: Math.min(1, L.opacity), effects: L.effects, clipId: L.clipId, localT: g.t,
    matte: matteSrc ? { upload: (tex) => uploadMatte(e.gl, tex, matteSrc), invert: L.matte === 'invert-person' } : null,
  });
}

export interface PlaceOptions {
  blend: ReturnType<typeof blendMode>;
  opacity: number;
  effects: Extract<RenderLayer, { kind: 'media' }>['effects'];
  clipId: string;
  localT: number;
  matte: { upload: (tex: WebGLTexture) => { w: number; h: number }; invert: boolean } | null;
}

/**
 * Shared tail of media and draw layers. Fast path (no effects, no matte, normal/add/screen):
 * place straight onto the accumulator with GL blending. Otherwise: place into a frame-sized
 * layer target (straight alpha), run effects, place the matte with the same geometry, and blend
 * with the shader blender.
 */
export function placeLayer(e: WebGLCompositor, p: Placeable, acc: Accum, o: PlaceOptions) {
  if (o.effects.length === 0 && !o.matte && FAST_BLENDS.has(o.blend)) {
    e.placeBlended(p, acc, o.blend, o.opacity);
    return;
  }
  const gl = e.gl;
  // Every step is limited to the layer's screen box unless an effect may spread outside it.
  const pointwise = o.effects.every((fx) => {
    try { return !!(e.registries.effects.get(fx.effectId) as unknown as EffectHint).pointwise; } catch { return true; }
  });
  const box = pointwise ? layerBox(p.geom, e.width, e.height) : null;
  if (box && (box[2] <= box[0] || box[3] <= box[1])) return; // entirely off-screen
  let layer: RenderTarget = e.acquireClear(box);
  setScissor(gl, box, layer.h);
  e.place(p, 1, 1);
  gl.disable(gl.SCISSOR_TEST);
  let matteRT: RenderTarget | null = null;
  let matteTex: WebGLTexture | null = null;
  if (o.matte) {
    matteTex = e.textures.create(0, 0, false);
    const ms = o.matte.upload(matteTex);
    matteRT = e.acquireClear(box);
    // The matte covers the UNCROPPED frame: sample it with the same crop, its own texel size.
    setScissor(gl, box, matteRT.h);
    e.place({ tex: matteTex, srcW: ms.w, srcH: ms.h, crop: p.crop, geom: p.geom }, 2, 1);
    gl.disable(gl.SCISSOR_TEST);
  }
  if (o.effects.length) {
    const seed = e.seedFor(o.clipId);
    layer = e.runEffects(layer, o.effects, { clipId: o.clipId, seed, localT: o.localT, matte: matteRT, box, drawCtx: () => e.drawCtx(null, seed) });
  }
  e.blendLayer(acc, layer, o.blend, o.opacity, matteRT, o.matte ? (o.matte.invert ? 2 : 1) : 0, box);
  e.targets.release(layer);
  if (matteRT) e.targets.release(matteRT);
  if (matteTex) { gl.deleteTexture(matteTex); e.textures.liveCount--; }
}
