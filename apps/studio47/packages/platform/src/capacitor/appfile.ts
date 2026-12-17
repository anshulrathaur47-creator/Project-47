/**
 * Writing app-storage files through the S47Files sink API (openWrite / appendChunk / writeAt /
 * closeWrite). Bytes cross the bridge as base64 in ≤ 1 MB pieces. The plugin runs sink calls on one
 * native thread in call order, but we still await each call so memory stays bounded.
 */
import type { S47AppFile, S47FilesPlugin } from '../capacitor-plugins.ts';
import { PlatformError, fromCapacitorError, throwIfAborted } from '../errors.ts';
import { createSink } from '../sink.ts';
import type { WritableSink } from '../types.ts';
import { toBase64 } from '../util/codec.ts';
import { numberedName, safeFileName } from '../util/names.ts';

/** Bytes per bridge call (matches `S47_APPEND_CHUNK_BYTES`). */
export const BRIDGE_CHUNK = 1 << 20;

async function c<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { throw fromCapacitorError(e); }
}

/** First free `dir/name`, `dir/name (2)`, ... in app storage. */
export async function uniqueAppPath(files: S47FilesPlugin, dir: string, name: string): Promise<string> {
  const base = safeFileName(name);
  for (let n = 1; n < 1000; n++) {
    const p = `${dir}/${numberedName(base, n)}`;
    const st = await files.stat({ path: p }).catch(() => ({ exists: false }));
    if (!st.exists) return p;
  }
  throw new PlatformError('IO', 'Too many files with the same name');
}

/**
 * Positional sink over the plugin. Sequential writes use `appendChunk`; writes that land before the
 * current end (mp4 header patching) use `writeAt`.
 */
export async function createPluginSink(files: S47FilesPlugin, relPath: string, displayName: string): Promise<WritableSink> {
  const { path } = await c(() => files.openWrite({ path: relPath }));
  let end = 0;
  let open = true;
  return createSink(displayName, 'capacitor', {
    async writeAt(position, data) {
      for (let off = 0; off < data.length; off += BRIDGE_CHUNK) {
        const part = data.subarray(off, Math.min(data.length, off + BRIDGE_CHUNK));
        const at = position + off;
        if (at === end) await c(() => files.appendChunk({ path, data: toBase64(part) }));
        else await c(() => files.writeAt({ path, position: at, data: toBase64(part) }));
        if (at + part.length > end) end = at + part.length;
      }
    },
    async finish(size) {
      const f: S47AppFile = await c(() => files.closeWrite({ path }));
      open = false;
      return { name: f.name || displayName, ref: { scheme: 'file', path: f.path || path }, size: f.size >= 0 ? f.size : size, path: f.path || path };
    },
    async discard() {
      if (open) { open = false; await files.closeWrite({ path }).catch(() => {}); }
      await files.deleteFile({ path }).catch(() => {});
    },
  });
}

/** Stream a Blob into an app-storage file. Returns the plugin's file record. */
export async function writeBlobToAppFile(
  files: S47FilesPlugin,
  relPath: string,
  blob: Blob,
  opts: { signal?: AbortSignal; onProgress?: (loaded: number, total: number) => void } = {},
): Promise<S47AppFile> {
  const { path } = await c(() => files.openWrite({ path: relPath }));
  try {
    const CH = 4 * BRIDGE_CHUNK;
    for (let off = 0; off < blob.size; off += CH) {
      throwIfAborted(opts.signal);
      const bytes = new Uint8Array(await blob.slice(off, Math.min(blob.size, off + CH)).arrayBuffer());
      for (let i = 0; i < bytes.length; i += BRIDGE_CHUNK) {
        await c(() => files.appendChunk({ path, data: toBase64(bytes.subarray(i, Math.min(bytes.length, i + BRIDGE_CHUNK))) }));
      }
      opts.onProgress?.(Math.min(blob.size, off + CH), blob.size);
    }
    return await c(() => files.closeWrite({ path }));
  } catch (e) {
    await files.closeWrite({ path }).catch(() => {});
    await files.deleteFile({ path }).catch(() => {});
    throw e;
  }
}
