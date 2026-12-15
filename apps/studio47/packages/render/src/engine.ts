// Internal engine types shared by the compositor and the layer renderers.
import type { DrawCtx, FrameSource, Rect, ResolvedEffect, Sec } from '@s47/core';
import type { RenderTarget } from './gl/fbo.ts';
import type { LayerGeometry } from './math.ts';

/** Ping-pong pair of premultiplied accumulators for one stack (the frame or a transition side). */
export interface Accum { cur: RenderTarget; other: RenderTarget }

export type BlendMode = 'normal' | 'multiply' | 'screen' | 'add' | 'overlay';
export const BLEND_INDEX: Record<BlendMode, number> = { normal: 0, multiply: 1, screen: 2, add: 3, overlay: 4 };
/** Unknown blend strings fall back to normal. */
export function blendMode(s: unknown): BlendMode {
  return typeof s === 'string' && s in BLEND_INDEX ? (s as BlendMode) : 'normal';
}
/** Blend modes the fixed-function GL blender reproduces exactly on premultiplied colour. */
export const FAST_BLENDS = new Set<BlendMode>(['normal', 'add', 'screen']);

/** Per-layer information for effect passes. */
export interface EffectInfo {
  clipId: string;
  seed: number;
  localT: Sec;
  /** Frame-space matte (r channel) when the layer has one. */
  matte?: RenderTarget | null;
  drawCtx: () => DrawCtx;
}

/** A textured layer ready to be placed: texture, its pixel size, crop and geometry. */
export interface Placeable {
  tex: WebGLTexture; srcW: number; srcH: number; crop: Rect; geom: LayerGeometry;
}

export type { FrameSource, ResolvedEffect };
