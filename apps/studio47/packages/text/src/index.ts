// @s47/text: caption engine, text layout, CaptionStyles + TextClip styles, lyric aligner,
// SRT/VTT/LRC, Urdu⇄Devanagari transliteration and the keyword→sign dictionary.
// No side effects on import: call registerAll(registries) at boot.
import type { CaptionClip, CaptionStyle, Registries, SfxCue, Word } from '@s47/core';
import { captionStyles } from './styles/captionStyles.ts';
import { textStyles } from './styles/textStyles.ts';

export * from './script.ts';
export * from './fonts.ts';
export * from './layout.ts';
export * from './captionEngine.ts';
export * from './signs.ts';
export * from './stickers.ts';
export * from './align/skeleton.ts';
export * from './align/lyricAlign.ts';
export * from './align/urduTranslit.ts';
export * from './align/romanize.ts';
export * from './formats/srt.ts';
export * from './formats/vtt.ts';
export * from './formats/lrc.ts';
export { formatClock, parseClock } from './formats/time.ts';
export {
  defineStyle, drawCaption, prepareScene, captionBox, paginateFor, paintText, S as schemaField,
  type StyleSpec, type StyleColors, type Scene, type WordPaint, type Reveal, type WordAnim, type PageAnim,
} from './render/engine.ts';
export * as paint from './render/paint.ts';
export { CAPTION_STYLE_SPECS } from './styles/captionStyles.ts';

/** Ids of the v1 caption styles (BRIEF §1.9), in table order. */
export const CAPTION_STYLE_IDS = [
  'lyric-devanagari', 'halo-cut', 'bold-bounce', 'chaos-stack', 'minimal-mono', 'stacked-lowercase', 'dual-subs', 'highlighter',
  'terminal', 'comic-panel', 'paper-cut', 'sticker-pop', 'news-desk', 'editorial-cards', 'neon-marquee', 'glass-ribbon', 'glow-cutout',
  'swiss-poster', 'grid-stage', 'depth-type', 'doc-real', 'cinematic-phone', 'clean',
] as const;
/** Ids of the TextClip styles (pluginKind 'text'). */
export const TEXT_STYLE_IDS = ['title-bold', 'title-serif', 'lower-third', 'handle-watermark', 'sticker-emoji'] as const;

let cached: CaptionStyle[] | null = null;
/** All styles this package provides (caption styles first, then text styles). Built once. */
export function allStyles(): CaptionStyle[] {
  return (cached ??= [...captionStyles(), ...textStyles()]);
}
/** Look up one of this package's styles without a registry. */
export function getStyle(id: string): CaptionStyle | undefined { return allStyles().find((s) => s.id === id); }

/** Register every caption style and text style into `reg.captionStyles`. */
export function registerAll(reg: Registries): void {
  for (const s of allStyles()) reg.captionStyles.register(s);
}

/**
 * `TemplateApi.paginate` implementation: paginate words with a registered style (falls back to
 * this package's styles, then `lyric-devanagari`).
 */
export function makePaginate(reg?: Registries): (styleId: string, words: Word[]) => ReturnType<CaptionStyle['paginate']> {
  return (styleId, words) => {
    let style: CaptionStyle | undefined;
    try { style = reg?.captionStyles.get(styleId); } catch { style = undefined; }
    style ??= getStyle(styleId) ?? getStyle('lyric-devanagari')!;
    return style.paginate(words, {});
  };
}

/**
 * SFX cues of a caption clip in TIMELINE seconds (style cues are clip-local; this adds clip.start
 * and drops cues outside the clip). Use it from the app's CueCollector.
 */
export function captionClipCues(clip: CaptionClip, style: CaptionStyle): SfxCue[] {
  if (!style.cues) return [];
  const out: SfxCue[] = [];
  for (const page of clip.cues) for (const q of style.cues(page)) {
    if (q.t < 0 || q.t > clip.duration) continue;
    out.push({ ...q, t: Math.round((clip.start + q.t) * 1000) / 1000 });
  }
  return out;
}
