// Filler-word detection from ASR words (BRIEF §1.7): um, uh, matlab, haan, like, basically, toh …
// Pure hesitation sounds are always fillers; discourse words ("matlab", "like", "toh") only when
// they stand apart (pause before/after, or sentence start), so content uses are kept.
import type { Sec, Word } from '@s47/core';

export type FillerKind = 'hesitation' | 'discourse' | 'repeat';

export interface FillerHit {
  /** Index into the input words. */
  index: number;
  word: string;
  start: Sec; end: Sec;
  kind: FillerKind;
  /** 0..1 */
  confidence: number;
}

export interface FillerOptions {
  /** Also flag discourse words without a pause around them. Default false. */
  aggressive?: boolean;
  /** Pause that isolates a discourse word (s). Default 0.15. */
  pause?: Sec;
  /** Flag immediate word repetitions ("main main") as fillers. Default true. */
  repeats?: boolean;
  /** Extra filler words (normalised, lower-case Latin or Devanagari). */
  extra?: string[];
  /** Minimum confidence to report. Default 0.5. */
  minConfidence?: number;
}

/** Hesitation sounds (Latin + Devanagari spellings). Elongations ("ummm", "aaa") are normalised first. */
export const HESITATIONS: ReadonlySet<string> = new Set([
  'um', 'umm', 'uh', 'uhh', 'uhm', 'hmm', 'hm', 'mm', 'er', 'erm', 'ah', 'aa', 'eh', 'ehh', 'ahh', 'ooh',
  'उम', 'उम्म', 'अ', 'आ', 'आं', 'अं', 'हम्म', 'ह्म्म', 'हम्', 'ए', 'एह', 'उह', 'ऊं', 'उं', 'म्म',
]);
/** Discourse fillers common in Hinglish speech. */
export const DISCOURSE: ReadonlySet<string> = new Set([
  'matlab', 'matlb', 'haan', 'han', 'haa', 'like', 'basically', 'toh', 'to', 'actually', 'yaani', 'yani', 'bas', 'na', 'acha', 'achha', 'accha', 'okay', 'ok', 'so', 'right', 'literally',
  'मतलब', 'हाँ', 'हां', 'हा', 'तो', 'यानी', 'यानि', 'बस', 'ना', 'अच्छा', 'बेसिकली', 'लाइक', 'एक्चुअली', 'ओके',
]);
/** Two-word discourse fillers. */
const PHRASES: ReadonlyArray<[string, string]> = [['you', 'know'], ['i', 'mean'], ['kya', 'hai'], ['kya', 'bolte'], ['क्या', 'है'], ['sort', 'of'], ['kind', 'of']];

/** Lower-case, strip punctuation, collapse elongated letters ("ummmm" → "umm", "aaaa" → "aa"). */
export function normalizeWord(w: string): string {
  const s = w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  return s.replace(/(\p{L})\1{2,}/gu, '$1$1');
}

function isHesitation(n: string): boolean {
  if (HESITATIONS.has(n)) return true;
  // other elongated spellings made of u/a/e + h/m ("uhmm", "aah", "mmm", "erm")
  return /^(u+h*m*|a+h+|e+h+|h*m{2,}|e+r+m*|u+m+)$/.test(n);
}

/** Find filler words in an ASR word list (times in any consistent unit, usually seconds). */
export function detectFillers(words: Word[], opts: FillerOptions = {}): FillerHit[] {
  const pause = opts.pause ?? 0.15, minConf = opts.minConfidence ?? 0.5;
  const extra = new Set((opts.extra ?? []).map(normalizeWord));
  const norm = words.map((w) => normalizeWord(w.w));
  const hits: FillerHit[] = [];
  const taken = new Set<number>();
  const gapBefore = (i: number) => (i === 0 ? Infinity : words[i].t - words[i - 1].e);
  const gapAfter = (i: number) => (i === words.length - 1 ? Infinity : words[i + 1].t - words[i].e);
  const push = (i: number, kind: FillerKind, confidence: number, end = words[i].e) => {
    if (confidence < minConf || taken.has(i)) return;
    taken.add(i);
    hits.push({ index: i, word: words[i].w, start: words[i].t, end, kind, confidence });
  };
  for (let i = 0; i < words.length; i++) {
    const n = norm[i];
    if (!n) continue;
    // ASR confidence lowers our confidence a little (low-confidence words are often mumbles)
    const asr = words[i].conf;
    const boost = asr !== undefined && asr < 0.5 ? 0.05 : 0;
    if (isHesitation(n) || extra.has(n)) { push(i, 'hesitation', Math.min(1, 0.95 + boost)); continue; }
    // two-word phrases
    const nxt = norm[i + 1];
    const phrase = nxt !== undefined && PHRASES.some(([a, b]) => a === n && b === nxt);
    const isolated = gapBefore(i) >= pause || gapAfter(phrase ? i + 1 : i) >= pause;
    if (phrase) {
      const conf = isolated ? 0.7 : opts.aggressive ? 0.55 : 0.4;
      if (conf >= minConf) { push(i, 'discourse', conf, words[i + 1].e); taken.add(i + 1); i++; }
      continue;
    }
    if (DISCOURSE.has(n)) {
      // "to"/"so"/"na"/"bas" are very often content words: need a pause on both sides.
      const weak = ['to', 'so', 'na', 'bas', 'ok', 'okay', 'right', 'ना', 'बस'].includes(n);
      const both = gapBefore(i) >= pause && gapAfter(i) >= pause;
      let conf = weak ? (both ? 0.65 : 0.3) : isolated ? 0.75 : 0.45;
      if (opts.aggressive) conf += 0.15;
      push(i, 'discourse', Math.min(1, conf));
      continue;
    }
    if ((opts.repeats ?? true) && i > 0 && n === norm[i - 1] && n.length > 0 && words[i].t - words[i - 1].e < 0.4) {
      // keep the second instance (usually the fluent one), drop the first
      push(i - 1, 'repeat', 0.7);
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/**
 * Cut ranges for fillers: each filler's span extended to the neighbouring words by up to
 * `bridge` seconds so the remaining pause is natural (half of each gap is kept).
 */
export function fillerRanges(words: Word[], hits: FillerHit[], bridge: Sec = 0.12): [Sec, Sec][] {
  return hits.map((h) => {
    const lastIdx = words.findIndex((w, k) => k >= h.index && Math.abs(w.e - h.end) < 1e-9);
    const prevEnd = h.index > 0 ? words[h.index - 1].e : -Infinity;
    const nextStart = lastIdx >= 0 && lastIdx + 1 < words.length ? words[lastIdx + 1].t : Infinity;
    // no neighbour (first / last word): extend by the full bridge (Infinity arithmetic would give NaN)
    const a = Number.isFinite(prevEnd) ? Math.max(h.start - bridge, prevEnd + Math.max(0, (h.start - prevEnd) / 2)) : h.start - bridge;
    const b = Number.isFinite(nextStart) ? Math.min(h.end + bridge, nextStart - Math.max(0, (nextStart - h.end) / 2)) : h.end + bridge;
    return [Math.max(0, Math.min(a, h.start)), Math.max(b, h.end)] as [Sec, Sec];
  });
}
