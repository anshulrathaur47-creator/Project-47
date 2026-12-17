// Text layout for caption styles: measuring with ctx.measureText, letter-spacing (Latin only, so
// Devanagari shaping is never broken), Latin-only case transforms, and greedy line wrapping of
// mixed Devanagari + Latin word runs with automatic shrink-to-fit.
import type { FontSpec } from './fonts.ts';
import { fontString } from './fonts.ts';
import { applyTransform, breakAtClusters, clusterCount, hasDevanagari, type TextTransform } from './script.ts';

export type Ctx2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** One word placed by `layoutWords`. Coordinates are relative to the block's top-left corner. */
export interface PlacedWord {
  /** Index into the input words. */
  i: number;
  /** Display text (transform applied). */
  text: string;
  /** CSS font string used to draw it. */
  font: string;
  /** Letter spacing (px) applied when drawing (0 for Devanagari). */
  spacing: number;
  x: number;
  /** Baseline y. */
  y: number;
  w: number;
  /** Line index. */
  line: number;
  /** Ascent/descent of the line box (px) for decorations. */
  ascent: number;
  descent: number;
}

export interface LayoutLine { y: number; x: number; w: number; words: PlacedWord[]; top: number; bottom: number }

export interface BlockLayout {
  words: PlacedWord[];
  lines: LayoutLine[];
  width: number;
  height: number;
  /** Font size actually used after shrink-to-fit (px). */
  size: number;
  /** Scale applied by shrink-to-fit (1 = none). */
  fit: number;
}

export interface LayoutOptions {
  font: FontSpec;
  /** Optional per-word font override (key words in a serif accent, etc.). */
  fontFor?: (i: number) => FontSpec | undefined;
  /** Size in px already scaled to the canvas. */
  size: number;
  maxWidth: number;
  maxLines?: number;
  /** Line height as a multiple of size. Default 1.18 (Devanagari lines get +12%). */
  lineHeight?: number;
  /** Letter spacing in em (Latin-only words). */
  letterSpacing?: number;
  transform?: TextTransform;
  align?: 'center' | 'left' | 'right';
  /** Gap between words as a multiple of the measured space width. Default 1. */
  wordGap?: number;
  /** Smallest shrink-to-fit factor. Default 0.62. */
  minFit?: number;
  /** Force a line break before these word indices. */
  breaksBefore?: ReadonlySet<number>;
}

const hasLetterSpacing = (ctx: Ctx2D): boolean => 'letterSpacing' in ctx;

/** Set letter spacing (px) when the context supports it. Returns whether it was applied. */
export function setSpacing(ctx: Ctx2D, px: number): boolean {
  if (!hasLetterSpacing(ctx)) return false;
  (ctx as Ctx2D & { letterSpacing: string }).letterSpacing = `${Math.round(px * 100) / 100}px`;
  return true;
}

/**
 * Measure a run of text with a font and letter spacing. When the context lacks `letterSpacing`
 * the spacing is emulated (n−1 gaps between clusters, never inside a Devanagari conjunct).
 */
export function measure(ctx: Ctx2D, text: string, font: string, spacing = 0): { w: number; ascent: number; descent: number } {
  ctx.font = font;
  const native = spacing !== 0 && setSpacing(ctx, spacing);
  if (!native) setSpacing(ctx, 0);
  const m = ctx.measureText(text);
  setSpacing(ctx, 0);
  let w = m.width;
  // Chromium includes the trailing letter-spacing in width; remove it so boxes stay centred.
  if (native) w -= spacing;
  else if (spacing !== 0) w += spacing * Math.max(0, clusterCount(text) - 1);
  const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '16');
  const ascent = Number.isFinite(m.fontBoundingBoxAscent) && m.fontBoundingBoxAscent > 0 ? m.fontBoundingBoxAscent : px * 0.92;
  const descent = Number.isFinite(m.fontBoundingBoxDescent) && m.fontBoundingBoxDescent > 0 ? m.fontBoundingBoxDescent : px * 0.28;
  return { w: Math.max(0, w), ascent, descent };
}

/**
 * Draw text at (x, baseline y) left-aligned with letter spacing. With native support the whole run
 * is drawn at once (shaping intact); otherwise clusters are drawn one by one.
 */
export function drawSpaced(ctx: Ctx2D, text: string, x: number, y: number, spacing: number, mode: 'fill' | 'stroke'): void {
  ctx.textAlign = 'left';
  if (spacing === 0 || hasDevanagari(text)) {
    setSpacing(ctx, 0);
    if (mode === 'fill') ctx.fillText(text, x, y); else ctx.strokeText(text, x, y);
    return;
  }
  if (setSpacing(ctx, spacing)) {
    if (mode === 'fill') ctx.fillText(text, x, y); else ctx.strokeText(text, x, y);
    setSpacing(ctx, 0);
    return;
  }
  let cx = x;
  for (const c of breakAtClusters(text, 1)) {
    if (mode === 'fill') ctx.fillText(c, cx, y); else ctx.strokeText(c, cx, y);
    cx += ctx.measureText(c).width + spacing;
  }
}

/**
 * Lay out words into centred (or left/right aligned) lines that fit `maxWidth`, shrinking the font
 * (down to `minFit`) when the words do not fit in `maxLines`. A single word wider than the line is
 * shrunk; if it still does not fit it is broken at cluster boundaries (never inside a conjunct).
 */
