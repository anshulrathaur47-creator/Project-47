/**
 * Media input plumbing: what callers may hand us (Blob/File, URL, bytes) and how it becomes a
 * mediabunny `Source` or a byte range. Everything is range-based so a 500 MB phone video is never
 * read into memory whole (Android rule from BRIEF §2.5).
 */
import { BlobSource, BufferSource, UrlSource, type Source } from 'mediabunny';

/** Anything the media package can read. Strings/URLs must be range-capable (http(s), blob:, s47://). */
export type MediaInput = Blob | string | URL | ArrayBuffer | Uint8Array;

/** Wrap a {@link MediaInput} as a mediabunny Source. */
export function toSource(src: MediaInput, opts: { maxCacheSize?: number } = {}): Source {
  if (typeof Blob !== 'undefined' && src instanceof Blob) return new BlobSource(src, opts.maxCacheSize ? { maxCacheSize: opts.maxCacheSize } : undefined);
  if (typeof src === 'string' || src instanceof URL) return new UrlSource(src, opts.maxCacheSize ? { maxCacheSize: opts.maxCacheSize } : undefined);
  if (src instanceof ArrayBuffer || ArrayBuffer.isView(src)) return new BufferSource(src as ArrayBuffer);
  throw new TypeError('Unsupported media input');
}

/** Best-effort file name of an input (File.name or URL basename). */
export function inputName(src: MediaInput): string | undefined {
  if (typeof File !== 'undefined' && src instanceof File) return src.name;
  if (typeof src === 'string' || src instanceof URL) {
    try {
      const u = new URL(String(src), 'http://x/');
      const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() ?? '');
      return last || undefined;
    } catch { return undefined; }
  }
  return undefined;
}

/** MIME type when known (Blob.type). */
export function inputMime(src: MediaInput): string | undefined {
  if (typeof Blob !== 'undefined' && src instanceof Blob) return src.type || undefined;
  return undefined;
}

/** Total byte size. URLs use a HEAD request, then a 1-byte range request, then a full GET as fallback. */
export async function inputSize(src: MediaInput, fetchFn: typeof fetch = fetch): Promise<number> {
  if (typeof Blob !== 'undefined' && src instanceof Blob) return src.size;
  if (src instanceof ArrayBuffer) return src.byteLength;
  if (ArrayBuffer.isView(src)) return src.byteLength;
  const url = String(src);
  try {
    const r = await fetchFn(url, { method: 'HEAD' });
    const len = Number(r.headers.get('content-length'));
    if (r.ok && len > 0) return len;
  } catch { /* some protocols reject HEAD */ }
  try {
    const r = await fetchFn(url, { headers: { Range: 'bytes=0-0' } });
    const cr = r.headers.get('content-range');
    const m = cr?.match(/\/(\d+)\s*$/);
    if (r.status === 206 && m) { await r.body?.cancel(); return Number(m[1]); }
    if (r.ok) return (await r.arrayBuffer()).byteLength;
  } catch { /* fall through */ }
  throw new Error(`Cannot determine size of ${url}`);
}

/** Read bytes [start, end) of an input. URLs use HTTP Range (falls back to slicing a full GET). */
export async function readRange(src: MediaInput, start: number, end: number, fetchFn: typeof fetch = fetch): Promise<Uint8Array> {
  if (end <= start) return new Uint8Array(0);
  if (typeof Blob !== 'undefined' && src instanceof Blob) return new Uint8Array(await src.slice(start, end).arrayBuffer());
  if (src instanceof ArrayBuffer) return new Uint8Array(src.slice(start, end));
  if (ArrayBuffer.isView(src)) return new Uint8Array(src.buffer.slice(src.byteOffset + start, src.byteOffset + Math.min(end, src.byteLength)));
  const r = await fetchFn(String(src), { headers: { Range: `bytes=${start}-${end - 1}` } });
  if (!r.ok) throw new Error(`Range read failed (${r.status}) for ${String(src)}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  if (r.status === 206) return buf;
  return buf.slice(start, end); // server ignored Range
}
