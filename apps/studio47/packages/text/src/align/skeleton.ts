// Romanised consonant skeletons for Devanagari, Urdu (Arabic script) and Latin/Hinglish tokens.
//
// Every script is mapped to the same small alphabet of consonant CLASSES, so "वक़्त", "وقت" and
// "waqt" all become "VKT". Vowels are dropped (they are what ASR and spellings disagree on most),
// except a word-initial vowel which becomes "A" so vowel-initial words are not empty.
// Weak classes (H, Y, V, A) are cheap to insert/delete in the edit distance because they are
// often vowels or silent in one script and consonants in another (و = v/o/u, ی = y/i/e, ہ = h/a).

/** Consonant class alphabet. */
export type SkelChar = 'K' | 'G' | 'C' | 'J' | 'T' | 'D' | 'R' | 'N' | 'P' | 'B' | 'M' | 'Y' | 'L' | 'V' | 'S' | 'H' | 'A';

const WEAK = new Set<string>(['H', 'Y', 'V', 'A']);
/** Pairs of classes that are commonly confused (voicing, nukta, regional pronunciation). */
const NEAR = new Set<string>(['TD', 'DT', 'KG', 'GK', 'PB', 'BP', 'CJ', 'JC', 'SJ', 'JS', 'BV', 'VB', 'RD', 'DR', 'NM', 'MN', 'YJ', 'JY', 'SC', 'CS', 'RL', 'LR', 'KH', 'HK']);

// ---------------------------------------------------------------- Devanagari
const DEVA: Record<string, SkelChar> = {
  'क': 'K', 'ख': 'K', 'ग': 'G', 'घ': 'G', 'ङ': 'N',
  'च': 'C', 'छ': 'C', 'ज': 'J', 'झ': 'J', 'ञ': 'N',
  'ट': 'T', 'ठ': 'T', 'ड': 'D', 'ढ': 'D', 'ण': 'N',
  'त': 'T', 'थ': 'T', 'द': 'D', 'ध': 'D', 'न': 'N',
  'प': 'P', 'फ': 'P', 'ब': 'B', 'भ': 'B', 'म': 'M',
  'य': 'Y', 'र': 'R', 'ल': 'L', 'ळ': 'L', 'व': 'V',
  'श': 'S', 'ष': 'S', 'स': 'S', 'ह': 'H',
  // pre-composed nukta letters
  'क़': 'K', 'ख़': 'K', 'ग़': 'G', 'ज़': 'J', 'ड़': 'R', 'ढ़': 'R', 'फ़': 'P', 'य़': 'Y',
  // anusvara / chandrabindu: nasal
  'ं': 'N', 'ँ': 'N',
};
/** Consonant + nukta combos that change class (decomposed input). */
const DEVA_NUKTA: Record<string, SkelChar> = { 'ड': 'R', 'ढ': 'R', 'ज': 'J', 'फ': 'P', 'क': 'K', 'ख': 'K', 'ग': 'G' };
const DEVA_IND_VOWEL = /[ऄ-औॠॡॲ-ॷ]/;

// ---------------------------------------------------------------- Urdu
const URDU: Record<string, SkelChar | ''> = {
  'ب': 'B', 'پ': 'P', 'ت': 'T', 'ٹ': 'T', 'ث': 'S', 'ج': 'J', 'چ': 'C', 'ح': 'H', 'خ': 'K',
  'د': 'D', 'ڈ': 'D', 'ذ': 'J', 'ر': 'R', 'ڑ': 'R', 'ز': 'J', 'ژ': 'J', 'س': 'S', 'ش': 'S',
  'ص': 'S', 'ض': 'J', 'ط': 'T', 'ظ': 'J', 'ع': '', 'غ': 'G', 'ف': 'P', 'ق': 'K', 'ک': 'K', 'ك': 'K',
  'گ': 'G', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ں': 'N', 'و': 'V', 'ؤ': 'V', 'ہ': 'H', 'ه': 'H', 'ۂ': 'H', 'ۃ': 'H', 'ة': 'H',
  'ھ': '', 'ء': '', 'ی': 'Y', 'ي': 'Y', 'ى': 'Y', 'ے': 'Y', 'ۓ': 'Y', 'ئ': 'Y',
};
const URDU_VOWEL_INITIAL = /^[اآأإعۓ]/;

// ---------------------------------------------------------------- Latin / Hinglish
const LATIN_DIGRAPHS: [string, SkelChar][] = [
  ['chh', 'C'], ['ch', 'C'], ['sh', 'S'], ['kh', 'K'], ['gh', 'G'], ['jh', 'J'], ['zh', 'J'], ['th', 'T'], ['dh', 'D'],
  ['ph', 'P'], ['bh', 'B'], ['rh', 'R'], ['ck', 'K'], ['qu', 'K'],
];
const LATIN: Record<string, SkelChar | 'X'> = {
  k: 'K', q: 'K', c: 'K', x: 'X', g: 'G', j: 'J', z: 'J', t: 'T', d: 'D', n: 'N', p: 'P', f: 'P', b: 'B', m: 'M',
  y: 'Y', l: 'L', v: 'V', w: 'V', s: 'S', h: 'H', r: 'R',
};

