// Pure editing algorithms behind the analysis-driven tools (cut_silences, beat_sync, auto_captions,
// reframe, get_transcript, get_beats). They read core analysis (source time, per asset) and map it
// onto the timeline through the clip's in-point, speed and direction. No I/O, no randomness.
import { mergeRanges, type Caption, type Clip, type MediaClip, type Project, type Rect, type Sec, type Word } from '@s47/core';

const EPS = 1e-6;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Timeline time of a source time inside a media clip (undefined when outside the clip window). */
export function sourceToTimeline(c: MediaClip, src: Sec): Sec | undefined {
  const span = c.duration * c.speed;
  const off = src - c.in;
  if (off < -EPS || off > span + EPS) return undefined;
  return r3(c.reverse ? c.start + c.duration - off / c.speed : c.start + off / c.speed);
}
/** Source time shown at a timeline time inside a media clip. */
export function timelineToSource(c: MediaClip, t: Sec): Sec {
  return c.reverse ? c.in + (c.start + c.duration - t) * c.speed : c.in + (t - c.start) * c.speed;
}
/** Map a source interval to the (clipped) timeline interval it occupies in a clip, or undefined. */
export function sourceRangeToTimeline(c: MediaClip, a: Sec, b: Sec): [Sec, Sec] | undefined {
  const lo = Math.max(a, c.in), hi = Math.min(b, c.in + c.duration * c.speed);
  if (hi - lo <= EPS) return undefined;
  const x = sourceToTimeline(c, lo)!, y = sourceToTimeline(c, hi)!;
  return [Math.min(x, y), Math.max(x, y)];
}

/** Timeline-time words of a media clip (from its asset's analysis), sorted. */
export function clipWords(p: Project, c: MediaClip): Word[] {
  const words = p.analysis[c.assetId]?.words ?? [];
  const out: Word[] = [];
  for (const w of words) {
    const r = sourceRangeToTimeline(c, w.t, w.e);
    if (r) out.push({ ...w, t: r[0], e: r[1] });
  }
  return out.sort((x, y) => x.t - y.t);
}

/** Beat and downbeat times (timeline) of a media clip. Missing downbeats are derived as every 4th beat. */
export function clipBeats(p: Project, c: MediaClip): { beats: Sec[]; downbeats: Sec[]; bpm?: number } {
  const an = p.analysis[c.assetId] ?? {};
  const map = (xs: Sec[] | undefined) => (xs ?? []).map((b) => sourceToTimeline(c, b)).filter((x): x is Sec => x !== undefined).sort((a, b) => a - b);
  const beats = map(an.beats);
  let downbeats = map(an.downbeats);
  if (!downbeats.length && beats.length) downbeats = beats.filter((_, i) => i % 4 === 0);
  return { beats, downbeats, bpm: an.bpm };
}

/** Default filler words (English + Hinglish + Devanagari). */
export const DEFAULT_FILLERS = ['um', 'umm', 'uh', 'uhh', 'erm', 'hmm', 'matlab', 'basically', 'actually', 'like', 'toh', 'na', 'अ', 'उम', 'मतलब', 'हम्म'];
const normWord = (w: string) => w.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

export interface SilencePlanOptions { minSilence?: number; padding?: number; removeFillers?: boolean; fillerWords?: string[] }
export interface SilencePlan {
  /** Timeline ranges to remove, merged and sorted. */
  ranges: [Sec, Sec][];
  /** Seconds removed in total. */
  removed: Sec;
  silences: number;
  fillers: number;
  /** Where the silence data came from. */
  source: 'silences' | 'word-gaps' | 'none';
}

/**
 * Plan a silence cut for media clips. Uses analysis.silences when present, else the gaps between
 * transcript words. Each silence is shrunk by `padding` on both sides and only kept when the rest
 * is at least `minSilence` long; filler words are removed whole (with a small padding).
 */
