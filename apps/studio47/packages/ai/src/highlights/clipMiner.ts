// Clip Miner: find the best 20–60 s short-form clips inside a long talk (BRIEF §1.8).
//
// Candidates start at a sentence start and end at a sentence end (sentences from ASR words, split
// at pauses), lasting `minSec`..`maxSec`. Each candidate is scored on four 0..1 parts:
//   score = 0.35·hook + 0.25·energy + 0.2·density + 0.2·completeness
//  - hook:         hook keywords / numbers / question opener in the first 3 s (60%) + hook rate in the body (40%);
//  - energy:       mean RMS loudness of the clip on the recording's own p10..p95 scale;
//  - density:      words per second (vs 3 wps) and the share of time with speech;
//  - completeness: starts after a pause and not on a connective, ends after a pause/punctuation.
// The top clips are picked greedily without overlap.
import type { Line, Sec, Word } from '@s47/core';
import { sentencesFromWords } from '../asr/vadChunk.ts';

/** Hook phrases (Hinglish in Roman script, Devanagari and English). Matched on normalised words. */
export const HOOK_KEYWORDS: readonly string[] = [
  // Hinglish (Roman)
  'raaz', 'raz', 'sach', 'sachai', 'galti', 'galtiyan', 'kabhi', 'kabhi nahi', 'kyun', 'kyu', 'kaise', 'sabse', 'sabse bada', 'paisa', 'paise',
  'crore', 'karod', 'lakh', 'rupaye', 'khatarnak', 'zaroori', 'jaruri', 'asli', 'jhooth', 'jhoot', 'yakeen', 'dhyan', 'suno', 'suniye', 'dekho',
  'ruko', 'ruk jao', 'pehli baar', 'kya aap jaante', 'aapko pata', 'koi nahi batata', 'hairaan', 'shocking', 'viral', 'trick', 'jugaad',
  'pakka', 'guarantee', 'free', 'muft', 'nuksaan', 'fayda', 'kamai', 'secret', 'sikret',
  // Devanagari
  'राज़', 'राज', 'रहस्य', 'सच', 'सच्चाई', 'गलती', 'ग़लती', 'कभी', 'कभी नहीं', 'क्यों', 'क्यूँ', 'कैसे', 'सबसे', 'पैसा', 'पैसे', 'करोड़', 'लाख',
  'रुपये', 'खतरनाक', 'ख़तरनाक', 'ज़रूरी', 'जरूरी', 'असली', 'झूठ', 'यकीन', 'यक़ीन', 'ध्यान', 'सुनो', 'सुनिए', 'देखो', 'रुको', 'पहली बार',
  'क्या आप जानते', 'आपको पता', 'हैरान', 'वायरल', 'जुगाड़', 'पक्का', 'फ्री', 'मुफ्त', 'नुकसान', 'फायदा', 'कमाई', 'सीक्रेट', 'दर्द',
  // English
  'secret', 'truth', 'mistake', 'mistakes', 'never', 'why', 'how', 'best', 'worst', 'biggest', 'first time', 'money', 'million', 'billion',
  'dangerous', 'important', 'stop', 'wait', 'listen', 'nobody', 'no one tells', 'did you know', 'real', 'fake', 'lie', 'hack', 'tip', 'tips',
  'problem', 'solution', 'proven', 'insane', 'crazy', 'unbelievable', 'warning', 'guaranteed', 'actually', 'here is why', 'the reason',
];

/** Sentence openers that make a clip feel cut mid-thought. */
export const CONNECTIVES: readonly string[] = [
  'aur', 'toh', 'to', 'lekin', 'par', 'magar', 'kyunki', 'phir', 'fir', 'isliye', 'matlab', 'waise', 'bhi', 'ki', 'jo',
  'और', 'तो', 'लेकिन', 'पर', 'मगर', 'क्योंकि', 'फिर', 'इसलिए', 'मतलब', 'वैसे', 'कि', 'जो',
  'and', 'so', 'but', 'because', 'then', 'also', 'which', 'or', 'that',
];

