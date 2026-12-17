// Generic caption renderer. Every CaptionStyle is a `StyleSpec` (data + small paint hooks) run by
// this engine: layout → placement (safe zone, face dodge) → page enter/exit → per-word reveal,
// colour, scale, karaoke fill and decorations → sign stickers → foreground extras.
import type { Caption, CaptionStyle, DrawCtx, JSONSchema, Sec, SfxCue, Word } from '@s47/core';
import { clamp, interpolate, springClosedForm, Easings, hashString } from '@s47/core';
import {
  activeIndex, isKeyWord, lineBreaksOf, pageWords, paginateWords, placeBlock, safeArea, unitScale, wordStates,
  type PageWord, type PaginateOptions, type Placement, type WordState,
} from '../captionEngine.ts';
import { DEVA_FALLBACK, fontString, requestFonts, type FontSpec } from '../fonts.ts';
import { drawSpaced, layoutWords, type BlockLayout, type Ctx2D, type PlacedWord } from '../layout.ts';
import { clusters, type TextTransform } from '../script.ts';
import { findSign } from '../signs.ts';
import { drawSticker } from '../stickers.ts';
import { rgba } from './paint.ts';

export type Props = Record<string, unknown>;

// ------------------------------------------------------------------ prop readers
export const num = (p: Props, k: string, d: number): number => { const v = p[k]; return typeof v === 'number' && Number.isFinite(v) ? v : d; };
export const str = (p: Props, k: string, d: string): string => { const v = p[k]; return typeof v === 'string' && v !== '' ? v : d; };
export const bool = (p: Props, k: string, d: boolean): boolean => { const v = p[k]; return typeof v === 'boolean' ? v : d; };

// ------------------------------------------------------------------ schema helpers
/** JSON-schema builders for the inspector auto-form. */
export const S = {
  color: (title: string, def: string): JSONSchema => ({ type: 'string', format: 'color', title, default: def }),
  font: (title: string, def: string): JSONSchema => ({ type: 'string', format: 'font', title, default: def }),
  num: (title: string, def: number, minimum: number, maximum: number, step = 1): JSONSchema => ({ type: 'number', title, default: def, minimum, maximum, step }),
  int: (title: string, def: number, minimum: number, maximum: number): JSONSchema => ({ type: 'integer', title, default: def, minimum, maximum, step: 1 }),
  bool: (title: string, def: boolean): JSONSchema => ({ type: 'boolean', title, default: def }),
  text: (title: string, def: string, multiline = false): JSONSchema => ({ type: 'string', title, default: def, ...(multiline ? { format: 'textarea' } : {}) }),
  pick: (title: string, def: string, options: string[]): JSONSchema => ({ type: 'string', title, default: def, enum: options }),
};

// ------------------------------------------------------------------ spec
export type Reveal = 'page' | 'word' | 'upcoming' | 'type';
export type WordAnim = 'none' | 'fade' | 'pop' | 'overshoot' | 'spring' | 'bounce' | 'maskUp' | 'blurIn' | 'fadeRise' | 'land' | 'slide';
export type PageAnim = 'none' | 'fade' | 'pop' | 'slideUp' | 'slideLeft' | 'rise' | 'punch';

/** Everything a style's paint hooks can read for the current frame. */
export interface Scene {
  c: DrawCtx;
  ctx: Ctx2D;
  W: number; H: number;
  /** Unit scale (1 at 1080 px short side). */
  s: number;
  /** Clip-local time. */
  t: Sec;
  /** Seconds since the page started. */
  pt: Sec;
  /** Seconds until the page ends. */
  left: Sec;
  page: Caption;
  words: Word[];
  states: WordState[];
  keys: boolean[];
  signs: (string | undefined)[];
  active: number;
  layout: BlockLayout;
  /** Block box (text + padding) in canvas px. */
  box: Placement;
  /** Text origin: top-left of the laid-out text. */
  ox: number; oy: number;
  padX: number; padY: number;
  props: Props;
  spec: StyleSpec;
  seed: number;
  /** Page index from the caption clip (cueIndex) or 0. */
  pageIndex: number;
  /** Font size used (px, after fit). */
  size: number;
  font: FontSpec;
  /** Colours resolved from props. */
  color: string; activeColor: string; keyColor: string;
  /** The canvas transform before the style drew anything (project px → canvas px). */
  base: DOMMatrix | null;
}