export function planSilenceCut(p: Project, clips: MediaClip[], o: SilencePlanOptions = {}): SilencePlan {
  const minSilence = o.minSilence ?? 0.35, pad = o.padding ?? 0.08;
  const fillers = new Set((o.fillerWords?.length ? o.fillerWords : DEFAULT_FILLERS).map(normWord));
  const ranges: [Sec, Sec][] = [];
  let nSil = 0, nFill = 0;
  let source: SilencePlan['source'] = 'none';
  for (const c of clips) {
    const an = p.analysis[c.assetId] ?? {};
    let src: [Sec, Sec][] = [];
    if (an.silences?.length) { src = an.silences; source = 'silences'; }
    else if (an.words?.length) {
      const ws = [...an.words].sort((a, b) => a.t - b.t);
      if (ws[0].t > c.in) src.push([c.in, ws[0].t]);
      for (let i = 1; i < ws.length; i++) if (ws[i].t > ws[i - 1].e) src.push([ws[i - 1].e, ws[i].t]);
      src.push([ws[ws.length - 1].e, c.in + c.duration * c.speed]);
      if (source === 'none') source = 'word-gaps';
    }
    for (const [a, b] of src) {
      const isEdgeStart = a <= c.in + EPS, isEdgeEnd = b >= c.in + c.duration * c.speed - EPS;
      const lo = a + (isEdgeStart ? 0 : pad), hi = b - (isEdgeEnd ? 0 : pad);
      if (hi - lo < minSilence - 2 * pad - EPS || hi - lo <= EPS) continue;
      const r = sourceRangeToTimeline(c, lo, hi);
      if (r) { ranges.push(r); nSil++; }
    }
    if (o.removeFillers && an.words?.length) {
      for (const w of an.words) {
        if (!fillers.has(normWord(w.w))) continue;
        const r = sourceRangeToTimeline(c, w.t - 0.03, w.e + 0.03);
        if (r) { ranges.push(r); nFill++; }
      }
    }
  }
  const merged = mergeRanges(ranges).map(([a, b]) => [r3(a), r3(b)] as [Sec, Sec]);
  return { ranges: merged, removed: r3(merged.reduce((s, [a, b]) => s + b - a, 0)), silences: nSil, fillers: nFill, source };
}

