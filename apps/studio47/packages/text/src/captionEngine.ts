// Caption engine: pagination (words/page, chars, cps, pauses, punctuation, lyric lines), word timing
// state at a time, and placement (IG safe zone + face dodge). Pure functions, no DOM.
import type { Caption, Rect, Sec, Word } from '@s47/core';
import { clusterCount, PHRASE_END_RE, SENTENCE_END_RE, stripPunct } from './script.ts';

// ------------------------------------------------------------------------------------------------
// Pagination
// ------------------------------------------------------------------------------------------------

/** A word that may carry its lyric line (from the aligner) so pages can follow lyric lines. */
export type PageWord = Word & { line?: number; lineEnd?: boolean };

export interface PaginateOptions {
  /** Minimum words before a soft break (phrase punctuation, cps) may end a page. Default 1. */
  minWords?: number;
  /** Maximum words per page. Default 3. */
  maxWords?: number;
  /** Maximum characters (grapheme clusters, spaces included) per page. Default 42. */
  maxChars?: number;
  /** Maximum characters per line, used with `maxLines` to bound a page. Default: none. */
  charsPerLine?: number;
  /** Maximum lines per page (with `charsPerLine`). Default 2. */
  maxLines?: number;
  /** Reading-speed limit in characters per second (0 = off). Default 0. */
  maxCps?: number;
  /** A silence longer than this (s) always starts a new page. Default 0.35. */
  pauseBreak?: Sec;
  /** Break after sentence punctuation (always) and phrase punctuation (once minWords is met). Default true. */
  breakOnPunct?: boolean;
  /** Keep lyric lines together: a word with a different `line` starts a new page. Default false. */
  byLine?: boolean;
  /** Minimum page duration (s); the end is extended into the following gap. Default 0.6. */
  minDuration?: Sec;
  /** Gaps shorter than this (s) between pages are closed (no flicker). Default 0.5. */
  combineGap?: Sec;
  /** Hold the last page of a phrase this long after its last word (s). Default 0.25. */
  tail?: Sec;
  /** Maximum delay (s) a page start may be pushed back to satisfy `maxCps` of the page before. Default 0. */
  maxLag?: Sec;
}

const pageChars = (ws: readonly Word[]) => clusterCount(ws.map((w) => w.w).join(' '));

/** Characters per second of a caption (clusters incl. spaces over its display duration). */
export function captionCps(c: Caption): number {
  const d = (c.endMs - c.startMs) / 1000;
  return d > 0 ? clusterCount(c.text) / d : Infinity;
}

function fitsLines(ws: readonly Word[], charsPerLine: number, maxLines: number): boolean {
  let lines = 1, cur = 0;
  for (const w of ws) {
    const n = clusterCount(w.w);
    const add = cur ? cur + 1 + n : n;
    if (add > charsPerLine && cur > 0) { lines++; cur = n; } else cur = add;
    if (lines > maxLines) return false;
  }
  return true;
}

/**
 * Group timed words into caption pages.
 *
 * Hard breaks: `maxWords`, `maxChars`, line capacity, pauses longer than `pauseBreak`, sentence
 * punctuation (। ? ! . ۔ ؟), and lyric line changes when `byLine`. Soft breaks (only once `minWords`
 * is reached): phrase punctuation (, ; : —) and exceeding `maxCps`. Words are never split, so a
 * Devanagari conjunct cluster can never be cut by pagination.
 *
 * Timing: a page runs from its first word's start to its last word's end plus `tail`, extended to
 * `minDuration`, gaps under `combineGap` are closed, and pages never overlap. With `maxCps`, pages
 * that read too fast are extended into following silence, merged with a short neighbour when the
 * limits allow, and finally the next page may start up to `maxLag` late.
 */
