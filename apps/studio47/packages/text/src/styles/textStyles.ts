// TextClip styles (pluginKind 'text' with styleId). They live in the captionStyles registry, because
// the compositor resolves text clips there: the whole clip text is one "page" spanning the clip.
import type { Caption, CaptionStyle, DrawCtx, Sec, Word } from '@s47/core';
import { clamp } from '@s47/core';
import { brand } from '@s47/assets';
import { safeArea, unitScale } from '../captionEngine.ts';
import { requestFonts } from '../fonts.ts';
import { drawSticker } from '../stickers.ts';
import { defineStyle, num, S, springIn, str, type Props, type StyleSpec, type StyleColors } from '../render/engine.ts';
import { fillBox, rgba } from '../render/paint.ts';

const single = { minWords: 1, maxWords: 64, maxChars: 400, pauseBreak: 99, breakOnPunct: false } as const;

const titleBold: StyleSpec = {
  id: 'title-bold', name: 'Title Bold', tags: ['title', 'text'],
  fonts: ['Montserrat', 'Noto Sans Devanagari'],
  font: { family: 'Montserrat', weight: 900, size: 110 },
  transform: 'upper', letterSpacing: -0.015, lineHeight: 1.02, maxLines: 4, widthFrac: 0.9,
  schema: { shadow: S.num('Shadow blur', 24, 0, 80, 1) },
  paginate: single, reveal: 'page', wordAnim: 'spring', animDur: 0.25, stagger: 0.07, colorActive: false, exitFade: 0.15,
};

const titleSerif: StyleSpec = {
  id: 'title-serif', name: 'Title Serif', tags: ['title', 'text', 'elegant'],
  fonts: ['Fraunces', 'Noto Serif Devanagari'],
  font: { family: 'Fraunces', weight: 700, size: 96, deva: 'Noto Serif Devanagari' },
  letterSpacing: -0.01, lineHeight: 1.1, maxLines: 4, widthFrac: 0.88,
  schema: { shadow: S.num('Shadow blur', 18, 0, 80, 1) },
  paginate: single, reveal: 'page', wordAnim: 'fadeRise', animDur: 0.5, stagger: 0.09, colorActive: false, exitFade: 0.3,
};

/** Lower third: first text line is the name (bold, on an accent bar), the rest is a smaller subtitle. */
const lowerThird: StyleSpec = {
  id: 'lower-third', name: 'Lower Third', tags: ['lower-third', 'name', 'text'],
  fonts: ['Inter Tight', 'Inter', 'Noto Sans Devanagari'],
  font: { family: 'Inter Tight', weight: 800, size: 56 },
  wordFont: (_i, _k, line, p) => (line > 0 ? { family: 'Inter', weight: 500, size: num(p, 'size', 56) * 0.6 } : undefined),
  lineHeight: 1.2, maxLines: 3, pad: [40, 20], anchor: 'left', align: 'left', widthFrac: 0.8,
  schema: { accent: S.color('Accent bar', '#FFD23F'), panel: S.color('Panel', '#0B0B0F'), panelOpacity: S.num('Panel opacity', 0.78, 0, 1, 0.05) },
  paginate: single, reveal: 'page', wordAnim: 'slide', animDur: 0.35, stagger: 0.03, colorActive: false, exitFade: 0.25,
  background(sc) {
    const { ctx, box, s } = sc;
    const p = clamp(sc.pt / 0.35, 0, 1);
    const e = 1 - Math.pow(1 - p, 3);
    const w = box.w * e;
    fillBox(ctx, box.x, box.y, w, box.h, 10 * s, rgba(str(sc.props, 'panel', '#0B0B0F'), num(sc.props, 'panelOpacity', 0.78)), { blur: 24 * s, color: 'rgba(0,0,0,0.35)', dy: 8 * s });
    ctx.fillStyle = str(sc.props, 'accent', '#FFD23F');
    ctx.fillRect(box.x, box.y, 10 * s, box.h * Math.min(1, e * 1.4));
    ctx.save();
    ctx.beginPath(); ctx.rect(box.x, box.y - 2, Math.max(1, w), box.h + 4); ctx.clip();
  },
  foreground(sc) { sc.ctx.restore(); },
};

