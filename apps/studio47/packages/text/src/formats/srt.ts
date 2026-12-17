// SubRip (.srt) reader / writer for Caption[] (BRIEF §1.4: SRT import/export).
import type { Caption } from '@s47/core';
import { cleanText, formatClock, parseClock } from './time.ts';

const ARROW = /^\s*(\S+)\s*-->\s*(\S+)/;

/**
 * Parse SRT text into captions. Tolerant: missing indices, extra blank lines, '.' instead of ',',
 * BOM, CRLF and basic tags (`<i>`, `<b>`, `<font>`, `{\an8}`) which are stripped.
 */
export function parseSrt(src: string): Caption[] {
  const out: Caption[] = [];
  const blocks = cleanText(src).split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim() !== '');
    const ai = lines.findIndex((l) => ARROW.test(l));
    if (ai < 0) continue;
    const m = ARROW.exec(lines[ai])!;
    const startMs = parseClock(m[1]), endMs = parseClock(m[2]);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    const text = lines.slice(ai + 1).join('\n').replace(/<\/?(?:i|b|u|font)[^>]*>/gi, '').replace(/\{\\[^}]*\}/g, '').trim();
    out.push({ text, startMs, endMs });
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

/** Serialise captions as SRT (1-based indices, `HH:MM:SS,mmm`, blank line between cues). */
export function serializeSrt(caps: readonly Caption[]): string {
  return caps.map((c, i) => `${i + 1}\n${formatClock(c.startMs, ',')} --> ${formatClock(c.endMs, ',')}\n${c.text}\n`).join('\n');
}