export function paginateWords(words: readonly PageWord[], o: PaginateOptions = {}): Caption[] {
  const minWords = Math.max(1, o.minWords ?? 1);
  const maxWords = Math.max(minWords, o.maxWords ?? 3);
  const maxChars = o.maxChars ?? 42;
  const maxLines = o.maxLines ?? 2;
  const pause = o.pauseBreak ?? 0.35;
  const punct = o.breakOnPunct !== false;
  const maxCps = o.maxCps ?? 0;
  const ws = words.filter((w) => w && typeof w.w === 'string' && w.w.trim() !== '' && Number.isFinite(w.t))
    .map((w) => ({ ...w, e: Number.isFinite(w.e) && w.e >= w.t ? w.e : w.t }))
    .sort((a, b) => a.t - b.t);
  const groups: PageWord[][] = [];
  let cur: PageWord[] = [];
  const flush = () => { if (cur.length) groups.push(cur); cur = []; };
  for (let k = 0; k < ws.length; k++) {
    const w = ws[k];
    if (cur.length) {
      const prev = cur[cur.length - 1];
      const cand = [...cur, w];
      let brk = false;
      if (cur.length >= maxWords) brk = true;
      else if (pageChars(cand) > maxChars) brk = true;
      else if (o.charsPerLine && !fitsLines(cand, o.charsPerLine, maxLines)) brk = true;
      else if (w.t - prev.e > pause) brk = true;
      else if (o.byLine && (w.line !== prev.line || prev.lineEnd)) brk = true;
      else if (punct && SENTENCE_END_RE.test(prev.w)) brk = true;
      else if (cur.length >= minWords && punct && PHRASE_END_RE.test(prev.w)) brk = true;
      else if (cur.length >= minWords && maxCps > 0) {
        const dur = Math.max(w.e - cur[0].t, o.minDuration ?? 0.6);
        if (pageChars(cand) / dur > maxCps) brk = true;
      }
      if (brk) flush();
    }
    cur.push(w);
  }
  flush();
  // Avoid orphan single words at the end of a phrase when the previous page has room (minWords).
  if (minWords > 1) {
    for (let g = groups.length - 1; g > 0; g--) {
      const a = groups[g - 1], b = groups[g];
      if (b.length >= minWords) continue;
      const merged = [...a, ...b];
      const gapOk = b[0].t - a[a.length - 1].e <= pause;
      if (gapOk && merged.length <= maxWords && pageChars(merged) <= maxChars && !(o.byLine && b[0].line !== a[a.length - 1].line)) {
        groups.splice(g - 1, 2, merged);
      } else if (a.length > minWords && gapOk && !(o.byLine && b[0].line !== a[a.length - 1].line)) {
        b.unshift(a.pop()!); // borrow the last word of the previous page
      }
    }
  }
  return timePages(groups, o);
}

function timePages(groups: PageWord[][], o: PaginateOptions): Caption[] {
  const tail = o.tail ?? 0.25;
  const minDur = o.minDuration ?? 0.6;
  const combine = o.combineGap ?? 0.5;
  const maxCps = o.maxCps ?? 0;
  const maxLag = o.maxLag ?? 0;
  const n = groups.length;
  const first = groups.map((g) => g[0].t);
  const starts = [...first];
  const ends = groups.map((g) => g[g.length - 1].e + tail);
  const nextStart = (k: number) => (k + 1 < n ? starts[k + 1] : Infinity);
  for (let k = 0; k < n; k++) {
    ends[k] = Math.max(ends[k], starts[k] + minDur);
    if (nextStart(k) - ends[k] < combine) ends[k] = nextStart(k); // close small gaps
    ends[k] = Math.min(ends[k], nextStart(k));
  }
  if (maxCps > 0) {
    // Relaxation: give fast pages more screen time by (a) using the silence after them, (b) appearing
    // up to maxLag early, (c) delaying the next page up to maxLag, never squeezing a neighbour below
    // its own need. A few sweeps propagate the slack along runs of continuous speech.
    const need = groups.map((g) => Math.max(minDur, pageChars(g) / maxCps + 0.002)); // +2 ms survives ms rounding
    for (let sweep = 0; sweep < 12; sweep++) {
      let changed = false;
      for (let k = 0; k < n; k++) {
        let short = need[k] - (ends[k] - starts[k]);
        if (short <= 1e-6) continue;
        const nx = nextStart(k);
        // (a) silence after
        const freeAfter = Math.max(0, nx - ends[k]);
        if (freeAfter > 0) { const d = Math.min(short, freeAfter); ends[k] += d; short -= d; changed = true; }
        if (short <= 1e-6) continue;
        // (b) appear earlier: into silence before, or take slack from the previous page
        const prevEnd = k > 0 ? ends[k - 1] : 0;
        const prevSlack = k > 0 ? Math.max(0, ends[k - 1] - starts[k - 1] - need[k - 1]) : 0;
        const lead = Math.min(short, Math.max(0, starts[k] - (first[k] - maxLag)), Math.max(0, starts[k] - prevEnd) + prevSlack);
        if (lead > 1e-6) {
          starts[k] -= lead; short -= lead; changed = true;
          if (k > 0 && ends[k - 1] > starts[k]) ends[k - 1] = starts[k];
        }
        if (short <= 1e-6 || k + 1 >= n) continue;
        // (c) delay the next page (bounded lag, keep the next page's own need)
        const nextSlack = Math.max(0, ends[k + 1] - starts[k + 1] - need[k + 1]);
        const lag = Math.min(short, Math.max(0, first[k + 1] + maxLag - starts[k + 1]), nextSlack + Math.max(0, (k + 2 < n ? starts[k + 2] : Infinity) - ends[k + 1]));
        if (lag > 1e-6) {
          starts[k + 1] += lag; ends[k] = starts[k + 1];
          if (ends[k + 1] - starts[k + 1] < need[k + 1]) ends[k + 1] = Math.min(starts[k + 1] + need[k + 1], k + 2 < n ? starts[k + 2] : Infinity);
          changed = true;
        }
      }
      if (!changed) break;
    }
  }
  for (let k = 0; k < n; k++) {
    ends[k] = Math.min(ends[k], nextStart(k));
    if (ends[k] <= starts[k]) ends[k] = starts[k] + 0.04;
  }
  return groups.map((g, k) => {
    const confs = g.map((w) => w.conf).filter((c): c is number => typeof c === 'number');
    const cap: Caption = {
      text: g.map((w) => w.w).join(' '),
      startMs: Math.round(starts[k] * 1000),
      endMs: Math.round(ends[k] * 1000),
      words: g.map(({ w, t, e, conf, key, sign }) => {
        const out: Word = { w, t, e };
        if (conf !== undefined) out.conf = conf;
        if (key) out.key = key;
        if (sign) out.sign = sign;
        return out;
      }),
    };
    if (confs.length) cap.confidence = Math.round((confs.reduce((s, c) => s + c, 0) / confs.length) * 1000) / 1000;
    return cap;
  });
}

