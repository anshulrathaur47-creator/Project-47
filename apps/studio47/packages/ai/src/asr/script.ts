// Script detection for ASR output. The Omnilingual model sometimes writes Hindi songs in Urdu
// (Perso-Arabic) script. We only *flag* such lines here; @s47/text's aligner/transliterator fixes them.
import type { Line, Word } from '@s47/core';

export type ScriptName = 'devanagari' | 'arabic' | 'latin' | 'other';
export type DominantScript = 'devanagari' | 'arabic' | 'latin' | 'mixed' | 'unknown';

/** Character counts per script (letters/marks only; digits, spaces and punctuation are ignored). */
export interface ScriptStats { devanagari: number; arabic: number; latin: number; other: number; total: number }

/** Which script a code point belongs to (null = not a letter we count). */
export function scriptOf(cp: number): ScriptName | null {
  if (cp >= 0x0900 && cp <= 0x097f) return 'devanagari';
  if (cp >= 0xa8e0 && cp <= 0xa8ff) return 'devanagari';
  // Arabic, Arabic Supplement, Arabic Extended-A/B, presentation forms A/B.
  if ((cp >= 0x0600 && cp <= 0x06ff) || (cp >= 0x0750 && cp <= 0x077f) || (cp >= 0x0870 && cp <= 0x08ff) ||
      (cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff)) {
    // Arabic-Indic digits and common punctuation are not letters.
    if ((cp >= 0x0660 && cp <= 0x0669) || (cp >= 0x06f0 && cp <= 0x06f9) || cp === 0x060c || cp === 0x061b || cp === 0x061f || cp === 0x06d4) return null;
    return 'arabic';
  }
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f)) return 'latin';
  if (/\p{L}|\p{M}/u.test(String.fromCodePoint(cp))) return 'other';
  return null;
}

/** Count letters per script in `text`. */
export function scriptStats(text: string): ScriptStats {
  const s: ScriptStats = { devanagari: 0, arabic: 0, latin: 0, other: 0, total: 0 };
  for (const ch of text) {
    const k = scriptOf(ch.codePointAt(0)!);
    if (!k) continue;
    s[k]++; s.total++;
  }
  return s;
}

/** Share of Arabic-script letters in `text` (0 when there are no letters). */
export function arabicRatio(text: string): number {
  const s = scriptStats(text);
  return s.total ? s.arabic / s.total : 0;
}

/** True when more than `threshold` (default 40%) of the letters are Arabic script (Urdu output). */
export function isUrduScript(text: string, threshold = 0.4): boolean {
  return arabicRatio(text) > threshold;
}

/** Dominant script: one script ≥ 80% of letters, otherwise 'mixed'. */
export function dominantScript(text: string): DominantScript {
  const s = scriptStats(text);
  if (!s.total) return 'unknown';
  const best = (['devanagari', 'arabic', 'latin'] as const).reduce((a, b) => (s[b] > s[a] ? b : a));
  return s[best] / s.total >= 0.8 ? best : 'mixed';
}

/** A line the text package should transliterate/realign. */
export interface UrduFlag { index: number; start: number; end: number; text: string; ratio: number }

/** Flag lines where more than `threshold` of the letters are Arabic script. */
export function flagUrduLines(lines: readonly Line[], threshold = 0.4): UrduFlag[] {
  const out: UrduFlag[] = [];
  lines.forEach((l, index) => {
    const ratio = arabicRatio(l.text);
    if (ratio > threshold) out.push({ index, start: l.start, end: l.end, text: l.text, ratio: Math.round(ratio * 1000) / 1000 });
  });
  return out;
}

/**
 * Language tag for a transcript: 'hi' (Devanagari), 'en' (Latin), 'hinglish' (both, each ≥ 10%),
 * 'ur' (Arabic script: Hindi speech written in Urdu script, needs the transliteration pass).
 */
export function detectLang(words: readonly Word[]): 'hi' | 'en' | 'hinglish' | 'ur' | 'und' {
  const s = scriptStats(words.map((w) => w.w).join(' '));
  if (!s.total) return 'und';
  if (s.arabic / s.total > 0.4) return 'ur';
  const dv = s.devanagari / s.total, la = s.latin / s.total;
  if (dv >= 0.1 && la >= 0.1) return 'hinglish';
  if (dv >= la) return dv > 0 ? 'hi' : 'und';
  return 'en';
}