/**
 * Consonant skeleton of one token in any of the three scripts (mixed tokens are handled char by char).
 * Adjacent duplicates collapse ("pakka" → "PK", "बच्चा" → "BC").
 *
 * @example skeleton('वक़्त') === skeleton('وقت') === skeleton('waqt') // 'VKT'
 */
export function skeleton(token: string): string {
  const s = token.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  const out: string[] = [];
  const push = (c: string) => { if (c && out[out.length - 1] !== c) out.push(c); };
  const cps = Array.from(s);
  // word-initial vowel marker
  if (cps.length) {
    const f = cps[0];
    if (DEVA_IND_VOWEL.test(f) || URDU_VOWEL_INITIAL.test(f) || /[aeiou]/.test(f)) out.push('A');
  }
  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x0900 && cp <= 0x097f) {
      const next = cps[i + 1];
      if (next === '़' && DEVA_NUKTA[ch]) { push(DEVA_NUKTA[ch]); i++; continue; }
      const m = DEVA[ch];
      if (m) push(m);
      continue;
    }
    if (cp >= 0x0600 && cp <= 0x06ff) {
      const m = URDU[ch];
      if (m) push(m);
      continue;
    }
    if (/[a-z]/.test(ch)) {
      let matched = false;
      for (const [dg, cls] of LATIN_DIGRAPHS) {
        if (s.startsWith(dg, latinIndex(cps, i))) {
          push(cls); i += dg.length - 1; matched = true; break;
        }
      }
      if (matched) continue;
      const m = LATIN[ch];
      if (m === 'X') { push('K'); push('S'); } else if (m) push(m);
      continue;
    }
    if (/\p{N}/u.test(ch)) push(ch); // digits kept literally
  }
  return out.join('');
}
// code-point index → UTF-16 index (only needed for startsWith on the normalised string)
function latinIndex(cps: string[], i: number): number { let n = 0; for (let k = 0; k < i; k++) n += cps[k].length; return n; }

/** Weight of a skeleton char (weak classes count less). */
export const charWeight = (c: string): number => (WEAK.has(c) ? 0.4 : 1);
/** Total weight of a skeleton (used as the edit-distance normaliser). */
export function skeletonWeight(sk: string): number { let w = 0; for (const c of sk) w += charWeight(c); return w; }

function subCost(a: string, b: string): number {
  if (a === b) return 0;
  if (NEAR.has(a + b)) return 0.4;
  if (WEAK.has(a) || WEAK.has(b)) return 0.7;
  return 1;
}

// Reused DP rows: the aligner calls this millions of times on long scripts, so no per-call allocation.
let rowA = new Float64Array(64), rowB = new Float64Array(64);

/** Weighted Levenshtein distance between two skeletons (weak chars cheap to insert/delete). */
export function skeletonDistance(a: string, b: string): number {
  const n = a.length, m = b.length;
  if (rowA.length < m + 1) { rowA = new Float64Array(2 * (m + 1)); rowB = new Float64Array(2 * (m + 1)); }
  let prev = rowA, cur = rowB;
  prev[0] = 0;
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + charWeight(b[j - 1]);
  for (let i = 1; i <= n; i++) {
    const ai = a[i - 1], wa = charWeight(ai);
    cur[0] = prev[0] + wa;
    for (let j = 1; j <= m; j++) {
      const bj = b[j - 1];
      cur[j] = Math.min(prev[j] + wa, cur[j - 1] + charWeight(bj), prev[j - 1] + subCost(ai, bj));
    }
    const t = prev; prev = cur; cur = t;
  }
  return prev[m];
}

/**
 * Upper bound of `skeletonSimilarity` from the skeleton weights alone. Every edit operation changes
 * the weight difference by at most 1.5x its cost (the cheapest weak/strong substitution, a NEAR pair
 * such as K/H, costs 0.4 for a 0.6 weight change), so distance >= |wa - wb| / 1.5.
 */
export function similarityUpperBound(wa: number, wb: number): number {
  const den = Math.max(wa, wb);
  if (den === 0) return 0.5;
  return Math.max(0, 1 - Math.abs(wa - wb) / 1.5 / den);
}

/**
 * Similarity 0..1 of two skeletons: 1 − distance / max(weight). Two empty skeletons are 0.5
 * (no evidence either way).
 */
export function skeletonSimilarity(a: string, b: string): number {
  const wa = skeletonWeight(a), wb = skeletonWeight(b);
  const den = Math.max(wa, wb);
  if (den === 0) return 0.5;
  return Math.max(0, 1 - skeletonDistance(a, b) / den);
}