/**
 * Merge an untimed or line-timed caption list into pages for a style: each caption's words are
 * distributed by length when it has none, then paginated with the style's rules.
 */
export function captionsToWords(caps: readonly Caption[]): PageWord[] {
  return caps.flatMap((c, li) => pageWords(c).map((w, k, arr) => ({ ...w, line: li, lineEnd: k === arr.length - 1 })));
}

// ------------------------------------------------------------------------------------------------
// Timing state
// ------------------------------------------------------------------------------------------------

const wordCache = new WeakMap<Caption, Word[]>();
/**
 * Words of a page. When the caption has no word timings, its text is split on whitespace and the
 * page duration is distributed by cluster length (so typewriter/karaoke still progress sensibly).
 * Newlines in the text are kept as `\n` breaks (see `lineBreaksOf`).
 */
export function pageWords(page: Caption): Word[] {
  if (page.words && page.words.length) return page.words;
  let ws = wordCache.get(page);
  if (ws) return ws;
  const toks = page.text.split(/[ \t]+|(?=\n)|(?<=\n)/).map((s) => s.replace(/\n/g, '')).filter(Boolean);
  const t0 = page.startMs / 1000, t1 = Math.max(t0 + 0.04, page.endMs / 1000);
  const lens = toks.map((x) => Math.max(1, clusterCount(x)));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const span = (t1 - t0) * 0.85;
  let acc = t0;
  ws = toks.map((w, k) => { const d = (span * lens[k]) / total; const o = { w, t: acc, e: acc + d }; acc += d; return o; });
  wordCache.set(page, ws);
  return ws;
}

/** Indices of words that start a new line because the page text has a newline before them. */
export function lineBreaksOf(page: Caption): Set<number> {
  const out = new Set<number>();
  if (!page.text.includes('\n')) return out;
  const lines = page.text.split('\n');
  let k = 0;
  for (let l = 0; l < lines.length; l++) {
    const n = lines[l].split(/\s+/).filter(Boolean).length;
    if (l > 0 && n > 0) out.add(k);
    k += n;
  }
  return out;
}

export interface WordState {
  /** Seconds since the word started (negative before). */
  since: Sec;
  /** 0..1 progress through the word's own duration. */
  p: number;
  /** The word is the one being spoken (or the last spoken while silence follows). */
  active: boolean;
  /** Started (spoken or being spoken). */
  started: boolean;
  /** Finished. */
  done: boolean;
}

/** Index of the active word at clip-local time `t`: the last word whose start is ≤ t (−1 before the first). */
export function activeIndex(words: readonly Word[], t: Sec): number {
  let a = -1;
  for (let k = 0; k < words.length; k++) if (words[k].t <= t + 1e-6) a = k; else break;
  return a;
}

/** State of every word of a page at clip-local time `t`. */
export function wordStates(words: readonly Word[], t: Sec): WordState[] {
  const a = activeIndex(words, t);
  return words.map((w, k) => {
    const d = Math.max(1e-3, w.e - w.t);
    return { since: t - w.t, p: Math.min(1, Math.max(0, (t - w.t) / d)), active: k === a, started: k <= a, done: t >= w.e };
  });
}

// ------------------------------------------------------------------------------------------------
// Placement
// ------------------------------------------------------------------------------------------------

