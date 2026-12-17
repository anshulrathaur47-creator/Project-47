/**
 * Origin Private File System helpers: media copies (`media/`), export files (`exports/`) and the
 * OPFS / File System Access export sinks. OPFS is available in Chromium ≥ 86 on desktop and in the
 * Android WebView, also inside the Capacitor app, so the Android adapter reuses this module for
 * `File` imports (no base64 bridge traffic).
 */
import { PlatformError, fromDomError, throwIfAborted } from '../errors.ts';
import { createSink } from '../sink.ts';
import type { ExportedFile, WritableSink } from '../types.ts';
import { numberedName, safeFileName } from '../util/names.ts';

/** Copy chunk for imports. 4 MB keeps memory flat and progress smooth. */
export const COPY_CHUNK = 4 << 20;

let cachedRoot: Promise<FileSystemDirectoryHandle | null> | null = null;

/** The OPFS root, or null when OPFS is unavailable (old browser, insecure context, Firefox private mode...). */
export function opfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  if (!cachedRoot) {
    cachedRoot = (async () => {
      const storage = (globalThis.navigator as Navigator | undefined)?.storage;
      if (!storage || typeof storage.getDirectory !== 'function') return null;
      try {
        const root = await storage.getDirectory();
        // createWritable is what we need for positional writes; Safari < 17 lacks it.
        const probe = await root.getFileHandle('.s47-probe', { create: true });
        const ok = typeof (probe as FileSystemFileHandle & { createWritable?: unknown }).createWritable === 'function';
        await root.removeEntry('.s47-probe').catch(() => {});
        return ok ? root : null;
      } catch {
        return null;
      }
    })();
  }
  return cachedRoot;
}

/** Reset the cached root (tests). */
export function resetOpfsCache(): void { cachedRoot = null; }

function splitPath(path: string): string[] {
  const parts = path.split('/').filter(Boolean);
  if (!parts.length || parts.some((p) => p === '.' || p === '..')) throw new PlatformError('INVALID_ARG', `Bad OPFS path: ${path}`);
  return parts;
}

async function requireRoot(): Promise<FileSystemDirectoryHandle> {
  const root = await opfsRoot();
  if (!root) throw new PlatformError('UNSUPPORTED', 'Is browser mein OPFS storage available nahi hai.');
  return root;
}

/** Directory handle for `dir` (`media`, `exports`...), created if needed. */
export async function opfsDir(dir: string, create = true): Promise<FileSystemDirectoryHandle> {
  let h = await requireRoot();
  for (const p of dir.split('/').filter(Boolean)) h = await h.getDirectoryHandle(p, { create });
  return h;
}

/** File handle for an OPFS path, or null when missing. */
export async function opfsFileHandle(path: string): Promise<FileSystemFileHandle | null> {
  const parts = splitPath(path);
  try {
    let h = await requireRoot();
    for (const p of parts.slice(0, -1)) h = await h.getDirectoryHandle(p);
    return await h.getFileHandle(parts[parts.length - 1]);
  } catch (e) {
    if ((e as { name?: string }).name === 'NotFoundError' || (e as { name?: string }).name === 'TypeMismatchError') return null;
    throw fromDomError(e);
  }
}

/** Read an OPFS file (a lazily-read, sliceable File). */
export async function opfsGetFile(path: string): Promise<File | null> {
  const h = await opfsFileHandle(path);
  return h ? h.getFile() : null;
}

export async function opfsDelete(path: string): Promise<boolean> {
  const parts = splitPath(path);
  try {
    let h = await requireRoot();
    for (const p of parts.slice(0, -1)) h = await h.getDirectoryHandle(p);
    await h.removeEntry(parts[parts.length - 1]);
    return true;
  } catch (e) {
    if ((e as { name?: string }).name === 'NotFoundError') return false;
    throw fromDomError(e);
  }
}

async function exists(dir: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  try { await dir.getFileHandle(name); return true; } catch { return false; }
}

/** First free name in `dir`: `a.mp4`, `a (2).mp4`, ... */
export async function uniqueName(dir: FileSystemDirectoryHandle, name: string): Promise<string> {
  const base = safeFileName(name);
  for (let n = 1; n < 10000; n++) {
    const candidate = numberedName(base, n);
    if (!(await exists(dir, candidate))) return candidate;
  }
  throw new PlatformError('IO', 'Too many files with the same name');
}

/**
 * Stream a Blob into a new OPFS file under `dir` in {@link COPY_CHUNK} pieces (memory stays flat
 * for multi-GB videos). Returns the OPFS path. On failure or abort the partial file is removed.
 */
export async function copyBlobToOpfs(
  dir: string,
  name: string,
  blob: Blob,
  opts: { onProgress?: (loaded: number, total: number) => void; signal?: AbortSignal } = {},
): Promise<string> {
  const d = await opfsDir(dir);
  const fileName = await uniqueName(d, name);
  const fh = await d.getFileHandle(fileName, { create: true });
  let w: FileSystemWritableFileStream | null = null;
  try {
    w = await fh.createWritable({ keepExistingData: false });
    const total = blob.size;
    for (let off = 0; off < total; off += COPY_CHUNK) {
      throwIfAborted(opts.signal);
      const chunk = new Uint8Array(await blob.slice(off, Math.min(total, off + COPY_CHUNK)).arrayBuffer());
      await w.write({ type: 'write', position: off, data: chunk });
      opts.onProgress?.(Math.min(total, off + COPY_CHUNK), total);
    }
    if (total === 0) opts.onProgress?.(0, 0);
    await w.close();
    w = null;
    return `${dir}/${fileName}`;
  } catch (e) {
    if (w) await w.abort().catch(() => {});
    await d.removeEntry(fileName).catch(() => {});
    throw fromDomError(e);
  }
}