/** Run `fn` in frame space (undoing page scale/rotation/slide), clipped to the caption-safe area. */
export function inFrame(sc: Scene, fn: () => void, clipToSafe = true): void {
  const { ctx } = sc;
  ctx.save();
  if (sc.base) ctx.setTransform(sc.base);
  if (clipToSafe) { const sa = safeArea(sc.W, sc.H); ctx.beginPath(); ctx.rect(sa.left - (60 * sc.W) / 1080, sa.top, sa.right - sa.left + (60 * sc.W) / 1080, sa.bottom - sa.top); ctx.clip(); }
  fn();
  ctx.restore();
}

export interface WordPaint {
  pw: PlacedWord;
  st: WordState;
  key: boolean;
  /** Visible alpha (0..1) after reveal. */
  alpha: number;
  /** Fill colour chosen by the engine. */
  fill: string;
  /** Absolute baseline position. */
  x: number; y: number;
}

export interface StyleSpec {
  id: string;
  name: string;
  tags: string[];
  /** Families used (must exist in @s47/assets). */
  fonts: string[];
  /** Default text font (family/weight/size at 1080 px). Props `font`, `weight`, `size` override. */
  font: FontSpec;
  /** Font for key words (serif accent etc.). */
  keyFont?: (p: Props) => FontSpec | undefined;
  /** Per-word font override (index, key flag, line number from explicit newlines). */
  wordFont?: (i: number, key: boolean, line: number, p: Props) => FontSpec | undefined;
  /** Block anchor: centred in the safe area (default), at its left edge, or its right edge. */
  anchor?: 'center' | 'left' | 'right';
  /** One word per line (stacked). */
  stack?: boolean;
  /** Pixels (at 1080x1920) reserved above the bottom safe line (news ticker etc.). */
  reserveBottom?: number;
  /** Paint outside the block (px @1080: card shadows, glow, tilt) that must stay inside the safe area. */
  bleed?: number;
  /** Stagger (s) between words for reveal 'page'. */
  stagger?: number;
  /** Extra scale of the whole block at this frame (beat pulse, snap zoom). */
  pageScale?(sc: Scene): number;
  /** Rotation (radians) of the whole block. */
  pageRot?(sc: Scene): number;
  /** Rotation (radians) of one word. */
  wordRot?(sc: Scene, i: number): number;
  /** Override the vertical position (0..1) for this page (bold-bounce band). */
  pageY?(page: Caption, props: Props, seed: number): number;
  transform?: TextTransform;
  letterSpacing?: number;
  lineHeight?: number;
  maxLines?: number;
  /** Max block width as a fraction of the safe width. Default 0.9. */
  widthFrac?: number;
  align?: 'center' | 'left';
  /** Padding around the text block (px at 1080). */
  pad?: [number, number];
  /** Extra inspector props (merged with the common ones). */
  schema: Record<string, JSONSchema>;
  /** Pagination defaults (props `wordsPerPage`, `maxCps` override). */
  paginate: PaginateOptions;
  reveal: Reveal;
  wordAnim: WordAnim;
  /** Duration of the word animation (s). */
  animDur?: number;
  pageAnim?: PageAnim;
  pageAnimDur?: number;
  /** Fade the page out over this many seconds before it ends. Default 0.08; 0 = hard cut. */
  exitFade?: number;
  /** Active word scale (1 = none). Prop `activeScale` overrides. */
  activeScale?: number;
  /** Colour the active word with `activeColor`. Default true. */
  colorActive?: boolean;
  /** Karaoke: sweep `activeColor` across words as they are spoken. */
  karaoke?: boolean;
  /** Keep spoken words in `activeColor` (karaoke look) instead of reverting to `color`. */
  keepSpoken?: boolean;
  /** Treat sign-dictionary hits as key words. */
  signsAreKeys?: boolean;
  /** Draw sign stickers above words that hit the dictionary (prop `stickers` toggles). */
  stickers?: boolean;
  /** Paint behind the whole block. */
  background?(sc: Scene): void;
  /** Paint behind one word (marker, chip...). */
  wordBehind?(sc: Scene, w: WordPaint): void;
  /** Paint over one word (strike, underline...). */
  wordFront?(sc: Scene, w: WordPaint): void;
  /** Custom word text paint (replaces the engine's stroke/fill). */
  paintWord?(sc: Scene, w: WordPaint, draw: (mode: 'fill' | 'stroke') => void): void;
  /** Paint over everything. */
  foreground?(sc: Scene): void;
  /** Extra SFX cues for a page (clip-local seconds). */
  cues?(page: Caption, props: Props): SfxCue[];
  /** Draw-cache hint for the compositor (seconds per bucket). */
  cacheBucket?: number;
}