/** Lower-case, drop nukta / punctuation / zero-width chars so keyword matching is spelling-tolerant. */
export function normWord(w: string): string {
  return w.toLowerCase().normalize('NFC').replace(/़/g, '').replace(/[​-‍﻿]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
}

interface KeywordIndex { maxLen: number; set: Set<string> }
function buildIndex(list: readonly string[]): KeywordIndex {
  const set = new Set<string>();
  let maxLen = 1;
  for (const k of list) {
    const parts = k.split(/\s+/).map(normWord).filter(Boolean);
    if (!parts.length) continue;
    set.add(parts.join(' ')); maxLen = Math.max(maxLen, parts.length);
  }
  return { set, maxLen };
}
const HOOK_INDEX = buildIndex(HOOK_KEYWORDS);
const CONNECTIVE_SET = new Set(CONNECTIVES.map(normWord));

/** Indices (into `words`) of words that start a hook phrase, with the phrase length. */
export function hookHits(words: readonly Word[], keywords: readonly string[] = HOOK_KEYWORDS): { i: number; n: number; phrase: string }[] {
  const idx = keywords === HOOK_KEYWORDS ? HOOK_INDEX : buildIndex(keywords);
  const norm = words.map((w) => normWord(w.w));
  const out: { i: number; n: number; phrase: string }[] = [];
  for (let i = 0; i < norm.length; i++) {
    if (!norm[i]) continue;
    let matched = 0;
    for (let n = Math.min(idx.maxLen, norm.length - i); n >= 1; n--) {
      const ph = norm.slice(i, i + n).join(' ');
      if (idx.set.has(ph)) { out.push({ i, n, phrase: words.slice(i, i + n).map((w) => w.w).join(' ') }); matched = n; break; }
    }
    // numbers ("3 tips", "₹500", "१०") are hooks too
    if (!matched && /^\p{Nd}/u.test(norm[i])) out.push({ i, n: 1, phrase: words[i].w });
    if (matched > 1) i += matched - 1;
  }
  return out;
}

/** RMS loudness envelope in dBFS (`hop` seconds per value). */
export interface RmsEnvelope { hop: Sec; db: Float32Array }

/** RMS envelope of mono samples (dBFS, floor −90). */
export function rmsEnvelope(samples: Float32Array, sampleRate: number, hop: Sec = 0.05): RmsEnvelope {
  const n = Math.max(1, Math.round(hop * sampleRate));
  const frames = Math.max(1, Math.ceil(samples.length / n));
  const db = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0; const a = f * n, b = Math.min(samples.length, a + n);
    for (let i = a; i < b; i++) s += samples[i] * samples[i];
    const rms = Math.sqrt(s / Math.max(1, b - a));
    db[f] = rms > 0 ? Math.max(-90, 20 * Math.log10(rms)) : -90;
  }
  return { hop, db };
}

/** Mean loudness (dB) of [a, b) from an envelope; NaN when out of range. */
export function meanDb(env: RmsEnvelope, a: Sec, b: Sec): number {
  const i0 = Math.max(0, Math.floor(a / env.hop)), i1 = Math.min(env.db.length, Math.ceil(b / env.hop));
  if (i1 <= i0) return NaN;
  // mean of power, back to dB (loud passages dominate, like perceived energy)
  let p = 0; for (let i = i0; i < i1; i++) p += 10 ** (env.db[i] / 10);
  return 10 * Math.log10(p / (i1 - i0));
}

export interface ClipMinerOptions {
  minSec?: Sec; maxSec?: Sec;
  /** How many clips to return (default 5). */
  count?: number;
  /** Pause that splits sentences (default 0.5 s: clip boundaries want real pauses). */
  sentenceGap?: Sec;
  rms?: RmsEnvelope;
  keywords?: readonly string[];
  /** Score weights (default 0.35 / 0.25 / 0.2 / 0.2). */
  weights?: { hook: number; energy: number; density: number; completeness: number };
  /** Allowed overlap between picked clips as a fraction of the shorter one (default 0). */
  maxOverlap?: number;
}

export interface Highlight {
  start: Sec; end: Sec; score: number;
  parts: { hook: number; energy: number; density: number; completeness: number };
  hooks: string[];
  /** First words, as a title for the UI. */
  title: string;
  text: string;
  /** Index range of sentences used. */
  sentences: [number, number];
}

const SENT_END = /[.!?।॥؟]$/u;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Loudness of `x` (dB) on the recording's own scale: 0 at the 10th percentile frame, 1 at the 95th.
 * Robust to silence-heavy recordings and to ties (unlike a raw percentile rank).
 */
function energyScale(sorted: Float32Array, x: number): number {
  if (!sorted.length) return 0.5;
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];
  const lo = q(0.1), hi = q(0.95);
  if (hi - lo < 1e-6) return 0.5;
  return clamp01((x - lo) / (hi - lo));
}

