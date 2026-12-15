/**
 * Media fingerprint for relinking, byte-identical to `@s47/media`'s `fingerprint()`:
 * `'s1:' + sha1(size as u64 LE ‖ first 64 KB ‖ last 64 KB)` (files ≤ 128 KB: size ‖ whole file).
 * Reads at most 128 KB, so it is cheap even for multi-GB files. Re-implemented here because
 * platform may not depend on media (it is built in parallel); a test pins the algorithm.
 */
import type { ReadableSource } from '../types.ts';

export const FINGERPRINT_EDGE = 64 * 1024;

/** Anything we can fingerprint: a Blob/File or a range-capable source. */
export type Fingerprintable = Blob | ReadableSource;

async function readRange(src: Fingerprintable, start: number, end: number): Promise<Uint8Array> {
  if (end <= start) return new Uint8Array(0);
  if (src instanceof Blob) return new Uint8Array(await src.slice(start, end).arrayBuffer());
  return src.read(start, end);
}

async function sizeOf(src: Fingerprintable): Promise<number> {
  return src instanceof Blob ? src.size : src.size();
}

/** Compute the `s1:` fingerprint. */
export async function fingerprintMedia(src: Fingerprintable): Promise<string> {
  const size = await sizeOf(src);
  const head = await readRange(src, 0, Math.min(size, FINGERPRINT_EDGE));
  const tail = size > 2 * FINGERPRINT_EDGE
    ? await readRange(src, size - FINGERPRINT_EDGE, size)
    : size > FINGERPRINT_EDGE ? await readRange(src, FINGERPRINT_EDGE, size) : new Uint8Array(0);
  const buf = new Uint8Array(8 + head.length + tail.length);
  const dv = new DataView(buf.buffer);
  dv.setUint32(0, size >>> 0, true);
  dv.setUint32(4, Math.floor(size / 0x100000000), true);
  buf.set(head, 8);
  buf.set(tail, 8 + head.length);
  return 's1:' + (await sha1Hex(buf));
}

/** SHA-1 hex via WebCrypto, with a small pure-JS fallback for insecure contexts. */
export async function sha1Hex(data: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    try {
      const d = await subtle.digest('SHA-1', data as unknown as ArrayBuffer);
      return hex(new Uint8Array(d));
    } catch { /* fall through */ }
  }
  return sha1Js(data);
}

function hex(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}

/** Plain SHA-1 (FIPS 180-4). Only used when crypto.subtle is unavailable. */
export function sha1Js(msg: Uint8Array): string {
  const ml = msg.length;
  const withPad = ((ml + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(withPad);
  m.set(msg);
  m[ml] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(withPad - 8, Math.floor((ml * 8) / 0x100000000), false);
  dv.setUint32(withPad - 4, (ml * 8) >>> 0, false);
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let off = 0; off < withPad; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f: number, k: number;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) | 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  return [h0, h1, h2, h3, h4].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