/** Safe-zone insets in px at 1080x1920 (BRIEF: top 220, bottom 420, right 130). */
export const SAFE_1080 = { top: 220, bottom: 420, right: 130, left: 60 } as const;

export interface SafeArea { top: number; bottom: number; left: number; right: number; width: number; height: number; cx: number }

/**
 * The caption-safe rectangle for a canvas. Insets scale with the frame (top/bottom with height,
 * left/right with width) so 540x960 previews and 2160x3840 exports place text identically.
 */
export function safeArea(W: number, H: number, insets: Partial<typeof SAFE_1080> = {}): SafeArea {
  const ins = { ...SAFE_1080, ...insets };
  const top = (ins.top * H) / 1920, bottom = H - (ins.bottom * H) / 1920;
  const left = (ins.left * W) / 1080, right = W - (ins.right * W) / 1080;
  return { top, bottom, left, right, width: right - left, height: bottom - top, cx: (left + right) / 2 };
}

/** Uniform size scale for a canvas relative to 1080 px on the short side. */
export const unitScale = (W: number, H: number): number => Math.min(W, H) / 1080;

export interface Box { x: number; y: number; w: number; h: number }

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export interface PlaceOptions {
  /** Preferred vertical centre, 0..1 of the frame height. */
  y: number;
  /** Alternate centre used when the face overlaps (default: the opposite third). */
  altY?: number;
  /** Horizontal centre in px (default: safe-area centre). */
  cx?: number;
  /** Normalised face box (0..1) from DrawCtx.faceBox. */
  face?: Rect;
  /** Enable face dodge. Default true. */
  dodge?: boolean;
  /** Extra clearance around the face (fraction of frame height). Default 0.02. */
  facePad?: number;
  /** Pixels reserved above the bottom safe line (e.g. a news ticker). */
  reserveBottom?: number;
  /** Paint that bleeds outside the block (shadow, glow, rotation), kept inside the safe area too. */
  bleed?: number;
}

export interface Placement extends Box { dodged: boolean; safe: SafeArea }

/**
 * Place a block of size (w, h) centred at `y` inside the safe area. If the face box overlaps the
 * block, candidate positions are tried in order: `altY`, just below the face, just above the face;
 * the first one clear of the face wins, otherwise the one with the least overlap.
 */
export function placeBlock(W: number, H: number, w: number, h: number, o: PlaceOptions): Placement {
  const safe0 = safeArea(W, H);
  const safe = o.reserveBottom ? { ...safe0, bottom: safe0.bottom - o.reserveBottom, height: safe0.height - o.reserveBottom } : safe0;
  const b = Math.max(0, o.bleed ?? 0);
  const cx = o.cx ?? safe.cx;
  const x = Math.min(Math.max(cx - w / 2, safe.left + Math.min(b, 12)), Math.max(safe.left, safe.right - w - Math.min(b, 12)));
  const clampY = (cy: number) => {
    const top = cy - h / 2;
    return Math.min(Math.max(top, safe.top + b), Math.max(safe.top + b, safe.bottom - b - h));
  };
  const primary: Box = { x, y: clampY(o.y * H), w, h };
  if (!o.face || o.dodge === false) return { ...primary, dodged: false, safe };
  const pad = (o.facePad ?? 0.02) * H;
  const f: Box = { x: o.face.x * W, y: o.face.y * H - pad, w: o.face.w * W, h: o.face.h * H + 2 * pad };
  if (overlap(primary, f) <= 0) return { ...primary, dodged: false, safe };
  const alt = o.altY ?? (o.y > 0.5 ? 0.3 : 0.74);
  const cands = [alt * H, f.y + f.h + h / 2, f.y - h / 2].map((cy) => ({ x, y: clampY(cy), w, h }));
  let best = primary, bestOv = overlap(primary, f);
  for (const c of cands) {
    const ov = overlap(c, f);
    if (ov <= 0) return { ...c, dodged: true, safe };
    if (ov < bestOv) { best = c; bestOv = ov; }
  }
  return { ...best, dodged: best !== primary, safe };
}

// ------------------------------------------------------------------------------------------------
// Key words
// ------------------------------------------------------------------------------------------------

/** True when a word is a key word: flagged `key`, listed in `keyWords` (normalised), or has a sign. */
export function isKeyWord(w: Word, keyWords?: readonly string[], signsAreKeys = false): boolean {
  if (w.key) return true;
  if (signsAreKeys && w.sign) return true;
  if (!keyWords || !keyWords.length) return false;
  const n = stripPunct(w.w).toLowerCase();
  return keyWords.some((k) => stripPunct(k).toLowerCase() === n);
}
