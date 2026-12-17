// Lyric / script aligner: puts the user's correctly spelled text onto ASR word timings.
//
// Port and upgrade of `make_props.py` (spotify-lyric-reel). The Python version matched raw
// characters with difflib, which breaks when ASR writes the same words in another script (Omnilingual
// drifts into Urdu on Hindustani speech). Here both sides are reduced to romanised consonant
// skeletons (see skeleton.ts) and aligned with a monotonic dynamic program over WORDS whose match
// score is a character-level weighted edit distance between skeletons. The DP also allows 1↔2
// merges, so ASR splits ("वक ता" for "वक्त") and joins are handled. Unmatched lyric words are
// interpolated between their matched neighbours (proportional to cluster length), which recovers
// words the ASR dropped.
import type { Line, Sec, Word } from '@s47/core';
import { clusterCount, stripPunct } from '../script.ts';
import { skeleton, skeletonSimilarity, skeletonWeight, similarityUpperBound } from './skeleton.ts';

/** A lyric word with its timing source. */
export interface AlignedWord extends Word {
  /** Index of the lyric line it belongs to. */
  line: number;
  /** True when timed from a matched ASR word; false when interpolated. */
  matched: boolean;
}

export interface AlignOptions {
  /** Ignore lyric lines starting with '#' (comments) and stop at a line that is exactly '# script'. Default true. */
  skipComments?: boolean;
  /** Minimum skeleton similarity for a 1:1 match. Default 0.34. */
  minSimilarity?: number;
  /** Seconds per word used when extrapolating before the first / after the last match. Default: median matched word length, else 0.3. */
  wordSec?: Sec;
  /** Gap (s) between consecutive interpolated words is never less than this. Default 0.02. */
  minWordSec?: Sec;
}

export interface AlignResult {
  lines: Line[];
  words: AlignedWord[];
  /** Fraction of lyric words timed from a matched ASR word (the rest are interpolated). */
  coverage: number;
  matched: number;
  total: number;
}

interface Tok { text: string; line: number; sk: string; len: number }

