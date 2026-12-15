/**
 * Minimal ZIP writer/reader for `.s47` project archives (no dependencies).
 *
 * Writer: STORE only (media is already compressed), UTF-8 names (flag bit 11), CRC-32 computed by
 * streaming each entry, so large media Blobs are never copied into memory: the result is a Blob made
 * of small header buffers plus the original Blobs (browsers keep those as file references).
 *
 * Reader: parses the central directory from the end of the archive and hands back lazy Blob slices.
 * Reads STORE and DEFLATE (via `DecompressionStream('deflate-raw')`) so a `.s47` that a user
 * re-zipped with another tool still opens. ZIP64 and encrypted/multi-disk archives are rejected
 * with `BAD_ARCHIVE` (a reel project with media is far below 4 GiB).
 */
import { PlatformError } from '../errors.ts';

/* ------------------------------------------------------------------ CRC-32 (IEEE, reflected) */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256 * 4);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  // slicing-by-4 tables
  for (let n = 0; n < 256; n++) {
    let c = t[n];
    for (let s = 1; s < 4; s++) { c = t[c & 0xff] ^ (c >>> 8); t[s * 256 + n] = c >>> 0; }
  }
  return t;
})();

/** Incremental CRC-32. Start with `crc = 0`, feed chunks, the return value is the final CRC. */
export function crc32(data: Uint8Array, crc = 0): number {
  let c = ~crc >>> 0;
  let i = 0;
  const n = data.length;
  const T = CRC_TABLE;
  for (; i + 4 <= n; i += 4) {
    c ^= data[i] | (data[i + 1] << 8) | (data[i + 2] << 16) | (data[i + 3] << 24);
    c = T[768 + (c & 0xff)] ^ T[512 + ((c >>> 8) & 0xff)] ^ T[256 + ((c >>> 16) & 0xff)] ^ T[c >>> 24];
  }
  for (; i < n; i++) c = T[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

async function crcOfBlob(b: Blob, signal?: AbortSignal): Promise<number> {
  let crc = 0;
  const CH = 4 << 20;
  for (let off = 0; off < b.size; off += CH) {
    if (signal?.aborted) throw new PlatformError('CANCELLED');
    crc = crc32(new Uint8Array(await b.slice(off, Math.min(b.size, off + CH)).arrayBuffer()), crc);
  }
  return crc;
}

/* ------------------------------------------------------------------ writer */

export interface ZipInputEntry {
  /** Path inside the archive, `/`-separated, no leading slash. */
  name: string;
  data: Blob | Uint8Array | string;
  /** Modification time stored in DOS format (default 1980-01-01, so output is reproducible). */
  mtime?: Date;
}

const MAX32 = 0xffffffff;
const enc = new TextEncoder();

function dosDateTime(d?: Date): { time: number; date: number } {
  if (!d || d.getFullYear() < 1980) return { time: 0, date: (0 << 9) | (1 << 5) | 1 };
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

function checkName(name: string): void {
  if (!name || name.startsWith('/') || name.includes('\\') || name.split('/').some((p) => p === '..' || p === '.')) {
    throw new PlatformError('INVALID_ARG', `Bad zip entry name: ${name}`);
  }
}

/**
 * Build a STORE-only zip. Progress reports bytes CRC'd so far over the total payload.
 */
export async function createZip(
  entries: ZipInputEntry[],
  opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void; comment?: string } = {},
): Promise<Blob> {
  const seen = new Set<string>();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const datas = entries.map((e) => (typeof e.data === 'string' ? enc.encode(e.data) : e.data));
  const total = datas.reduce((s, d) => s + (d instanceof Blob ? d.size : d.length), 0);
  let done = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    checkName(e.name);
    if (seen.has(e.name)) throw new PlatformError('INVALID_ARG', `Duplicate zip entry: ${e.name}`);
    seen.add(e.name);
    const data = datas[i];
    const size = data instanceof Blob ? data.size : data.length;
    if (size >= MAX32 || offset >= MAX32) throw new PlatformError('INVALID_ARG', 'Archive 4 GB se bada nahi ho sakta (ZIP64 support nahi hai).');
    const crc = data instanceof Blob ? await crcOfBlob(data, opts.signal) : crc32(data);
    done += size;
    opts.onProgress?.(done, total);
    const nameBytes = enc.encode(e.name);
    const { time, date } = dosDateTime(e.mtime);

    const lh = new Uint8Array(30 + nameBytes.length);
    const l = new DataView(lh.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true); // version needed
    l.setUint16(6, 0x0800, true); // UTF-8 names
    l.setUint16(8, 0, true); // STORE
    l.setUint16(10, time, true);
    l.setUint16(12, date, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, size, true);
    l.setUint32(22, size, true);
    l.setUint16(26, nameBytes.length, true);
    l.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    const ch = new Uint8Array(46 + nameBytes.length);
    const c = new DataView(ch.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, (3 << 8) | 20, true); // made by: unix, 2.0 (so unzip keeps permissions sane)
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, date, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, size, true);
    c.setUint32(24, size, true);
    c.setUint16(28, nameBytes.length, true);
    c.setUint16(30, 0, true); // extra
    c.setUint16(32, 0, true); // comment
    c.setUint16(34, 0, true); // disk
    c.setUint16(36, 0, true); // internal attrs
    c.setUint32(38, (0o100644 << 16) >>> 0, true); // external attrs: regular file rw-r--r--
    c.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    central.push(ch);

    parts.push(lh, data as BlobPart);
    offset += lh.length + size;
  }
  if (entries.length > 0xffff) throw new PlatformError('INVALID_ARG', 'Too many zip entries');
  const cdSize = central.reduce((s, x) => s + x.length, 0);
  if (offset + cdSize >= MAX32) throw new PlatformError('INVALID_ARG', 'Archive 4 GB se bada nahi ho sakta (ZIP64 support nahi hai).');
  const comment = enc.encode(opts.comment ?? '');
  const eocd = new Uint8Array(22 + comment.length);
  const d = new DataView(eocd.buffer);
  d.setUint32(0, 0x06054b50, true);
  d.setUint16(8, entries.length, true);
  d.setUint16(10, entries.length, true);
  d.setUint32(12, cdSize, true);
  d.setUint32(16, offset, true);
  d.setUint16(20, comment.length, true);
  eocd.set(comment, 22);
  return new Blob([...parts, ...central, eocd] as BlobPart[], { type: 'application/zip' });
}