/** Positional-write backend shared by the OPFS and File System Access sinks. */
function writableBackend(
  w: FileSystemWritableFileStream,
  done: (size: number) => Promise<ExportedFile>,
  remove: () => Promise<void>,
) {
  let open = true;
  return {
    async writeAt(position: number, data: Uint8Array) {
      await w.write({ type: 'write', position, data: data as unknown as BufferSource });
    },
    async finish(size: number) {
      await w.close();
      open = false;
      return done(size);
    },
    async discard() {
      if (open) { open = false; await w.abort().catch(() => {}); }
      await remove().catch(() => {});
    },
  };
}

/**
 * Export sink writing into OPFS `exports/<name>` (` (2)` appended on clashes). Chromium stages
 * `createWritable` data in a swap file on disk and swaps it in atomically on close, so a crashed
 * export never leaves a truncated mp4 behind, and memory use does not grow with file size.
 */
export async function createOpfsSink(name: string): Promise<WritableSink> {
  const d = await opfsDir('exports');
  const fileName = await uniqueName(d, name);
  const fh = await d.getFileHandle(fileName, { create: true });
  let w: FileSystemWritableFileStream;
  try { w = await fh.createWritable({ keepExistingData: false }); } catch (e) { await d.removeEntry(fileName).catch(() => {}); throw fromDomError(e); }
  const path = `exports/${fileName}`;
  return createSink(fileName, 'opfs', writableBackend(
    w,
    async (size) => ({ name: fileName, ref: { scheme: 'opfs', path }, size }),
    () => d.removeEntry(fileName),
  ));
}

/** Export sink straight into a user-picked file (File System Access API). */
export async function createFsaSink(handle: FileSystemFileHandle, ref: { scheme: 'blob'; path: string }): Promise<WritableSink> {
  let w: FileSystemWritableFileStream;
  try { w = await handle.createWritable({ keepExistingData: false }); } catch (e) { throw fromDomError(e); }
  return createSink(handle.name, 'fsa', writableBackend(
    w,
    async (size) => ({ name: handle.name, ref, size }),
    // a user-picked file cannot be removed from here; truncating it is the best we can do
    async () => { const t = await handle.createWritable({ keepExistingData: false }); await t.close(); },
  ));
}

/* ------------------------------------------------------------------ File System Access "save as" */

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: { description?: string; accept: Record<string, string[]> }[];
  startIn?: string;
}
type ShowSaveFilePicker = (o?: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;

/** True when `showSaveFilePicker` exists (Chromium desktop; not Android WebView). */
export function canPickSaveFile(): boolean {
  return typeof (globalThis as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
}

/**
 * Ask the user where to save (must be called from a user gesture). Resolves null when the user
 * cancels; throws UNSUPPORTED when the API is missing.
 */
export async function pickSaveFile(suggestedName: string, mime = 'video/mp4'): Promise<FileSystemFileHandle | null> {
  const pick = (globalThis as unknown as { showSaveFilePicker?: ShowSaveFilePicker }).showSaveFilePicker;
  if (!pick) throw new PlatformError('UNSUPPORTED', 'Is browser mein "Save as" nahi hai; file download ho jayegi.');
  const ext = '.' + (suggestedName.split('.').pop() || 'mp4');
  try {
    return await pick({ suggestedName: safeFileName(suggestedName), types: [{ description: 'Studio47 export', accept: { [mime]: [ext] } }], startIn: 'videos' });
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') return null;
    throw fromDomError(e);
  }
}

/**
 * Save a Blob for the user: File System Access picker when available (streamed in chunks),
 * otherwise a classic `<a download>` click. Resolves false if the user cancelled the picker.
 */
export async function saveBlobAs(blob: Blob, name: string): Promise<boolean> {
  if (canPickSaveFile()) {
    const h = await pickSaveFile(name, blob.type || 'application/octet-stream');
    if (!h) return false;
    const w = await h.createWritable({ keepExistingData: false });
    try {
      for (let off = 0; off < blob.size; off += COPY_CHUNK) {
        await w.write({ type: 'write', position: off, data: new Uint8Array(await blob.slice(off, off + COPY_CHUNK).arrayBuffer()) });
      }
      await w.close();
    } catch (e) { await w.abort().catch(() => {}); throw fromDomError(e); }
    return true;
  }
  downloadBlob(blob, name);
  return true;
}

/** Trigger a browser download of a Blob. */
export function downloadBlob(blob: Blob, name: string): void {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc) throw new PlatformError('UNSUPPORTED', 'Download needs a browser window.');
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = safeFileName(name);
  a.rel = 'noopener';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