export function layoutWords(ctx: Ctx2D, words: readonly string[], o: LayoutOptions): BlockLayout {
  const maxLines = Math.max(1, o.maxLines ?? 2);
  const minFit = o.minFit ?? 0.62;
  let fit = 1;
  let res: BlockLayout | null = null;
  for (let iter = 0; iter < 8; iter++) {
    res = tryLayout(ctx, words, o, fit);
    if (res.lines.length <= maxLines && res.width <= o.maxWidth + 0.5) break;
    if (fit <= minFit) break;
    // shrink proportionally to the overflow, at least 6% per step
    const over = Math.max(res.lines.length / maxLines, res.width / o.maxWidth);
    fit = Math.max(minFit, Math.min(fit * 0.94, fit / Math.sqrt(over)));
  }
  return res!;
}

function tryLayout(ctx: Ctx2D, words: readonly string[], o: LayoutOptions, fit: number): BlockLayout {
  const size = o.size * fit;
  const lh = o.lineHeight ?? 1.18;
  const tr = o.transform ?? 'none';
  type M = { i: number; text: string; font: string; spacing: number; w: number; ascent: number; descent: number; deva: boolean };
  const ms: M[] = [];
  words.forEach((raw, i) => {
    const spec = o.fontFor?.(i) ?? o.font;
    const font = fontString(spec, size * ((spec.size || o.font.size) / o.font.size));
    const text = applyTransform(raw, tr, i === 0);
    const deva = hasDevanagari(text);
    const spacing = deva ? 0 : (o.letterSpacing ?? 0) * size;
    const m = measure(ctx, text, font, spacing);
    if (m.w > o.maxWidth && clusterCount(text) > 1 && fit <= (o.minFit ?? 0.62) + 1e-6) {
      // still too wide at minimum fit: break the token at cluster boundaries
      const per = Math.max(1, Math.floor((clusterCount(text) * o.maxWidth) / m.w));
      for (const piece of breakAtClusters(text, per)) {
        const pm = measure(ctx, piece, font, spacing);
        ms.push({ i, text: piece, font, spacing, w: pm.w, ascent: pm.ascent, descent: pm.descent, deva });
      }
      return;
    }
    ms.push({ i, text, font, spacing, w: m.w, ascent: m.ascent, descent: m.descent, deva });
  });
  ctx.font = fontString(o.font, size);
  // Display faces such as Bangers ship a very narrow space glyph, and Devanagari words set in a Latin
  // primary font get a cramped gap (Devanagari ink overhangs its advance): keep the gap at least
  // 0.26 em, 0.32 em when the block has Devanagari.
  const space = Math.max(measure(ctx, ' ', ctx.font).w, size * (ms.some((m) => m.deva) ? 0.32 : 0.26)) * (o.wordGap ?? 1);
  // greedy wrap
  const rows: M[][] = [];
  let row: M[] = [], rowW = 0;
  for (const m of ms) {
    const add = row.length ? space + m.w : m.w;
    const forced = o.breaksBefore?.has(m.i) && row.length > 0 && row[row.length - 1].i !== m.i;
    if (row.length && (forced || rowW + add > o.maxWidth)) { rows.push(row); row = []; rowW = 0; }
    rowW += row.length ? space + m.w : m.w;
    row.push(m);
  }
  if (row.length) rows.push(row);
  // balance two-line blocks: move words down while it makes lines more even (subtitle convention)
  if (rows.length === 2 && !o.breaksBefore?.size) balance(rows, space, o.maxWidth);
  const lines: LayoutLine[] = [];
  const placed: PlacedWord[] = [];
  let y = 0, width = 0;
  rows.forEach((r, li) => {
    const deva = r.some((m) => m.deva);
    const asc = Math.max(...r.map((m) => m.ascent));
    const desc = Math.max(...r.map((m) => m.descent));
    const lineH = size * lh * (deva ? 1.12 : 1);
    const w = r.reduce((s, m, k) => s + m.w + (k ? space : 0), 0);
    width = Math.max(width, w);
    const top = y;
    const base = y + (lineH - (asc + desc)) / 2 + asc;
    const line: LayoutLine = { y: base, x: 0, w, words: [], top, bottom: top + lineH };
    let x = 0;
    for (const m of r) {
      const p: PlacedWord = { i: m.i, text: m.text, font: m.font, spacing: m.spacing, x, y: base, w: m.w, line: li, ascent: asc, descent: desc };
      line.words.push(p); placed.push(p);
      x += m.w + space;
    }
    lines.push(line);
    y += lineH;
  });
  const align = o.align ?? 'center';
  for (const l of lines) {
    const off = align === 'center' ? (width - l.w) / 2 : align === 'right' ? width - l.w : 0;
    l.x = off;
    for (const p of l.words) p.x += off;
  }
  return { words: placed, lines, width, height: y, size, fit };
}

function balance<T extends { w: number }>(rows: T[][], space: number, maxW: number): void {
  const width = (r: T[]) => r.reduce((s, m, k) => s + m.w + (k ? space : 0), 0);
  for (let k = 0; k < 6; k++) {
    const [a, b] = rows;
    if (a.length < 2) return;
    const moved = a[a.length - 1];
    const na = width(a.slice(0, -1)), nb = width([moved, ...b]);
    if (nb > maxW) return;
    if (Math.max(na, nb) < Math.max(width(a), width(b))) { a.pop(); b.unshift(moved); } else return;
  }
}

/** Width of a single string with a style's font (convenience for decorations). */
export function textWidth(ctx: Ctx2D, text: string, font: FontSpec, size: number, spacingEm = 0): number {
  return measure(ctx, text, fontString(font, size), hasDevanagari(text) ? 0 : spacingEm * size).w;
}