/** Words → caption cues (clip-local ms). word mode: 1–3 short words per page; line mode: phrase pages. */
export function buildCues(words: Word[], mode: 'word' | 'line', clipStart: Sec): Caption[] {
  const local = words.map((w) => ({ ...w, t: r3(w.t - clipStart), e: r3(w.e - clipStart) }));
  const pages: Word[][] = [];
  let cur: Word[] = [];
  const maxWords = mode === 'word' ? 3 : 7, maxChars = mode === 'word' ? 16 : 42;
  for (let i = 0; i < local.length; i++) {
    const w = local[i];
    const prev = cur[cur.length - 1];
    const chars = cur.reduce((s, x) => s + [...x.w].length + 1, 0) + [...w.w].length;
    const gap = prev ? w.t - prev.e : 0;
    const endsPhrase = prev ? /[.,!?।॥;:]$/.test(prev.w) : false;
    if (cur.length && (cur.length >= maxWords || chars > maxChars || gap > 0.6 || endsPhrase)) { pages.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) pages.push(cur);
  return pages.map((ws, i) => {
    const next = pages[i + 1]?.[0];
    const end = Math.max(ws[ws.length - 1].e, Math.min(ws[ws.length - 1].e + 0.35, next ? next.t : Infinity));
    return {
      text: ws.map((w) => w.w).join(' '),
      startMs: Math.round(ws[0].t * 1000), endMs: Math.round(end * 1000), timestampMs: Math.round(((ws[0].t + ws[ws.length - 1].e) / 2) * 1000),
      confidence: ws.every((w) => w.conf !== undefined) ? r3(ws.reduce((s, w) => s + (w.conf ?? 0), 0) / ws.length) : undefined,
      words: ws,
    };
  });
}

function levenshtein(a: string, b: string): number {
  const A = [...a], B = [...b];
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i];
    for (let j = 1; j <= B.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[B.length];
}
const similarity = (a: string, b: string) => {
  const x = normWord(a), y = normWord(b);
  if (!x || !y) return 0;
  return 1 - levenshtein(x, y) / Math.max([...x].length, [...y].length);
};

/**
 * Align user lyrics to transcript word timings (Needleman–Wunsch over word similarity). Matched
 * lyric words take the transcript timing; unmatched ones are spread evenly between their matched
 * neighbours, so every lyric word gets a monotonic time. Returns timeline words with `key` unset.
 */
export function alignLyrics(lyrics: string, asr: Word[]): Word[] {
  const tokens = lyrics.split(/\s+/).map((s) => s.trim()).filter(Boolean);
  if (!tokens.length || !asr.length) return [];
  const n = tokens.length, m = asr.length, GAP = -0.35;
  const score: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const move: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) { score[i][0] = i * GAP; move[i][0] = 1; }
  for (let j = 1; j <= m; j++) { score[0][j] = j * GAP; move[0][j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const s = similarity(tokens[i - 1], asr[j - 1].w);
    const diag = score[i - 1][j - 1] + (s >= 0.5 ? s : s - 0.6);
    const up = score[i - 1][j] + GAP, left = score[i][j - 1] + GAP;
    if (diag >= up && diag >= left) { score[i][j] = diag; move[i][j] = 0; }
    else if (up >= left) { score[i][j] = up; move[i][j] = 1; }
    else { score[i][j] = left; move[i][j] = 2; }
  }
  const match: (number | undefined)[] = new Array(n).fill(undefined);
  for (let i = n, j = m; i > 0 || j > 0;) {
    const mv = move[i][j];
    if (i > 0 && j > 0 && mv === 0) { match[i - 1] = j - 1; i--; j--; }
    else if (i > 0 && (j === 0 || mv === 1)) i--;
    else j--;
  }
  const out: Word[] = tokens.map((w) => ({ w, t: NaN, e: NaN }));
  tokens.forEach((_, i) => { const j = match[i]; if (j !== undefined) { out[i].t = asr[j].t; out[i].e = asr[j].e; if (asr[j].conf !== undefined) out[i].conf = asr[j].conf; } });
  // Fill unmatched runs between anchors.
  const t0 = asr[0].t, t1 = asr[m - 1].e;
  let i = 0;
  while (i < n) {
    if (!Number.isNaN(out[i].t)) { i++; continue; }
    let k = i;
    while (k < n && Number.isNaN(out[k].t)) k++;
    const from = i > 0 ? out[i - 1].e : t0;
    const to = k < n ? out[k].t : t1;
    const step = Math.max(0, to - from) / (k - i);
    for (let x = i; x < k; x++) { out[x].t = r3(from + step * (x - i)); out[x].e = r3(from + step * (x - i + 1)); }
    i = k;
  }
  // Enforce monotonic, non-overlapping timing.
  for (let x = 1; x < n; x++) {
    if (out[x].t < out[x - 1].e) out[x].t = out[x - 1].e;
    if (out[x].e < out[x].t) out[x].e = out[x].t;
  }
  return out;
}

const ASPECT: Record<string, number> = { '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5 };
export function aspectRatio(a: string): number { return ASPECT[a] ?? 9 / 16; }

/** Largest crop (normalised) of a `srcW×srcH` frame with the target aspect, centred on (cx, cy), zoomed by `scale`. */
export function cropFor(srcW: number, srcH: number, aspect: string, cx = 0.5, cy = 0.5, scale = 1): Rect {
  const target = aspectRatio(aspect), src = srcW / srcH;
  let w = 1, h = 1;
  if (src > target) w = target / src; else h = src / target;
  w /= scale; h /= scale;
  const x = Math.min(Math.max(cx - w / 2, 0), 1 - w), y = Math.min(Math.max(cy - h / 2, 0), 1 - h);
  return { x: r3(x), y: r3(y), w: r3(w), h: r3(h) };
}

/**
 * Subject-following crop keyframes from a face track: centre smoothed with a centred moving
 * average (≈0.8 s), sampled every `step` seconds, with points dropped when the crop moved less
 * than 1.5 % (keeps the camera calm). Times are clip-local.
 */
export function followCrops(c: MediaClip, track: { t: Sec; box: Rect }[], srcW: number, srcH: number, aspect: string, step = 0.5): { t: Sec; v: Rect }[] {
  const pts = track.map((f) => ({ t: f.t, x: f.box.x + f.box.w / 2, y: f.box.y + f.box.h * 0.4 })).sort((a, b) => a.t - b.t);
  if (!pts.length) return [];
  const span = c.duration * c.speed;
  const at = (src: Sec) => {
    const win = pts.filter((p) => Math.abs(p.t - src) <= 0.4);
    const use = win.length ? win : [pts.reduce((best, p) => (Math.abs(p.t - src) < Math.abs(best.t - src) ? p : best))];
    return { x: use.reduce((s, p) => s + p.x, 0) / use.length, y: use.reduce((s, p) => s + p.y, 0) / use.length };
  };
  const out: { t: Sec; v: Rect }[] = [];
  for (let lt = 0; lt <= c.duration + EPS; lt += step) {
    const t = Math.min(lt, c.duration);
    const src = c.reverse ? c.in + span - t * c.speed : c.in + t * c.speed;
    const p = at(src);
    const v = cropFor(srcW, srcH, aspect, p.x, p.y);
    const last = out[out.length - 1];
    if (!last || Math.abs(last.v.x - v.x) > 0.015 || Math.abs(last.v.y - v.y) > 0.015) out.push({ t: r3(t), v });
  }
  return out;
}

/** True for clips that carry visual content (graded / reframed). */
export const isVisual = (c: Clip, p: Project) => c.type === 'media' ? ['video', 'image'].includes(p.assets[c.assetId]?.kind ?? '') : c.type === 'scene' || c.type === 'element';