/** Small @handle pill (house style: on every export). Empty text uses the brand handle. */
const handleWatermark: StyleSpec = {
  id: 'handle-watermark', name: 'Handle Watermark', tags: ['handle', 'watermark', 'brand'],
  fonts: ['Inter Tight', 'Noto Sans Devanagari'],
  font: { family: 'Inter Tight', weight: 700, size: 30 },
  lineHeight: 1.2, maxLines: 1, pad: [22, 10], anchor: 'right', widthFrac: 0.6,
  schema: {
    // A watermark stays put: never jump away from a face like captions do.
    faceDodge: S.bool('Move away from face', false),
    pill: S.color('Pill', '#000000'), pillOpacity: S.num('Pill opacity', 0.35, 0, 1, 0.05), opacity: S.num('Opacity', brand.watermark.opacity, 0.1, 1, 0.05) },
  paginate: single, reveal: 'page', wordAnim: 'none', colorActive: false, exitFade: 0,
  background(sc) {
    const { ctx, box, s } = sc;
    ctx.globalAlpha *= num(sc.props, 'opacity', brand.watermark.opacity);
    fillBox(ctx, box.x, box.y, box.w, box.h, box.h / 2, rgba(str(sc.props, 'pill', '#000000'), num(sc.props, 'pillOpacity', 0.35)));
    ctx.lineWidth = Math.max(1, 1.5 * s); ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  },
  cacheBucket: Infinity,
};

const TEXT_STYLE_SPECS: readonly [StyleSpec, StyleColors][] = [
  [titleBold, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFD23F', strokeColor: '#0B0B0F', strokeWidth: 8, y: 40 }],
  [titleSerif, { color: '#FFF8EC', activeColor: '#FFF8EC', keyColor: '#FFD23F', y: 38 }],
  [lowerThird, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFD23F', y: 66 }],
  [handleWatermark, { color: '#FFFFFF', activeColor: '#FFFFFF', keyColor: '#FFFFFF', y: 13.5 }],
];

/** Sticker / emoji text clip: `props.sticker` (sign id or emoji) or the clip text, popping in with a spring. */
function stickerEmoji(): CaptionStyle {
  const properties = {
    sticker: S.text('Sticker id or emoji', 'heart'),
    x: S.num('X (%)', 50, 5, 95, 0.5), y: S.num('Y (%)', 40, 5, 95, 0.5),
    size: S.num('Size (px @1080)', 220, 40, 600, 1), rotate: S.num('Rotation (deg)', -6, -45, 45, 1),
    wobble: S.bool('Idle wobble', true),
  };
  const defaults: Props = {};
  for (const [k, v] of Object.entries(properties)) defaults[k] = v.default;
  return {
    id: 'sticker-emoji', name: 'Sticker / Emoji', tags: ['sticker', 'emoji', 'text'], fonts: [], defaults,
    schema: { type: 'object', title: 'Sticker / Emoji', properties },
    paginate(words: Word[]): Caption[] {
      if (!words.length) return [];
      return [{ text: words.map((w) => w.w).join(' '), startMs: Math.round(words[0].t * 1000), endMs: Math.round(words[words.length - 1].e * 1000), words }];
    },
    draw(c: DrawCtx, page: Caption, localT: Sec, props: Props) {
      const p = { ...defaults, ...props };
      const ctx = c.ctx2d;
      const s = unitScale(c.width, c.height);
      const id = (str(p, 'sticker', '') || page.text || 'heart').trim();
      const size = num(p, 'size', 220) * s;
      const safe = safeArea(c.width, c.height);
      const x = clamp((num(p, 'x', 50) / 100) * c.width, safe.left + size / 2, safe.right - size / 2);
      const y = clamp((num(p, 'y', 40) / 100) * c.height, safe.top + size / 2, safe.bottom - size / 2);
      const t = localT - page.startMs / 1000;
      const left = page.endMs / 1000 - localT;
      const k = springIn(t, 300, 11) * clamp(left / 0.15, 0, 1);
      if (k <= 0) return;
      const wob = p.wobble === false ? 0 : Math.sin(t * 2.6) * 0.05;
      ctx.save();
      ctx.translate(x, y); ctx.rotate((num(p, 'rotate', -6) * Math.PI) / 180 + wob); ctx.scale(k, k);
      drawSticker(ctx, id, 0, 0, size, { t });
      ctx.restore();
    },
    cues(page: Caption) { return [{ t: page.startMs / 1000, sfxId: 'pop', gain: 0.35 }]; },
  };
}

/** Build the TextClip styles. */
export function textStyles(): CaptionStyle[] {
  const out: CaptionStyle[] = TEXT_STYLE_SPECS.map(([spec, colors]) => defineStyle(spec, colors));
  const wm = out.find((s) => s.id === 'handle-watermark')!;
  const drawWm = wm.draw.bind(wm);
  wm.draw = (c, page, t, props) => {
    requestFonts(c, wm.fonts);
    drawWm(c, page.text.trim() ? page : { ...page, text: brand.handle, words: [] }, t, props);
  };
  out.push(stickerEmoji());
  return out;
}
