/** HTTP Range parsing for the s47://media protocol handler (Electron-free, unit-tested). */

/**
 * Parse a single `bytes=a-b` / `bytes=a-` / `bytes=-n` range.
 * Returns null (serve the whole file, 200) when there is no Range header or it is not a single
 * byte range we understand (RFC 9110 lets a server ignore such a header), and 'invalid' (416)
 * only when the range is well-formed but cannot be satisfied.
 */
export function parseRange(h: string | null, size: number): { start: number; end: number } | null | 'invalid' {
  if (!h) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(h.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  // `bytes=5-3` is syntactically invalid (last < first): ignore it like any malformed header.
  if (m[1] !== '' && m[2] !== '' && Number(m[2]) < Number(m[1])) return null;
  let start: number; let end: number;
  if (m[1] === '') { const n = Number(m[2]); start = Math.max(0, size - n); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || end < start) return 'invalid';
  return { start, end };
}