/** Common props every style understands (defaults come from the spec). */
function commonSchema(spec: StyleSpec, d: { color: string; activeColor: string; keyColor: string; strokeColor: string; strokeWidth: number; y: number }): Record<string, JSONSchema> {
  return {
    font: S.font('Font', spec.font.family),
    size: S.num('Size (px @1080)', spec.font.size, 16, 420, 1),
    weight: S.num('Weight', spec.font.weight, 100, 1000, 100),
    color: S.color('Text colour', d.color),
    activeColor: S.color('Active word', d.activeColor),
    keyColor: S.color('Key word', d.keyColor),
    strokeColor: S.color('Outline colour', d.strokeColor),
    strokeWidth: S.num('Outline (px)', d.strokeWidth, 0, 24, 0.5),
    y: S.num('Position Y (%)', d.y, 5, 95, 0.5),
    faceDodge: S.bool('Move away from face', true),
    wordsPerPage: S.int('Words per page', spec.paginate.maxWords ?? 3, 1, 12),
    activeScale: S.num('Active word scale', spec.activeScale ?? 1, 1, 1.5, 0.01),
    stickers: S.bool('Sign stickers', !!spec.stickers),
  };
}

export interface StyleColors { color: string; activeColor: string; keyColor: string; strokeColor?: string; strokeWidth?: number; y: number }

/**
 * Build a CaptionStyle from a spec. `colors` are the default colours/position from the BRIEF table;
 * the inspector schema = common props + `spec.schema`; `defaults` are read from the schema.
 */
export function defineStyle(spec: StyleSpec, colors: StyleColors): CaptionStyle & { cacheBucket?: number; spec: StyleSpec } {
  const d = { strokeColor: '#000000', strokeWidth: 0, ...colors };
  const properties = { ...commonSchema(spec, d), ...spec.schema };
  const schema: JSONSchema = { type: 'object', title: spec.name, properties };
  const defaults: Props = {};
  for (const [k, v] of Object.entries(properties)) if (v.default !== undefined) defaults[k] = v.default;
  const style: CaptionStyle & { cacheBucket?: number; spec: StyleSpec } = {
    id: spec.id, name: spec.name, tags: spec.tags, fonts: spec.fonts, defaults, schema, spec,
    paginate(words, opts) { return paginateFor(spec, words as PageWord[], { ...defaults, ...opts }); },
    draw(c, page, localT, props) { drawCaption(spec, c, page, localT, { ...defaults, ...props }); },
    cues(page) { return cuesFor(spec, page, defaults); },
  };
  if (spec.cacheBucket !== undefined) style.cacheBucket = spec.cacheBucket;
  return style;
}

const PAGINATE_KEYS = ['minWords', 'maxWords', 'maxChars', 'charsPerLine', 'maxLines', 'maxCps', 'pauseBreak', 'breakOnPunct', 'byLine', 'minDuration', 'combineGap', 'tail', 'maxLag'] as const;

/** Paginate with the spec defaults, overridden by `wordsPerPage`/`maxCps` props or raw PaginateOptions. */
export function paginateFor(spec: StyleSpec, words: readonly PageWord[], opts: Props): Caption[] {
  const o: PaginateOptions = { ...spec.paginate };
  for (const k of PAGINATE_KEYS) if (opts[k] !== undefined) (o as Record<string, unknown>)[k] = opts[k];
  if (typeof opts.wordsPerPage === 'number' && opts.wordsPerPage !== spec.paginate.maxWords) {
    o.maxWords = Math.max(1, Math.round(opts.wordsPerPage));
    o.minWords = Math.min(o.minWords ?? 1, o.maxWords);
  }
  return paginateWords(words, o);
}

function cuesFor(spec: StyleSpec, page: Caption, defaults: Props): SfxCue[] {
  return spec.cues ? spec.cues(page, defaults) : [];
}

