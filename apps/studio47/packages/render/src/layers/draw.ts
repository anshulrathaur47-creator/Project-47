// `draw` layers: CaptionStyle / text style / ElementPlugin → pooled 2D canvas → texture (cached).
import type { Caption, CaptionStyle, ElementPlugin, RenderLayer, Word } from '@s47/core';
import type { WebGLCompositor } from '../compositor.ts';
import { errMsg } from '../compositor.ts';
import { blendMode, type Accum } from '../engine.ts';
import { FULL_RECT, layerMatrix } from '../math.ts';
import { uploadSource } from '../gl/texturePool.ts';
import { drawKey, type DrawCacheHint } from '../text2d.ts';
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
  for (const k of ['fontFamily', 'font']) {
    const v = L.props[k];
    if (typeof v === 'string' && v && !CSS_FONT_SHORTHAND.test(v)) out.add(v);
  }
  return [...out];
}

export function renderDrawLayer(e: WebGLCompositor, L: DrawLayer, acc: Accum) {
  if (!(L.opacity > 0) || !(Math.abs(L.transform.scale) > 0)) return;
  const r = resolveDrawLayer(e, L);
  if (!r) return;
  if (r.kind === 'caption' && !r.page) return; // no active cue
  const hint = (r.plugin as unknown as DrawCacheHint).cacheBucket;
  const key = drawKey({
    pluginKind: L.pluginKind, pluginId: L.pluginId, clipId: L.clipId, page: r.kind === 'caption' ? r.pageIndex : 0,
    localT: L.localT, fps: e.fps, bucket: hint, width: e.width, height: e.height, props: L.props,
  });
  let tex = e.drawCache.get(key);
  if (!tex) {
    const ctx = e.canvases.acquire(e.width, e.height, e.scaleX, e.scaleY);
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
    tex = e.textures.acquire(e.width, e.height);
    uploadSource(e.gl, tex, ctx.canvas as OffscreenCanvas, { w: e.width, h: e.height }, false);
    e.stats.uploads++;
    e.canvases.release(ctx);
    e.drawCache.set(key, tex, e.width * e.height * 4);
  }
  const g = e.graph;
  const geom = layerMatrix(L.transform, g.width, g.height, g.width, g.height, e.width, e.height);
  placeLayer(e, { tex, srcW: e.width, srcH: e.height, crop: FULL_RECT, geom }, acc, {
    blend: blendMode(L.props.blend), opacity: Math.min(1, L.opacity), effects: L.effects, clipId: L.clipId, localT: L.localT, matte: null,
  });
}
