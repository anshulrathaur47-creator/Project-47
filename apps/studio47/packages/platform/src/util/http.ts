/**
 * Range-request reader over a URL (desktop `s47://media/...`, Android `/_s47_media_/...`, bundled
 * app assets). Lets the media pipeline read huge files piecewise instead of loading them whole.
 */
import { PlatformError } from '../errors.ts';
import type { ReadableSource } from '../types.ts';

type FetchFn = typeof fetch;

function statusError(url: string, status: number): PlatformError {
  if (status === 404 || status === 410) return new PlatformError('NOT_FOUND', `Media file nahi mili (${status}).`);
  if (status === 403) return new PlatformError('PERMISSION_DENIED', `Media access mana hai (${status}).`);
  if (status === 416) return new PlatformError('INVALID_ARG', 'Requested byte range is outside the file.');
  return new PlatformError('IO', `Media read failed (HTTP ${status}) for ${url.slice(0, 120)}`);
}

/** Parse `Content-Range: bytes a-b/total` → total, or NaN. */
export function totalFromContentRange(h: string | null): number {
  const m = h ? /\/(\d+)\s*$/.exec(h) : null;
  return m ? Number(m[1]) : NaN;
}

export function httpRangeSource(url: string, name: string, fetchFn: FetchFn = (...a) => fetch(...a)): ReadableSource {
  let sizeP: Promise<number> | null = null;
  const size = () => {
    if (!sizeP) {
      sizeP = (async () => {
        let r: Response;
        try { r = await fetchFn(url, { headers: { Range: 'bytes=0-0' } }); } catch (e) { throw new PlatformError('IO', 'Media read failed', { cause: e }); }
        if (r.status === 206) {
          const total = totalFromContentRange(r.headers.get('content-range'));
          await r.body?.cancel().catch(() => {});
          if (Number.isFinite(total)) return total;
        }
        if (r.status === 416) { await r.body?.cancel().catch(() => {}); return 0; } // empty file
        if (!r.ok) throw statusError(url, r.status);
        const len = Number(r.headers.get('content-length'));
        if (r.status === 200 && Number.isFinite(len) && r.headers.get('content-length') !== null) { await r.body?.cancel().catch(() => {}); return len; }
        return (await r.arrayBuffer()).byteLength; // server ignored Range and sent no length
      })();
      sizeP.catch(() => { sizeP = null; });
    }
    return sizeP;
  };
  return {
    kind: 'readable-source',
    url,
    name,
    size,
    async read(start, end) {
      if (!(end > start)) return new Uint8Array(0);
      let r: Response;
      try { r = await fetchFn(url, { headers: { Range: `bytes=${start}-${end - 1}` } }); } catch (e) { throw new PlatformError('IO', 'Media read failed', { cause: e }); }
      if (r.status === 206) return new Uint8Array(await r.arrayBuffer());
      if (r.status === 200) {
        // server ignored Range: slice the full body (correct, just slower)
        const all = new Uint8Array(await r.arrayBuffer());
        return all.slice(start, Math.min(end, all.length));
      }
      throw statusError(url, r.status);
    },
    async blob() {
      let r: Response;
      try { r = await fetchFn(url); } catch (e) { throw new PlatformError('IO', 'Media read failed', { cause: e }); }
      if (!r.ok) throw statusError(url, r.status);
      return r.blob();
    },
  };
}