// ------------------------------------------------------------------ easing helpers
/** 0→1 spring (core closed form) at time `t` with a punchy config. */
export const springIn = (t: Sec, stiffness = 320, damping = 14, mass = 1): number => (t <= 0 ? 0 : springClosedForm(t, { stiffness, damping, mass }));
/** Ease-out progress of `t` over `dur`. */
export const easeOut = (t: Sec, dur: Sec): number => Easings.easeOut(clamp(t / Math.max(1e-3, dur), 0, 1));

/** Word reveal animation → { alpha, dx, dy, scale, blur, clipUp } at time since word start. */
function wordAnimState(anim: WordAnim, since: Sec, dur: Sec, s: number, size: number): { a: number; dx: number; dy: number; k: number; blur: number; mask: number; rot: number } {
  const r = { a: 1, dx: 0, dy: 0, k: 1, blur: 0, mask: 0, rot: 0 };
  if (since < 0) return { ...r, a: 0 };
  const p = clamp(since / Math.max(1e-3, dur), 0, 1);
  switch (anim) {
    case 'none': break;
    case 'fade': r.a = Easings.easeOut(p); break;
    case 'pop': r.k = interpolate(since, [0, dur * 0.6, dur], [0.4, 1.12, 1], { easing: Easings.easeOut, extrapolateRight: 'clamp' }); r.a = clamp(p * 3, 0, 1); break;
    case 'overshoot': r.k = interpolate(since, [0, 0.11, 0.18], [0, 1.15, 1], { easing: Easings.easeOut, extrapolateRight: 'clamp' }); r.a = clamp(since / 0.04, 0, 1); break;
    case 'spring': r.k = springIn(since, 380, 18); r.a = clamp(p * 4, 0, 1); break;
    case 'bounce': r.k = 0.3 + 0.7 * springIn(since, 260, 9); r.dy = (1 - springIn(since, 260, 9)) * -size * 0.5; r.a = clamp(p * 4, 0, 1); break;
    case 'maskUp': { const e = Easings.easeOut(p); r.mask = 1 - e; break; }
    case 'blurIn': r.a = Easings.easeOut(p); r.blur = (1 - Easings.easeOut(p)) * 14 * s; r.k = 1.08 - 0.08 * Easings.easeOut(p); break;
    case 'fadeRise': r.a = Easings.easeOut(p); r.dy = (1 - Easings.easeOut(p)) * size * 0.35; break;
    case 'land': { const sp = springIn(since, 300, 16); r.dy = (1 - sp) * -size * 0.9; r.rot = (1 - sp) * -0.12; r.a = clamp(p * 3, 0, 1); r.k = 1 + (1 - sp) * 0.25; break; }
    case 'slide': r.a = Easings.easeOut(p); r.dx = (1 - Easings.easeOut(p)) * -size * 0.6; break;
  }
  return r;
}

// ------------------------------------------------------------------ main draw
/**
 * Resolve layout, placement and word states for a page at `localT` without drawing anything.
 * Returns null when the page has no words.
 */