/** Parse lyric text into lines of display tokens. Supports optional "start|end|text" timed lines. */
export function parseLyricLines(text: string | string[], opts: AlignOptions = {}): { text: string; start?: Sec; end?: Sec }[] {
  const raw = Array.isArray(text) ? text : text.split(/\r?\n/);
  const skip = opts.skipComments !== false;
  const out: { text: string; start?: Sec; end?: Sec }[] = [];
  for (const l of raw) {
    const s = l.trim();
    if (!s) continue;
    if (skip && s.startsWith('#')) {
      if (/^#\s*script\s*$/i.test(s)) break;
      continue;
    }
    const m = /^\s*(\d+(?:\.\d+)?)\s*\|\s*(\d+(?:\.\d+)?)\s*\|\s*(.+)$/.exec(s);
    if (m) out.push({ text: m[3].trim(), start: Number(m[1]), end: Number(m[2]) });
    else out.push({ text: s });
  }
  return out;
}

const gain = (sim: number) => 2 * sim - 1;
/** Minimum skeleton similarity for a 1↔2 / 2↔1 merge. */
const MERGE_MIN = 0.6;
/** A merge is only tried when one of its pieces already resembles the other side this much. */
const PIECE_MIN = 0.2;

/**
 * Align lyric/script text to ASR words.
 *
 * @param lyrics  Lyric text (one line per line) or an array of lines. Lines may be "start|end|text"
 *                to force their timing (words are then spread evenly inside).
 * @param asr     ASR words in time order (any script: Devanagari, Urdu, Latin).
 * @returns Lines with per-word timings, monotonic in time.
 */
export function alignLyrics(lyrics: string | string[], asr: readonly Word[], opts: AlignOptions = {}): AlignResult {
  const lines = parseLyricLines(lyrics, opts);
  const toks: Tok[] = [];
  lines.forEach((l, li) => {
    for (const w of l.text.split(/\s+/)) {
      if (!w) continue;
      const bare = stripPunct(w) || w;
      toks.push({ text: w, line: li, sk: skeleton(bare), len: Math.max(1, clusterCount(bare)) });
    }
  });
  const asrW = asr.filter((w) => w && typeof w.w === 'string' && stripPunct(w.w) !== '' && Number.isFinite(w.t) && Number.isFinite(w.e));
  const ask = asrW.map((w) => skeleton(w.w));
  const n = toks.length, m = asrW.length;
  const minSim = opts.minSimilarity ?? 0.34;
  const timed: { t: Sec; e: Sec; matched: boolean; conf: number }[] = new Array(n);

  if (n > 0 && m > 0) {
    // ---- DP over words (banded for very long inputs)
    const W = m + 1;
    const score = new Float64Array((n + 1) * W).fill(-Infinity);
    const back = new Uint8Array((n + 1) * W);
    const SKIP = -0.15, MERGE = -0.12;
    const full = n * m <= 600_000;
    const band = Math.max(120, Math.ceil(0.2 * Math.max(n, m)));
    const inBand = (i: number, j: number) => full || Math.abs(j - (i * m) / n) <= band;
    score[0] = 0;
    // 1:1 similarities are cached per pair of DISTINCT skeletons (lyrics and speech repeat a lot),
    // and pairs whose weights alone rule out a match are skipped without an edit distance.
    const intern = new Map<string, number>();
    const idOf = (sk: string) => { let v = intern.get(sk); if (v === undefined) { v = intern.size; intern.set(sk, v); } return v; };
    const lid = toks.map((t) => idOf(t.sk)), aid = ask.map((sk) => idOf(sk));
    const U = intern.size;
    const uw = new Float64Array(U);
    for (const [sk, id] of intern) uw[id] = skeletonWeight(sk);
    const useMatrix = U * U <= 4_000_000;
    const simMat = useMatrix ? new Float32Array(U * U).fill(-1) : null;
    const simMap = useMatrix ? null : new Map<number, number>();
    const skOf: string[] = new Array(U);
    for (const [sk, id] of intern) skOf[id] = sk;
    const simIds = (a: number, b: number): number => {
      const k = a * U + b;
      const c = simMat ? simMat[k] : (simMap!.get(k) ?? -1);
      if (c >= 0) return c;
      const v = similarityUpperBound(uw[a], uw[b]) < minSim ? 0 : skeletonSimilarity(skOf[a], skOf[b]);
      if (simMat) simMat[k] = v; else simMap!.set(k, v);
      return v;
    };
    const sim11 = (i: number, j: number) => simIds(lid[i], aid[j]);
    const aw = ask.map((sk) => uw[idOf(sk)]), lw = toks.map((t) => uw[idOf(t.sk)]);
    /** Similarity of a 1↔2 or 2↔1 merge, or 0 when the weights rule out reaching `MERGE_MIN`. */
    const mergeCache = new Map<number, number>();
    const simMerge = (key: number, a: string, wa: number, b: string, wb: number) => {
      let v = mergeCache.get(key);
      if (v === undefined) { v = similarityUpperBound(wa, wb) < MERGE_MIN ? 0 : skeletonSimilarity(a, b); mergeCache.set(key, v); }
      return v;
    };
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) {
        if ((i === 0 && j === 0) || !inBand(i, j)) continue;
        let best = -Infinity, arg = 0;
        const at = (a: number, b: number) => score[a * W + b];
        if (i > 0 && j > 0) {
          const s = sim11(i - 1, j - 1);
          if (s >= minSim) { const v = at(i - 1, j - 1) + gain(s); if (v > best) { best = v; arg = 1; } }
        }
        if (i > 0) { const v = at(i - 1, j) + SKIP; if (v > best) { best = v; arg = 2; } }
        if (j > 0) { const v = at(i, j - 1) + SKIP; if (v > best) { best = v; arg = 3; } }
        if (i > 0 && j > 1 && at(i - 1, j - 2) > -Infinity && Math.max(sim11(i - 1, j - 2), sim11(i - 1, j - 1)) >= PIECE_MIN) { // one lyric word ↔ two ASR words (ASR split it)
          const s = simMerge((lid[i - 1] * U + aid[j - 2]) * U + aid[j - 1], toks[i - 1].sk, lw[i - 1], ask[j - 2] + ask[j - 1], aw[j - 2] + aw[j - 1]);
          if (s >= MERGE_MIN) { const v = at(i - 1, j - 2) + gain(s) + MERGE; if (v > best) { best = v; arg = 4; } }
        }
        if (i > 1 && j > 0 && at(i - 2, j - 1) > -Infinity && Math.max(sim11(i - 2, j - 1), sim11(i - 1, j - 1)) >= PIECE_MIN) { // two lyric words ↔ one ASR word (ASR joined them)
          const s = simMerge(-((lid[i - 2] * U + lid[i - 1]) * U + aid[j - 1]) - 1, toks[i - 2].sk + toks[i - 1].sk, lw[i - 2] + lw[i - 1], ask[j - 1], aw[j - 1]);
          if (s >= MERGE_MIN) { const v = at(i - 2, j - 1) + gain(s) + MERGE; if (v > best) { best = v; arg = 5; } }
        }
        score[i * W + j] = best; back[i * W + j] = arg;
      }
    }
    // ---- backtrack
    let i = n, j = m;
    if (!full) { // best reachable end cell on the last row
      let bj = m; for (let jj = 0; jj <= m; jj++) if (score[n * W + jj] > score[n * W + bj]) bj = jj; j = bj;
    }
    while (i > 0 || j > 0) {
      const a = back[i * W + j];
      if (a === 1) {
        const w = asrW[j - 1];
        timed[i - 1] = { t: w.t, e: w.e, matched: true, conf: sim11(i - 1, j - 1) };
        i--; j--;
      } else if (a === 2) i--;
      else if (a === 3) j--;
      else if (a === 4) {
        timed[i - 1] = { t: asrW[j - 2].t, e: asrW[j - 1].e, matched: true, conf: skeletonSimilarity(toks[i - 1].sk, ask[j - 2] + ask[j - 1]) };
        i--; j -= 2;
      } else if (a === 5) {
        const w = asrW[j - 1];
        const l1 = toks[i - 2].len, l2 = toks[i - 1].len;
        const mid = w.t + ((w.e - w.t) * l1) / (l1 + l2);
        const conf = skeletonSimilarity(toks[i - 2].sk + toks[i - 1].sk, ask[j - 1]);
        timed[i - 2] = { t: w.t, e: mid, matched: true, conf };
        timed[i - 1] = { t: mid, e: w.e, matched: true, conf };
        i -= 2; j--;
      } else break; // unreachable cell (banded mode): stop
    }
  }

  // ---- interpolate unmatched words between anchors
  const matchedDur = timed.filter(Boolean).map((x) => x.e - x.t).sort((a, b) => a - b);
  const wordSec = opts.wordSec ?? (matchedDur.length ? Math.max(0.12, matchedDur[matchedDur.length >> 1]) : 0.3);
  const minWordSec = opts.minWordSec ?? 0.02;
  let k = 0;
  while (k < n) {
    if (timed[k]) { k++; continue; }
    let r = k; while (r < n && !timed[r]) r++;
    const run = toks.slice(k, r);
    const total = run.reduce((s, x) => s + x.len, 0);
    const prev = k > 0 ? timed[k - 1] : undefined;
    const next = r < n ? timed[r] : undefined;
    let from: Sec, to: Sec;
    if (prev && next) { from = prev.e; to = next.t; }
    else if (next) { to = next.t; from = Math.max(0, to - wordSec * run.length); }
    else if (prev) { from = prev.e; to = from + wordSec * run.length; }
    else { from = 0; to = wordSec * run.length; }
    if (to - from < minWordSec * run.length) { // squeezed: borrow time from the previous anchor's tail
      const need = minWordSec * run.length;
      if (prev && prev.e - prev.t > need * 2) { prev.e -= need - Math.max(0, to - from); from = prev.e; }
      to = Math.max(to, from + need);
    }
    let acc = from;
    for (let q = k; q < r; q++) {
      const d = ((to - from) * toks[q].len) / total;
      timed[q] = { t: acc, e: acc + d, matched: false, conf: 0 };
      acc += d;
    }
    k = r;
  }

  // ---- monotonic clean-up
  for (let q = 1; q < n; q++) {
    if (timed[q].t < timed[q - 1].t) timed[q].t = timed[q - 1].t;
    if (timed[q - 1].e > timed[q].t) timed[q - 1].e = Math.max(timed[q - 1].t, timed[q].t);
  }
  for (let q = 0; q < n; q++) if (timed[q].e < timed[q].t) timed[q].e = timed[q].t;

  // ---- forced line timings ("start|end|text")
  lines.forEach((l, li) => {
    if (l.start === undefined || l.end === undefined) return;
    const idx = toks.map((t, q) => (t.line === li ? q : -1)).filter((q) => q >= 0);
    const span = (l.end - l.start) * 0.9;
    idx.forEach((q, c) => { timed[q] = { t: l.start! + (span * c) / idx.length, e: l.start! + (span * (c + 1)) / idx.length, matched: true, conf: 1 }; });
  });

  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const words: AlignedWord[] = toks.map((t, q) => ({
    w: t.text, t: r3(timed[q].t), e: r3(timed[q].e), conf: r3(timed[q].conf), line: t.line, matched: timed[q].matched,
  }));
  const outLines: Line[] = lines.map((l, li) => {
    const ws = words.filter((w) => w.line === li).map(({ w, t, e, conf }) => ({ w, t, e, conf }));
    return { start: l.start ?? (ws[0]?.t ?? 0), end: l.end ?? (ws[ws.length - 1]?.e ?? 0), text: l.text, words: ws };
  });
  const matched = words.filter((w) => w.matched).length;
  return { lines: outLines, words, coverage: n ? matched / n : 1, matched, total: n };
}

/** Flatten aligned lines to Word[] (optionally marking the last word of each line as a page break). */
export function linesToWords(lines: readonly Line[]): (Word & { line: number; lineEnd: boolean })[] {
  return lines.flatMap((l, li) => l.words.map((w, k) => ({ ...w, line: li, lineEnd: k === l.words.length - 1 })));
}
