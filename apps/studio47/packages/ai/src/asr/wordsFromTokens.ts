// Token → word grouping for sherpa-onnx CTC output (Omnilingual 300M).
//
// sherpa-onnx `OfflineRecognizer.getResult()` returns `tokens[]` (mostly single characters for the
// omnilingual model, or SentencePiece pieces with a leading '▁' for BPE models) and `timestamps[]`
// (start time of each token in seconds, relative to the decoded chunk). Words are rebuilt here.
//
// The rules are shared byte-for-byte with the Android Kotlin `AsrWordGrouper` and the desktop
// utility process so that all three platforms produce identical words for the same audio:
//  - a token that is ' ' or starts with '▁' / whitespace starts a new word;
//  - word.t = first token timestamp + chunk offset;
//  - word.e = the next word's t, or `segEnd` (the VAD speech end of the chunk) for the last word,
//    but never shorter than `minWordSec` past its start;
//  - empty words are dropped and times are rounded to milliseconds.
import type { Sec, Word } from '@s47/core';

/** SentencePiece word-boundary mark. */
export const SPACE_MARK = '▁';

/** Round to milliseconds (the precision every platform reports). */
export const r3 = (x: number): number => Math.round(x * 1000) / 1000;

function isBoundary(tok: string): boolean {
  return tok === ' ' || tok.startsWith(SPACE_MARK) || /^\s/.test(tok);
}
function stripMarks(tok: string): string {
  return tok.replace(/^[▁\s]+/, '').replace(/[▁\s]+$/, '');
}

/**
 * Group sherpa CTC tokens into words with absolute times.
 *
 * @param tokens     Token strings from `getResult().tokens`.
 * @param timestamps Token start times (seconds, chunk-relative). Missing entries count as 0.
 * @param segOffset  Absolute start of the decoded chunk in the source (seconds).
 * @param segEnd     Absolute end of speech in the chunk (seconds): the last word ends here.
 * @param minWordSec Minimum duration of the last word when `segEnd` is too early (default 0.1 s).
 * @returns Words in time order, `t`/`e` in absolute seconds, rounded to ms.
 *
 * @example
 * wordsFromTokens(['ए','क',' ','व','क','्','त'], [0.04,0.12,0.18,0.2,0.3,0.34,0.36], 0, 0.6)
 * // → [{ w: 'एक', t: 0.04, e: 0.2 }, { w: 'वक्त', t: 0.2, e: 0.6 }]
 */
export function wordsFromTokens(
  tokens: readonly string[],
  timestamps: ArrayLike<number>,
  segOffset: Sec = 0,
  segEnd: Sec = 0,
  minWordSec = 0.1,
): Word[] {
  const raw: { w: string; t: number }[] = [];
  let cur: { w: string; t: number } | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i] ?? '';
    const t = (i < timestamps.length ? Number(timestamps[i]) || 0 : 0) + segOffset;
    const text = stripMarks(tok);
    if (isBoundary(tok)) {
      if (cur) raw.push(cur);
      cur = text ? { w: text, t } : null;
    } else if (!cur) {
      cur = text ? { w: text, t } : null;
    } else {
      cur.w += text;
    }
  }
  if (cur) raw.push(cur);
  const words = raw.map((x) => ({ w: x.w.trim(), t: x.t })).filter((x) => x.w.length > 0);
  const out: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    let e = i + 1 < words.length ? words[i + 1].t : Math.max(segEnd, words[i].t + minWordSec);
    if (e < words[i].t) e = words[i].t;
    out.push({ w: words[i].w, t: r3(words[i].t), e: r3(e) });
  }
  return out;
}

/** One decoded chunk as reported by a native recogniser (sherpa `getResult()` plus its placement). */
export interface TokenChunk {
  tokens: readonly string[];
  timestamps: ArrayLike<number>;
  /** Absolute start of the decoded audio (seconds). */
  offsetSec: Sec;
  /** Absolute end of speech in the chunk (seconds); defaults to the last token + 0.1 s. */
  speechEndSec?: Sec;
}

/**
 * Merge per-chunk word lists into one time-ordered list. Words that start before the previous word
 * (chunk overlap) are dropped and the previous word is clipped so words never overlap.
 * Mirrors `mergeChunks` of the Kotlin/desktop path.
 */
export function mergeWordLists(lists: readonly (readonly Word[])[]): Word[] {
  const out: Word[] = [];
  for (const l of lists) {
    for (const w of l) {
      const p = out[out.length - 1];
      if (p) {
        if (w.t < p.t) continue;
        if (p.e > w.t) p.e = w.t;
      }
      out.push({ ...w });
    }
  }
  return out;
}

/** Group every chunk's tokens and merge: the full sherpa result → words. */
export function wordsFromChunks(chunks: readonly TokenChunk[]): Word[] {
  const lists = [...chunks]
    .sort((a, b) => a.offsetSec - b.offsetSec)
    .map((c) => {
      const n = Math.min(c.tokens.length, c.timestamps.length);
      const lastT = n > 0 ? Number(c.timestamps[n - 1]) + c.offsetSec : c.offsetSec;
      return wordsFromTokens(c.tokens, c.timestamps, c.offsetSec, c.speechEndSec ?? lastT + 0.1);
    });
  return mergeWordLists(lists);
}