export function prepareScene(spec: StyleSpec, c: DrawCtx, page: Caption, localT: Sec, props: Props): Scene | null {
  const ctx = c.ctx2d as Ctx2D;
  const W = c.width, H = c.height, s = unitScale(W, H);
  const words = pageWords(page);
  if (!words.length) return null;
  const keyWords = Array.isArray(props.keyWords) ? (props.keyWords as string[]) : undefined;
  const stickersOn = bool(props, 'stickers', !!spec.stickers);
  const signs = words.map((w) => w.sign ?? (stickersOn || spec.signsAreKeys ? findSign(w.w)?.id : undefined));
  const keys = words.map((w, k) => isKeyWord(w, keyWords, false) || (!!spec.signsAreKeys && !!signs[k]));
  const states = wordStates(words, localT);
  const active = activeIndex(words, localT);

  const family = str(props, 'font', spec.font.family);
  const font: FontSpec = { ...spec.font, family, weight: num(props, 'weight', spec.font.weight), size: num(props, 'size', spec.font.size) };
  const size = font.size * s;
  const keyFont = spec.keyFont?.(props);
  const breaks = lineBreaksOf(page);
  const lineOf = (i: number) => { let l = 0; for (const b of breaks) if (b <= i) l++; return l; };
  const fontFor = (spec.wordFont || keyFont)
    ? (i: number) => spec.wordFont?.(i, keys[i], lineOf(i), props) ?? (keys[i] ? keyFont : undefined)
    : undefined;
  const padX = (spec.pad?.[0] ?? 0) * s, padY = (spec.pad?.[1] ?? 0) * s;
  const safe = safeArea(W, H);
  const stackBreaks = spec.stack ? new Set(words.map((_, i) => i).filter((i) => i > 0)) : breaks;
  const layout = layoutWords(ctx, words.map((w) => w.w), {
    font, size, fontFor,
    maxWidth: safe.width * num(props, 'widthFrac', spec.widthFrac ?? 0.9) - 2 * padX,
    maxLines: spec.stack ? words.length : num(props, 'maxLines', spec.maxLines ?? 2),
    lineHeight: spec.lineHeight, letterSpacing: spec.letterSpacing, transform: spec.transform, align: spec.align,
    breaksBefore: stackBreaks,
  });
  const bw = layout.width + 2 * padX, bh = layout.height + 2 * padY;
  const seed = hashString(`${spec.id}:${page.startMs}:${page.text}`, (c.seed ?? 0) >>> 0);
  const anchor = spec.anchor ?? 'center';
  const yFrac = spec.pageY ? spec.pageY(page, props, seed) : num(props, 'y', 74) / 100;
  const reserve = ((spec.reserveBottom ?? 0) * H) / 1920;
  const shadowPx = num(props, 'shadow', 0) * s, strokePx = num(props, 'strokeWidth', 0) * s;
  const bleed = Math.max((spec.bleed ?? 0) * s, shadowPx * 1.3 + strokePx, strokePx * 1.2) + 4 * s + layout.size * 0.06;
  const box = placeBlock(W, H, bw, bh, {
    y: yFrac, altY: typeof props.altY === 'number' ? (props.altY as number) / 100 : undefined,
    face: c.faceBox, dodge: bool(props, 'faceDodge', true), reserveBottom: reserve, bleed,
    cx: anchor === 'left' ? safe.left + bw / 2 : anchor === 'right' ? safe.right - bw / 2 : undefined,
  });
  const ox = box.x + padX;
  const oy = box.y + padY;
  const pageIndex = typeof props.cueIndex === 'number' ? (props.cueIndex as number) : 0;
  return {
    c, ctx, W, H, s, t: localT, pt: localT - page.startMs / 1000, left: page.endMs / 1000 - localT, page, words, states, keys, signs, active,
    layout, box, ox, oy, padX, padY, props, spec, seed, pageIndex, size: layout.size, font,
    color: str(props, 'color', '#FFFFFF'), activeColor: str(props, 'activeColor', '#FFD23F'), keyColor: str(props, 'keyColor', '#FFD23F'),
    base: typeof ctx.getTransform === 'function' ? ctx.getTransform() : null,
  };
}

/**
 * Caption block box (canvas px) a style would draw for a page at `localT`: used by tests, the
 * inspector's safe-zone overlay and by templates that need to avoid the caption.
 */
export function captionBox(spec: StyleSpec, c: DrawCtx, page: Caption, localT: Sec, props: Props): Placement | null {
  return prepareScene(spec, c, page, localT, props)?.box ?? null;
}

/**
 * Draw one caption page with a spec. `localT` is clip-local time; word timings in `page.words` are
 * clip-local too (as produced by `paginateWords`).
 */
