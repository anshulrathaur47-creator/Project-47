// Timestamp helpers shared by the SRT / VTT / LRC readers and writers.

/** Format milliseconds as HH:MM:SS<sep>mmm (SRT uses ',', VTT uses '.'). */
export function formatClock(ms: number, sep: ',' | '.' = ','): string {
  const v = Math.max(0, Math.round(ms));
  const h = Math.floor(v / 3600000), m = Math.floor((v % 3600000) / 60000), s = Math.floor((v % 60000) / 1000), r = v % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(r).padStart(3, '0')}`;
}

/**
 * Parse "HH:MM:SS,mmm", "HH:MM:SS.mmm", "MM:SS.mmm" or "MM:SS.xx" (any fraction length) to ms.
 * Returns NaN when the string is not a timestamp.
 */
export function parseClock(s: string): number {
  const m = /^\s*(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?\s*$/.exec(s);
  if (!m) return NaN;
  const h = m[1] ? Number(m[1]) : 0, mi = Number(m[2]), se = Number(m[3]);
  const frac = m[4] ? Number(m[4].padEnd(3, '0')) : 0;
  return ((h * 60 + mi) * 60 + se) * 1000 + frac;
}

/** Strip a UTF-8 BOM and normalise newlines. */
export function cleanText(src: string): string { return src.replace(/^﻿/, '').replace(/\r\n?/g, '\n'); }