/* ------------------------------------------------------------------ reader */

export interface ZipEntry {
  name: string;
  /** Uncompressed size. */
  size: number;
  compressedSize: number;
  crc: number;
  method: 0 | 8;
  /** Entry is a directory (`name` ends with `/`). */
  dir: boolean;
  /** The entry's bytes (decompressed if needed). With `verify`, rejects BAD_ARCHIVE on CRC mismatch. */
  blob(opts?: { verify?: boolean }): Promise<Blob>;
  text(): Promise<string>;
}

const bad = (m: string) => new PlatformError('BAD_ARCHIVE', `.s47 file kharab hai: ${m}`);

/** Read the central directory of a zip Blob. Entries are lazy: nothing is read until `blob()`. */
export async function readZip(zip: Blob): Promise<ZipEntry[]> {
  if (zip.size < 22) throw bad('too small');
  const tailLen = Math.min(zip.size, 22 + 0xffff);
  const tail = new Uint8Array(await zip.slice(zip.size - tailLen).arrayBuffer());
  const tv = new DataView(tail.buffer);
  let eo = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tv.getUint32(i, true) === 0x06054b50 && i + 22 + tv.getUint16(i + 20, true) <= tail.length) { eo = i; break; }
  }
  if (eo < 0) throw bad('end of central directory not found (not a zip)');
  const disk = tv.getUint16(eo + 4, true), cdDisk = tv.getUint16(eo + 6, true);
  const count = tv.getUint16(eo + 10, true);
  const cdSize = tv.getUint32(eo + 12, true);
  const cdOff = tv.getUint32(eo + 16, true);
  if (disk !== 0 || cdDisk !== 0) throw bad('multi-disk archives are not supported');
  if (count === 0xffff || cdSize === MAX32 || cdOff === MAX32) throw bad('ZIP64 archives are not supported');
  if (cdOff + cdSize > zip.size) throw bad('central directory out of range');
  const cd = new Uint8Array(await zip.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const v = new DataView(cd.buffer);
  const dec = new TextDecoder('utf-8');
  const out: ZipEntry[] = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > cd.length || v.getUint32(p, true) !== 0x02014b50) throw bad('central directory entry broken');
    const flags = v.getUint16(p + 8, true);
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const csize = v.getUint32(p + 20, true);
    const usize = v.getUint32(p + 24, true);
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
    const lho = v.getUint32(p + 42, true);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (flags & 1) throw bad(`entry ${name} is encrypted`);
    if (method !== 0 && method !== 8) throw bad(`entry ${name} uses unsupported compression ${method}`);
    if (csize === MAX32 || usize === MAX32 || lho === MAX32) throw bad('ZIP64 entries are not supported');
    out.push(makeEntry(zip, { name, method: method as 0 | 8, crc, csize, usize, lho }));
  }
  return out;
}

function makeEntry(zip: Blob, e: { name: string; method: 0 | 8; crc: number; csize: number; usize: number; lho: number }): ZipEntry {
  let dataStart = -1;
  const locate = async () => {
    if (dataStart >= 0) return dataStart;
    if (e.lho + 30 > zip.size) throw bad(`local header of ${e.name} out of range`);
    const h = new DataView(await zip.slice(e.lho, e.lho + 30).arrayBuffer());
    if (h.getUint32(0, true) !== 0x04034b50) throw bad(`local header of ${e.name} broken`);
    dataStart = e.lho + 30 + h.getUint16(26, true) + h.getUint16(28, true);
    if (dataStart + e.csize > zip.size) throw bad(`data of ${e.name} out of range`);
    return dataStart;
  };
  const entry: ZipEntry = {
    name: e.name,
    size: e.usize,
    compressedSize: e.csize,
    crc: e.crc,
    method: e.method,
    dir: e.name.endsWith('/'),
    async blob(opts = {}) {
      const s = await locate();
      let b = zip.slice(s, s + e.csize);
      if (e.method === 8) {
        if (typeof DecompressionStream === 'undefined') throw bad('compressed entries need DecompressionStream');
        try {
          b = await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
        } catch (err) { throw new PlatformError('BAD_ARCHIVE', `.s47 file kharab hai: cannot inflate ${e.name}`, { cause: err }); }
        if (b.size !== e.usize) throw bad(`size mismatch in ${e.name}`);
      }
      if (opts.verify && (await crcOfBlob(b)) !== e.crc) throw bad(`CRC mismatch in ${e.name}`);
      return b;
    },
    async text() {
      return (await entry.blob({ verify: true })).text();
    },
  };
  return entry;
}
