// `draw` layers: CaptionStyle / text style / ElementPlugin → pooled 2D canvas → texture (cached).
import type { Caption, CaptionStyle, ElementPlugin, RenderLayer, Word } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import { errMsg } from '../compositor.ts';
import { blendMode, type Accum } from '../engine.ts';
import { layerMatrix } from '../math.ts';
import { uploadRegion } from '../gl/texturePool.ts';
import { drawGroup, drawKey, type DrawCacheHint } from '../text2d.ts';
import { trackBounds } from '../drawBounds.ts';
import { placeLayer } from './media.ts';

type DrawLayer = Extract<RenderLayer, { kind: 'draw' }>;

type Resolved =
  | { kind: 'caption'; plugin: CaptionStyle; page: Caption | null; pageIndex: number; props: Record<string, unknown> }
  | { kind: 'element'; plugin: ElementPlugin; props: Record<string, unknown> };

function tryGet<T extends { id: string }>(reg: { get(id: string): T }, id: string): T | undefined {
  try { return reg.get(id); } catch { return undefined; }
}

/** Resolve the plugin and the page/props a draw layer renders with. */
export function resolveDrawLayer(e: WebGLCompositor, L: DrawLayer): Resolved | null {
  const R = e.registries;
  if (L.pluginKind === 'caption' || L.pluginKind === 'text') {
    const style = tryGet(R.captionStyles, L.pluginId);
    if (style) {
      const props = { ...style.defaults, ...L.props };
      if (L.pluginKind === 'caption') {
        const idx = typeof L.props.cueIndex === 'number' ? L.props.cueIndex : -1;
        return { kind: 'caption', plugin: style, page: (L.props.cue as Caption | null) ?? null, pageIndex: idx, props };
      }
      const dur = typeof L.props.duration === 'number' ? L.props.duration : 0;
      const page: Caption = { text: String(L.props.text ?? ''), startMs: 0, endMs: Math.round(dur * 1000), words: (L.props.words as Word[]) ?? [] };
      return { kind: 'caption', plugin: style, page, pageIndex: 0, props };
    }
    if (L.pluginKind === 'text') {
      const el = tryGet(R.elements, L.pluginId);
      if (el) return { kind: 'element', plugin: el, props: { ...el.defaults, ...L.props } };
    }
    e.warn(`caption style not registered: ${L.pluginId}`);
    return null;
  }
  const el = tryGet(R.elements, L.pluginId);
  if (el) return { kind: 'element', plugin: el, props: { ...el.defaults, ...L.props } };
  e.warn(`${L.pluginKind === 'scene' ? 'scene' : 'element'} not registered: ${L.pluginId}`);
  return null;
}

const CSS_FONT_SHORTHAND = /\d(px|pt|em|rem|%)\b/;
/** Font families a draw layer needs before drawing (CaptionStyle.fonts, props.fontFamily / props.font). */
export function drawLayerFonts(e: WebGLCompositor, L: DrawLayer): string[] {
  const out = new Set<string>();
  if (L.pluginKind === 'caption' || L.pluginKind === 'text') {
    const style = tryGet(e.registries.captionStyles, L.pluginId);
    for (const f of style?.fonts ?? []) if (typeof f === 'string' && f) out.add(f);
  }
  else {
    // Elements may list their fonts (duck-typed `fonts?: string[]`, as @s47/effects elements do).
    const el = tryGet(e.registries.elements, L.pluginId) as (ElementPlugin & { fonts?: unknown }) | undefined;
    if (Array.isArray(el?.fonts)) for (const f of el.fonts) if (typeof f === 'string' && f) out.add(f);
  }
  for (const k of ['fontFamily', 'font']) {
    const v = L.props[k];
    if (typeof v === 'string' && v && !CSS_FONT_SHORTHAND.test(v)) out.add(v);
  }
  return [...out];
}

