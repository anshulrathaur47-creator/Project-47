// Script helpers: script detection, Devanagari-safe grapheme (aksara) segmentation, Latin-only case transforms.
// Pure, no DOM. Used by layout, pagination, typewriter reveal and the aligner.

/** Devanagari block + Devanagari Extended. */
const DEVA_RE = /[ऀ-ॿ꣠-ꣿ]/;
/** Arabic script blocks used by Urdu. */
const ARAB_RE = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
const LATIN_RE = /\p{Script=Latin}/u;

export type ScriptKind = 'deva' | 'arab' | 'latin' | 'other';

/** True when the string contains at least one Devanagari character. */
export const hasDevanagari = (s: string): boolean => DEVA_RE.test(s);
/** True when the string contains Arabic-script (Urdu) characters. */
export const hasArabic = (s: string): boolean => ARAB_RE.test(s);
/** True when the string contains Latin letters. */
export const hasLatin = (s: string): boolean => LATIN_RE.test(s);

/** Dominant script of a token (first strong letter wins; Devanagari > Arabic > Latin on ties). */
export function scriptOf(s: string): ScriptKind {
  for (const ch of s) {
    if (DEVA_RE.test(ch)) return 'deva';
    if (ARAB_RE.test(ch)) return 'arab';
    if (LATIN_RE.test(ch)) return 'latin';
  }
  return 'other';
}

const VIRAMA = 0x094d;
const ZWJ = 0x200d, ZWNJ = 0x200c;
/** Devanagari consonant (incl. nukta pre-composed forms and extended letters). */
export function isDevaConsonant(cp: number): boolean {
  return (cp >= 0x0915 && cp <= 0x0939) || (cp >= 0x0958 && cp <= 0x095f) || (cp >= 0x0978 && cp <= 0x097f);
}
/** Combining marks that never start a cluster: matras, nukta, virama, nasal signs, Vedic marks, joiners, VS. */
function isCombining(cp: number): boolean {
  if (cp >= 0x0900 && cp <= 0x0903) return true;
  if (cp >= 0x093a && cp <= 0x094f && cp !== 0x093d) return true; // matras, nukta (093C), virama (094D)
  if (cp >= 0x0951 && cp <= 0x0957) return true;
  if (cp === 0x0962 || cp === 0x0963) return true;
  if (cp === ZWJ || cp === ZWNJ) return true;
  if (cp >= 0xfe00 && cp <= 0xfe0f) return true; // variation selectors
  if (cp >= 0x1f3fb && cp <= 0x1f3ff) return true; // skin tones
  if (cp >= 0x0300 && cp <= 0x036f) return true; // Latin combining diacritics
  if (cp >= 0x064b && cp <= 0x065f) return true; // Arabic harakat
  if (cp === 0x0670) return true;
  return false;
}

/**
 * Split text into user-perceived clusters. Devanagari conjuncts (C + ् + C ...) and their matras are
 * always kept together ("वक्त" → ["व", "क्त"], "स्त्री" → ["स्त्री"]), independent of the ICU version of
 * the platform (older Android WebViews split conjuncts). Emoji ZWJ sequences stay together too.
 */
export function clusters(text: string): string[] {
  const out: string[] = [];
  const cps = Array.from(text);
  let cur = '';
  let prevCp = -1, prevPrevCp = -1;
  for (const ch of cps) {
    const cp = ch.codePointAt(0)!;
    const joinVirama = isDevaConsonant(cp) && (prevCp === VIRAMA || (prevCp === ZWJ && prevPrevCp === VIRAMA));
    const joinZwjEmoji = prevCp === ZWJ && cp > 0x2000; // emoji ZWJ sequence
    const regionalPair = cp >= 0x1f1e6 && cp <= 0x1f1ff && prevCp >= 0x1f1e6 && prevCp <= 0x1f1ff && Array.from(cur).length === 1;
    if (cur !== '' && (isCombining(cp) || joinVirama || joinZwjEmoji || regionalPair || cp === 0x20e3)) cur += ch;
    else { if (cur !== '') out.push(cur); cur = ch; }
    prevPrevCp = prevCp; prevCp = cp;
  }
  if (cur !== '') out.push(cur);
  return out;
}

/** Number of user-perceived characters (clusters). Used for cps and max-chars rules. */
export function clusterCount(text: string): number { return clusters(text).length; }

/**
 * Break a long token into pieces of at most `maxClusters` clusters without ever splitting a
 * Devanagari conjunct or a base+matra pair.
 */
export function breakAtClusters(text: string, maxClusters: number): string[] {
  const cl = clusters(text);
  const n = Math.max(1, Math.floor(maxClusters));
  const out: string[] = [];
  for (let i = 0; i < cl.length; i += n) out.push(cl.slice(i, i + n).join(''));
  return out;
}

/** Uppercase Latin letters only; Devanagari/Urdu/emoji are left untouched (no locale surprises). */
export function upperLatin(s: string): string { return s.replace(/\p{Script=Latin}+/gu, (m) => m.toUpperCase()); }
/** Lowercase Latin letters only. */
export function lowerLatin(s: string): string { return s.replace(/\p{Script=Latin}+/gu, (m) => m.toLowerCase()); }

export type TextTransform = 'none' | 'upper' | 'lower' | 'sentence';
/** Apply a style's text transform (Latin only). 'sentence' capitalises the first Latin letter. */
export function applyTransform(s: string, tr: TextTransform | undefined, isFirstWord = false): string {
  switch (tr) {
    case 'upper': return upperLatin(s);
    case 'lower': return lowerLatin(s);
    case 'sentence': return isFirstWord ? s.replace(/\p{Script=Latin}/u, (m) => m.toUpperCase()) : s;
    default: return s;
  }
}

/** Trailing punctuation that ends a sentence/phrase (Latin, Devanagari danda, Urdu). */
export const SENTENCE_END_RE = /[.!?।॥؟۔…]["'”’)\]]*$/;
export const PHRASE_END_RE = /[,;:،؛—–-]["'”’)\]]*$/;

/** Strip surrounding punctuation from a token (keeps inner apostrophes/hyphens). */
export function stripPunct(s: string): string {
  return s.replace(/^[\s"'“”‘’()[\]{}«»¿¡.,;:!?।॥؟۔،…—–-]+|[\s"'“”‘’()[\]{}«».,;:!?।॥؟۔،…—–-]+$/g, '');
}

/**
 * Normalise a token for dictionary/key-word matching: NFC, Latin lowercase, no punctuation,
 * Devanagari nukta / chandrabindu / anusvara / visarga removed and pre-composed nukta letters decomposed.
 */
export function normalizeToken(s: string): string {
  const nfd = stripPunct(s).normalize('NFD'); // क़ (0958) → क + ़
  return nfd.replace(/[़ऀँंः‌‍]/g, '').toLowerCase().normalize('NFC');
}
