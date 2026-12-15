// VAD chunk planning and offset merging for chunked ASR.
//
// The native recognisers (Kotlin, Electron utility process) run Silero VAD, cut the audio into
// speech chunks of at most 30 s and decode each one. Word times inside a chunk are relative to the
// chunk, so they must be shifted by the chunk offset and merged. The planning rules are identical
// to `AsrWordGrouper.planChunks` on Android so the web/WASM fallback produces the same chunks.
import type { Line, Sec, Word } from '@s47/core';
import { r3 } from './wordsFromTokens.ts';

/** A VAD speech segment in samples. */
export interface VadSegment { start: number; n: number }
/** A decode chunk in samples: [start, end) is decoded; speech* is the unpadded VAD span. */
export interface SampleChunk { start: number; end: number; speechStart: number; speechEnd: number }

/**
 * Turn VAD segments into decode chunks: merge overlapping segments, pad each by `padSec` (never past
 * the midpoint to a neighbour, so chunks never overlap) and split chunks longer than `maxSec` into
 * equal pieces.
 */
export function planChunks(segments: readonly VadSegment[], totalSamples: number, sampleRate: number, padSec = 0.2, maxSec = 30): SampleChunk[] {
  const pad = Math.round(padSec * sampleRate), maxLen = Math.round(maxSec * sampleRate);
  const segs = segments.filter((s) => s.n > 0)
    .map((s) => ({ s: Math.max(0, s.start), e: Math.min(totalSamples, s.start + s.n) }))
    .filter((s) => s.e > s.s).sort((a, b) => a.s - b.s);
  const m: { s: number; e: number }[] = [];
  for (const s of segs) {
    const l = m[m.length - 1];
    if (l && s.s <= l.e) l.e = Math.max(l.e, s.e); else m.push({ ...s });
  }
  const out: SampleChunk[] = [];
  for (let i = 0; i < m.length; i++) {
    const prevEnd = i > 0 ? m[i - 1].e : 0, nextStart = i + 1 < m.length ? m[i + 1].s : totalSamples;
    let ps = Math.max(0, m[i].s - pad), pe = Math.min(totalSamples, m[i].e + pad);
    if (i > 0) ps = Math.max(ps, Math.floor((prevEnd + m[i].s) / 2));
    if (i + 1 < m.length) pe = Math.min(pe, Math.floor((m[i].e + nextStart) / 2));
    const len = pe - ps;
    if (len <= maxLen) { out.push({ start: ps, end: pe, speechStart: m[i].s, speechEnd: m[i].e }); continue; }
    const pieces = Math.ceil(len / maxLen), step = Math.ceil(len / pieces);
    for (let k = 0; k < pieces; k++) {
      const a = ps + k * step, b = Math.min(pe, a + step);
      out.push({ start: a, end: b, speechStart: Math.max(a, m[i].s), speechEnd: Math.min(b, m[i].e) });
    }
  }
  return out;
}

/** Fixed windows, used when VAD finds no speech at all (songs with heavy music). */
export function fixedChunks(totalSamples: number, sampleRate: number, windowSec = 28): SampleChunk[] {
  const out: SampleChunk[] = [];
  const win = Math.round(windowSec * sampleRate);
  for (let a = 0; a < totalSamples; a += win) {
    const b = Math.min(totalSamples, a + win);
    out.push({ start: a, end: b, speechStart: a, speechEnd: b });
  }
  return out;
}

/** Shift chunk-relative words by a VAD offset (seconds). */
export function offsetWords(words: readonly Word[], offset: Sec): Word[] {
  return words.map((w) => ({ ...w, t: r3(w.t + offset), e: r3(w.e + offset) }));
}

/**
 * Merge word lists from several VAD chunks given as `{ offset, words }` where words are relative to
 * their chunk. Result is time-ordered, non-overlapping, absolute.
 */
export function mergeVadOffsets(parts: readonly { offset: Sec; words: readonly Word[] }[]): Word[] {
  const shifted = [...parts].sort((a, b) => a.offset - b.offset).map((p) => offsetWords(p.words, p.offset));
  return cleanWords(shifted.flat());
}

/**
 * Normalise a word list from any ASR source: drop empty/NaN words, sort by start, clamp `e >= t`,
 * remove exact duplicates (overlapping chunk edges) and clip overlaps so `w[i].e <= w[i+1].t`.
 */
export function cleanWords(words: readonly Word[]): Word[] {
  const ws = words
    .filter((w) => w && typeof w.w === 'string' && w.w.trim() && Number.isFinite(w.t))
    .map((w) => ({ ...w, w: w.w.trim(), e: Number.isFinite(w.e) ? Math.max(w.e, w.t) : w.t }))
    .sort((a, b) => a.t - b.t || a.e - b.e);
  const out: Word[] = [];
  for (const w of ws) {
    const p = out[out.length - 1];
    if (p && p.w === w.w && Math.abs(p.t - w.t) < 0.05) { p.e = Math.max(p.e, w.e); continue; }
    if (p && p.e > w.t) p.e = Math.max(p.t, w.t);
    out.push(w);
  }
  return out;
}

const SENTENCE_PUNCT = /[.!?।॥؟]$/u;

/**
 * Split words into sentences. ASR output has no punctuation, so a sentence ends at a pause longer
 * than `gap` (default 0.35 s, BRIEF §3.5), at sentence punctuation if present (`.`, `?`, `!`, `।`),
 * or when a sentence would exceed `maxSec`.
 */
export function sentencesFromWords(words: readonly Word[], gap = 0.35, maxSec = 15): Line[] {
  const lines: Line[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    lines.push({ start: cur[0].t, end: cur[cur.length - 1].e, text: cur.map((w) => w.w).join(' '), words: cur });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (cur.length && w.t - cur[0].t > maxSec) flush();
    cur.push(w);
    const next = words[i + 1];
    // A pause is measured from the end of this word; ASR word ends run up to the next start, so
    // also accept an unusually long last token as a pause (CTC ends are "next start").
    const pause = next ? next.t - w.e : Infinity;
    const longTail = next ? (w.e - w.t) > Math.max(1.2, 6 * gap) : false;
    if (pause > gap || SENTENCE_PUNCT.test(w.w) || longTail) flush();
  }
  flush();
  return lines;
}