/** Score one span of sentences. Exposed for tests and the UI ("why this clip"). */
export function scoreSpan(lines: readonly Line[], i: number, j: number, ctx: { prevEnd: Sec; nextStart: Sec; rms?: RmsEnvelope; sortedDb?: Float32Array; keywords?: readonly string[]; weights?: ClipMinerOptions['weights'] }): Highlight {
  const start = lines[i].start, end = lines[j].end, dur = Math.max(1e-3, end - start);
  const words = lines.slice(i, j + 1).flatMap((l) => l.words);
  // hook: the opening 3 s matter most (60%), the rest of the clip keeps attention (40%)
  const hits = hookHits(words, ctx.keywords);
  let openPts = 0, bodyHits = 0;
  for (const h of hits) { if (words[h.i].t - start < 3) openPts += 3; else bodyHits++; }
  const firstQ = /[?؟]$/.test(lines[i].text) || /^(kya|kyun|kaise|क्या|क्यों|कैसे|why|how|what|did)(?=[\s?؟]|$)/iu.test(lines[i].text);
  if (firstQ) openPts += 4; // a question opener is the strongest short-form hook
  const hook = 0.6 * (1 - Math.exp(-openPts / 4)) + 0.4 * (1 - Math.exp(-(bodyHits / dur) * 10 / 3));
  // energy
  let energy = 0.5;
  if (ctx.rms && ctx.sortedDb?.length) { const m = meanDb(ctx.rms, start, end); if (Number.isFinite(m)) energy = energyScale(ctx.sortedDb, m); }
  // density
  let speech = 0; for (const w of words) speech += Math.min(1.2, Math.max(0, w.e - w.t));
  const wps = words.length / dur;
  const density = 0.5 * clamp01(wps / 3) + 0.5 * clamp01(speech / dur / 0.85);
  // completeness
  const openPause = start - ctx.prevEnd, closePause = ctx.nextStart - end;
  const firstWord = normWord(words[0]?.w ?? '');
  let completeness = 0;
  completeness += openPause >= 0.6 || i === 0 ? 0.4 : openPause >= 0.35 ? 0.2 : 0;
  completeness += closePause >= 0.6 || SENT_END.test(lines[j].text) || !Number.isFinite(closePause) ? 0.4 : closePause >= 0.35 ? 0.2 : 0;
  completeness += CONNECTIVE_SET.has(firstWord) ? 0 : 0.2;
  const W = ctx.weights ?? { hook: 0.35, energy: 0.25, density: 0.2, completeness: 0.2 };
  const score = W.hook * hook + W.energy * energy + W.density * density + W.completeness * completeness;
  const text = words.map((w) => w.w).join(' ');
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return {
    start: r(start), end: r(end), score: r(score), parts: { hook: r(hook), energy: r(energy), density: r(density), completeness: r(completeness) },
    hooks: hits.map((h) => h.phrase), title: words.slice(0, 7).map((w) => w.w).join(' '), text, sentences: [i, j],
  };
}

/** Mine highlight clips from words (source time). Returns up to `count` clips, best first. */
export function mineClips(words: readonly Word[], o: ClipMinerOptions = {}): Highlight[] {
  const minSec = o.minSec ?? 20, maxSec = o.maxSec ?? 60, count = o.count ?? 5;
  const lines = sentencesFromWords(words, o.sentenceGap ?? 0.5, maxSec / 2);
  if (!lines.length) return [];
  const sortedDb = o.rms ? Float32Array.from(o.rms.db).sort() : undefined;
  const cands: Highlight[] = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i; j < lines.length; j++) {
      const d = lines[j].end - lines[i].start;
      if (d > maxSec + 1e-6) break;
      if (d < minSec - 1e-6) continue;
      cands.push(scoreSpan(lines, i, j, {
        prevEnd: i > 0 ? lines[i - 1].end : -Infinity, nextStart: j + 1 < lines.length ? lines[j + 1].start : Infinity,
        rms: o.rms, sortedDb, keywords: o.keywords, weights: o.weights,
      }));
    }
  }
  // Short recordings: one clip of everything, so the tool always returns something useful.
  if (!cands.length) {
    const total = lines[lines.length - 1].end - lines[0].start;
    if (total > 0) cands.push(scoreSpan(lines, 0, lines.length - 1, { prevEnd: -Infinity, nextStart: Infinity, rms: o.rms, sortedDb, keywords: o.keywords, weights: o.weights }));
  }
  // best score first; ties → closer to 35 s (the sweet spot for Reels), then earlier
  cands.sort((a, b) => b.score - a.score || Math.abs(a.end - a.start - 35) - Math.abs(b.end - b.start - 35) || a.start - b.start);
  const maxOv = o.maxOverlap ?? 0;
  const picked: Highlight[] = [];
  for (const c of cands) {
    if (picked.length >= count) break;
    const clash = picked.some((p) => {
      const ov = Math.min(p.end, c.end) - Math.max(p.start, c.start);
      return ov > maxOv * Math.min(p.end - p.start, c.end - c.start) + 1e-6;
    });
    if (!clash) picked.push(c);
  }
  return picked;
}