export function drawCaption(spec: StyleSpec, c: DrawCtx, page: Caption, localT: Sec, props: Props): void {
  const ctx = c.ctx2d as Ctx2D;
  if (!ctx || !page) return;
  requestFonts(c, spec.fonts);
  const userFont = props.font;
  if (typeof userFont === 'string' && userFont && !spec.fonts.includes(userFont)) requestFonts(c, [userFont]);
  const sc = prepareScene(spec, c, page, localT, props);
  if (!sc) return;
  const { box, s, W, pt, left } = sc;
  const stickersOn = bool(props, 'stickers', !!spec.stickers);
  ctx.save();
  // page enter / exit
  const exit = spec.exitFade ?? 0.08;
  let alpha = exit > 0 ? clamp(left / exit, 0, 1) : 1;
  const pad = spec.pageAnimDur ?? 0.22;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  switch (spec.pageAnim ?? 'none') {
    case 'fade': alpha *= easeOut(pt, pad); break;
    case 'pop': { const k = 0.6 + 0.4 * springIn(pt, 340, 15); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); alpha *= clamp(pt / 0.06, 0, 1); break; }
    case 'punch': { const k = 1 + 0.12 * Math.exp(-pt * 9) * Math.cos(pt * 18); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); break; }
    case 'slideUp': ctx.translate(0, (1 - easeOut(pt, pad)) * 40 * s); alpha *= easeOut(pt, pad); break;
    case 'slideLeft': ctx.translate((1 - easeOut(pt, pad)) * -W * 0.6, 0); break;
    case 'rise': ctx.translate(0, (1 - easeOut(pt, pad)) * 24 * s); alpha *= easeOut(pt, pad); break;
  }
  const extraK = spec.pageScale ? spec.pageScale(sc) : 1;
  const rot = spec.pageRot ? spec.pageRot(sc) : 0;
  if (extraK !== 1 || rot !== 0) { ctx.translate(cx, cy); if (rot) ctx.rotate(rot); if (extraK !== 1) ctx.scale(extraK, extraK); ctx.translate(-cx, -cy); }
  ctx.globalAlpha *= alpha;
  spec.background?.(sc);
  drawWords(sc);
  if (stickersOn) drawSignStickers(sc);
  spec.foreground?.(sc);
  ctx.restore();
}

/**
 * Reveal used for a frame: CaptionClip.mode 'line' and 'karaoke' show the whole page at once
 * (karaoke then sweeps the fill); 'word' (the default) keeps the style's own reveal.
 */
export function revealFor(spec: StyleSpec, props: Props): Reveal {
  const mode = props.mode;
  if ((mode === 'line' || mode === 'karaoke') && (spec.reveal === 'word' || spec.reveal === 'type')) return 'page';
  return spec.reveal;
}
/** Karaoke fill is on for the style or when the caption clip is in 'karaoke' mode. */
export const karaokeFor = (spec: StyleSpec, props: Props): boolean => !!spec.karaoke || props.mode === 'karaoke';

function drawWords(sc: Scene): void {
  const { ctx, spec, props, layout, s } = sc;
  const reveal = revealFor(spec, props);
  const animDur = spec.animDur ?? 0.12;
  const activeScale = num(props, 'activeScale', spec.activeScale ?? 1);
  const upcoming = num(props, 'upcomingOpacity', 0.4);
  const strokeW = num(props, 'strokeWidth', 0) * s;
  const strokeColor = str(props, 'strokeColor', '#000000');
  const shadowBlur = num(props, 'shadow', 0) * s;
  const shadowColor = str(props, 'shadowColor', 'rgba(0,0,0,0.55)');
  const glow = typeof props.glow === 'string' ? (props.glow as string) : '';
  const colorActive = spec.colorActive !== false;
  // typewriter: number of clusters visible per word
  for (const pw of layout.words) {
    const k = pw.i;
    const st = sc.states[k];
    const key = sc.keys[k];
    // reveal
    let a = 1;
    const anim = wordAnimState(spec.wordAnim, reveal === 'page' ? sc.pt - k * (spec.stagger ?? 0) : st.since, animDur, s, sc.size);
    if (reveal === 'word' || reveal === 'type') { if (!st.started) continue; a = anim.a; }
    else if (reveal === 'upcoming') a = st.started ? Math.max(upcoming, anim.a) : upcoming;
    else a = anim.a;
    if (a <= 0.001) continue;
    let fill = sc.color;
    const spokenColor = spec.keepSpoken && st.started;
    if (key) fill = sc.keyColor;
    else if ((colorActive && st.active) || spokenColor) fill = sc.activeColor;
    const x = sc.ox + pw.x, y = sc.oy + pw.y;
    const wp: WordPaint = { pw, st, key, alpha: a, fill, x, y };
    ctx.save();
    ctx.globalAlpha *= a;
    // transform about the word centre
    const wcx = x + pw.w / 2, wcy = y - (pw.ascent - pw.descent) / 2;
    let k2 = anim.k;
    if (st.active && activeScale !== 1 && (reveal !== 'page' || sc.pt > 0)) {
      const grow = springIn(Math.max(0, st.since), 420, 16);
      k2 *= 1 + (activeScale - 1) * Math.min(1, grow);
    }
    ctx.translate(wcx + anim.dx, wcy + anim.dy);
    const wr = anim.rot + (spec.wordRot ? spec.wordRot(sc, k) : 0);
    if (wr) ctx.rotate(wr);
    if (k2 !== 1) ctx.scale(k2, k2);
    ctx.translate(-wcx, -wcy);
    if (anim.mask > 0) {
      const line = layout.lines[pw.line];
      ctx.beginPath();
      ctx.rect(x - pw.w, sc.oy + line.top - sc.size * 0.1, pw.w * 3, line.bottom - line.top + sc.size * 0.25);
      ctx.clip();
      ctx.translate(0, anim.mask * (line.bottom - line.top));
    }
    if (anim.blur > 0.3) ctx.filter = `blur(${anim.blur.toFixed(1)}px)`;
    spec.wordBehind?.(sc, wp);
    // text (typewriter: only the clusters typed so far)
    let text = pw.text;
    if (reveal === 'type') {
      const cl = clusters(text);
      const n = Math.min(cl.length, Math.max(1, Math.ceil(cl.length * clamp(st.since / Math.max(0.05, Math.min(0.45, sc.words[k].e - sc.words[k].t)), 0, 1))));
      text = cl.slice(0, n).join('');
    }
    ctx.font = pw.font;
    ctx.textBaseline = 'alphabetic';
    const draw = (mode: 'fill' | 'stroke') => drawSpaced(ctx, text, x, y, pw.spacing, mode);
    if (spec.paintWord) spec.paintWord(sc, wp, draw);
    else paintText(sc, wp, draw, { strokeW, strokeColor, shadowBlur, shadowColor, glow, text });
    spec.wordFront?.(sc, wp);
    ctx.restore();
  }
}