/** A cached draw-layer render: the painted box (device px) held at the top-left of `tex`. */
export interface DrawEntry {
  /** Null when the plugin painted nothing. */
  tex: WebGLTexture | null;
  /** Texture storage size (box size rounded up to {@link TEX_BUCKET} for pool reuse). */
  texW: number; texH: number;
  /** Painted box in render px, [x0, y0, x1, y1). */
  box: [number, number, number, number];
}
/** Draw textures are allocated in multiples of this many px so moving boxes reuse pooled storage. */
export const TEX_BUCKET = 64;

export function renderDrawLayer(e: WebGLCompositor, L: DrawLayer, acc: Accum) {
  if (!(L.opacity > 0) || !(Math.abs(L.transform.scale) > 0)) return;
  const r = resolveDrawLayer(e, L);
  if (!r) return;
  if (r.kind === 'caption' && !r.page) return; // no active cue
  const hint = r.plugin as unknown as DrawCacheHint;
  const keyIn = {
    pluginKind: L.pluginKind, pluginId: L.pluginId, clipId: L.clipId, page: r.kind === 'caption' ? r.pageIndex : 0,
    localT: L.localT, fps: e.fps, bucket: hint.cacheBucket, width: e.width, height: e.height, props: L.props,
  };
  const key = drawKey(keyIn);
  let entry = e.drawCache.get(key);
  if (!entry) {
    const ctx = e.canvases.acquire(e.width, e.height, e.scaleX, e.scaleY);
    const tracker = trackBounds(ctx);
    tracker.reset();
    const seed = e.seedFor(L.clipId);
    const dctx = e.drawCtx(ctx, seed);
    try {
      if (r.kind === 'caption') r.plugin.draw(dctx, r.page!, L.localT, r.props);
      else r.plugin.draw(dctx, L.localT, r.props);
    } catch (err) {
      e.warn(`draw plugin ${L.pluginId} failed: ${errMsg(err)}`);
      e.canvases.release(ctx);
      return;
    }
    const box = hint.bounds === 'full' ? null : tracker.result(e.width, e.height);
    const [x0, y0, x1, y1] = box ?? [0, 0, e.width, e.height];
    const bw = x1 - x0, bh = y1 - y0;
    if (bw <= 0 || bh <= 0) entry = { tex: null, texW: 0, texH: 0, box: [0, 0, 0, 0] };
    else {
      const texW = Math.min(e.width, Math.ceil(bw / TEX_BUCKET) * TEX_BUCKET), texH = Math.min(e.height, Math.ceil(bh / TEX_BUCKET) * TEX_BUCKET);
      const tex = e.textures.acquire(texW, texH);
      uploadRegion(e.gl, tex, ctx.canvas as OffscreenCanvas, x0, y0, bw, bh);
      e.stats.uploads++;
      entry = { tex, texW, texH, box: [x0, y0, x1, y1] };
    }
    e.canvases.release(ctx);
    e.drawCache.set(key, entry, entry.texW * entry.texH * 4, drawGroup(keyIn));
  }
  if (!entry.tex) return;
  const g = e.graph;
  // The painted box is a sub-layer of the frame-sized layer: same transform, with the anchor
  // re-expressed in the sub-layer's own normalised coordinates, so it lands exactly where that
  // part of the full layer would.
  const [x0, y0, x1, y1] = entry.box;
  const bx = x0 / e.scaleX, by = y0 / e.scaleY, bw = (x1 - x0) / e.scaleX, bh = (y1 - y0) / e.scaleY;
  const t = L.transform;
  const sub = { ...t, anchorX: (t.anchorX * g.width - bx) / bw, anchorY: (t.anchorY * g.height - by) / bh };
  const geom = layerMatrix(sub, bw, bh, g.width, g.height, e.width, e.height);
  const crop = { x: 0, y: 0, w: (x1 - x0) / entry.texW, h: (y1 - y0) / entry.texH };
  placeLayer(e, { tex: entry.tex, srcW: entry.texW, srcH: entry.texH, crop, geom }, acc, {
    blend: blendMode(L.props.blend), opacity: Math.min(1, L.opacity), effects: L.effects, clipId: L.clipId, localT: L.localT, matte: null,
  });
}