/** Default word paint: glow / shadow, outline stroke, fill, karaoke sweep. */
export function paintText(sc: Scene, wp: WordPaint, draw: (mode: 'fill' | 'stroke') => void,
  o: { strokeW: number; strokeColor: string; shadowBlur: number; shadowColor: string; glow: string; text?: string }): void {
  const { ctx, spec } = sc;
  if (o.glow) {
    ctx.save();
    ctx.shadowColor = o.glow; ctx.shadowBlur = sc.size * 0.35;
    ctx.fillStyle = wp.fill; draw('fill');
    ctx.restore();
  }
  if (o.shadowBlur > 0 || /rgba?\(/.test(o.shadowColor) && o.shadowBlur > 0) {
    ctx.shadowColor = o.shadowColor; ctx.shadowBlur = o.shadowBlur; ctx.shadowOffsetY = o.shadowBlur * 0.25;
  }
  if (o.strokeW > 0) {
    ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.lineWidth = o.strokeW * 2; ctx.strokeStyle = o.strokeColor;
    draw('stroke');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }
  const karaoke = karaokeFor(spec, sc.props) && !wp.key;
  if (karaoke) {
    const base = wp.st.done ? sc.activeColor : sc.color;
    ctx.fillStyle = base; draw('fill');
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
    if (wp.st.started && !wp.st.done) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(wp.x - sc.size, wp.y - sc.size * 1.6, sc.size + wp.pw.w * wp.st.p, sc.size * 2.4);
      ctx.clip();
      ctx.fillStyle = sc.activeColor; draw('fill');
      ctx.restore();
    }
  } else {
    ctx.fillStyle = wp.fill; draw('fill');
  }
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

/** Sign stickers: pop above the word (spring), idle motion, held until the page ends. */
function drawSignStickers(sc: Scene): void {
  const { ctx, s } = sc;
  const placed = new Set<string>();
  let n = 0;
  for (const pw of sc.layout.words) {
    const id = sc.signs[pw.i];
    if (!id || placed.has(id) || n >= 2) continue;
    const st = sc.states[pw.i];
    if (!st.started) continue;
    placed.add(id); n++;
    const size = Math.min(150, Math.max(96, (sc.size / s) * 1.5)) * s;
    const k = springIn(st.since, 300, 12);
    const x = sc.ox + pw.x + pw.w / 2 + (n === 2 ? size * 0.4 : 0);
    const top = sc.box.y;
    // above the block, never above the top safe line
    const y = Math.max(sc.box.safe.top + size * 0.55, top - size * 0.62);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((((sc.seed >> (n * 3)) & 7) - 3.5) * 0.035);
    ctx.scale(k, k);
    drawSticker(ctx, id, 0, 0, size, { t: st.since });
    ctx.restore();
  }
}

export type { PageWord };
