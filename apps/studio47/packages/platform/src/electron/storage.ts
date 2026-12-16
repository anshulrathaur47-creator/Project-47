/**
 * Desktop StorageAdapter over `window.s47desktop` (see `../ipc-contract.ts`).
 *
 * - Projects: `%APPDATA%/Studio47/projects/<id>/project.json`, written atomically by main
 *   (tmp + fsync + rename, `.bak` kept). Snapshots under `snapshots/vNNN.json`.
 * - Journal + KV: main's cache (`userData/cache`, atomic writes), keys prefixed `j:` and `c:`.
 * - Media: referenced by absolute path (`{scheme:'file'}`), read through `s47://media/` with HTTP
 *   Range. A dropped `File` (no path in sandboxed renderers) is copied into `userData/media`
 *   through the export-sink IPC, so it survives restarts.
 * - Exports: positional writes over IPC into `<Videos>/Studio47/<name>.part`, renamed on close.
 */
import { serializeProject, type MediaRef, type Project } from '@s47/core';
import { parseStoredProject } from '../projects.ts';
import type { S47DesktopApi, S47PlatformInfo } from '../ipc-contract.ts';
import { PlatformError, fromIpcError } from '../errors.ts';
import { createSink } from '../sink.ts';
import type {
  ExportSinkOptions, ImportMediaOptions, JournalEntry, KV, MediaSource, MediaStat, ProjectMeta, ReadableSource, ReadProjectOptions,
  StorageAdapter, WritableSink, WriteProjectOptions,
} from '../types.ts';
import { decodeValue, encodeValue } from '../util/codec.ts';
import { fingerprintMedia } from '../util/fingerprint.ts';
import { httpRangeSource } from '../util/http.ts';
import { assertSafeId, assertSnapshotName, baseName, safeFileName } from '../util/names.ts';
import { opfsDelete, opfsGetFile } from '../web/opfs.ts';

/** Largest single IPC write (the contract rejects > 64 MB and recommends ≤ 16 MB). */
export const IPC_MAX_CHUNK = 16 << 20;
/** Chunk size used when copying a dropped File into userData/media. */
const COPY_CHUNK = 8 << 20;

const te = new TextEncoder();
const td = new TextDecoder();

/** Call an IPC method and convert its error into a PlatformError. */
export async function ipc<T>(p: Promise<T> | (() => Promise<T>)): Promise<T> {
  try { return await (typeof p === 'function' ? p() : p); } catch (e) { throw fromIpcError(e); }
}

export interface ElectronStorageAdapter extends StorageAdapter {
  readonly kind: 'electron';
  /** Cached platform info (paths etc.). */
  info(): Promise<S47PlatformInfo>;
}

export interface ElectronStorageOptions {
  /** `fetch` used for range reads (tests inject one). */
  fetch?: typeof fetch;
}

export function createElectronStorage(api: S47DesktopApi, opts: ElectronStorageOptions = {}): ElectronStorageAdapter {
  const fetchFn = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  let infoP: Promise<S47PlatformInfo> | null = null;
  const info = () => {
    if (!infoP) { infoP = ipc(() => api.info()); infoP.catch(() => { infoP = null; }); }
    return infoP;
  };
  const urlCache = new Map<string, string>();

  const cache: KV = {
    async get<T>(key: string) {
      const b = await ipc(() => api.fs.cacheGet(`c:${key}`));
      if (!b) return undefined;
      try { return decodeValue<T>(td.decode(b)); } catch { return undefined; } // corrupt entry = miss
    },
    async set(key, value) { await ipc(() => api.fs.cacheSet(`c:${key}`, te.encode(encodeValue(value)))); },
    async delete(key) { await ipc(() => api.fs.cacheSet(`c:${key}`, null)); },
  };

  async function readJournal(id: string): Promise<JournalEntry | null> {
    const b = await ipc(() => api.fs.cacheGet(`j:${id}`));
    if (!b) return null;
    try {
      const j = JSON.parse(td.decode(b)) as JournalEntry;
      return j && typeof j.json === 'string' ? j : null;
    } catch { return null; }
  }

  function readableFor(path: string): ReadableSource {
    return httpRangeSource(api.media.toUrl(path), baseName(path), fetchFn);
  }

  async function copyFileIn(file: File, o: ImportMediaOptions): Promise<string> {
    const dir = `${(await info()).paths.userData}/media`;
    const sinkId = await ipc(() => api.export.createExportSink(safeFileName(file.name || 'media'), dir));
    try {
      for (let off = 0; off < file.size; off += COPY_CHUNK) {
        if (o.signal?.aborted) throw new PlatformError('CANCELLED');
        const chunk = new Uint8Array(await file.slice(off, Math.min(file.size, off + COPY_CHUNK)).arrayBuffer());
        await ipc(() => api.export.write(sinkId, off, chunk));
        o.onProgress?.(Math.min(file.size, off + COPY_CHUNK), file.size);
      }
      return await ipc(() => api.export.close(sinkId));
    } catch (e) {
      await api.export.abort(sinkId).catch(() => {});
      throw e;
    }
  }

  const adapter: ElectronStorageAdapter = {
    kind: 'electron',
    info,
    cache,

    async readProject(id: string, o: ReadProjectOptions = {}): Promise<Project> {
      assertSafeId(id);
      if (o.snapshot) assertSnapshotName(o.snapshot);
      const json = await ipc(() => api.fs.readProjectJson(id, o.snapshot ? { snapshot: o.snapshot } : undefined));
      return parseStoredProject(json, o.snapshot ? `Snapshot ${o.snapshot}` : "Project");
    },

    async writeProject(p: Project, o: WriteProjectOptions = {}) {
      assertSafeId(p.id);
      const json = serializeProject(p);
      if (o.snapshot) {
        assertSnapshotName(o.snapshot);
        const existing = await api.fs.readProjectJson(p.id, { snapshot: o.snapshot }).catch(() => null);
        if (existing !== null && existing !== json) throw new PlatformError('INVALID_ARG', `Snapshot ${o.snapshot} pehle se hai (snapshots badle nahi ja sakte).`);
      }
      await ipc(() => api.fs.writeProjectJson(p.id, json, o.snapshot ? { snapshot: o.snapshot } : undefined));
      const j = await readJournal(p.id).catch(() => null);
      if (j && j.updatedAt <= p.updatedAt) await ipc(() => api.fs.cacheSet(`j:${p.id}`, null));
    },

    async listProjects(): Promise<ProjectMeta[]> {
      const list = await ipc(() => api.fs.listProjects());
      const metas = await Promise.all(list.map(async (e): Promise<ProjectMeta> => {
        const j = await readJournal(e.id).catch(() => null);
        return { id: e.id, name: e.name, updatedAt: e.updatedAt, bytes: e.bytes, snapshots: [...e.snapshots], hasJournal: !!j && j.updatedAt > e.updatedAt };
      }));
      return metas.sort((a, b) => b.updatedAt - a.updatedAt);
    },

    async deleteProject(id: string) {
      assertSafeId(id);
      await ipc(() => api.fs.cacheSet(`j:${id}`, null));
      return ipc(() => api.fs.deleteProject(id));
    },

    async listSnapshots(id: string) {
      assertSafeId(id);
      const e = (await ipc(() => api.fs.listProjects())).find((x) => x.id === id);
      return e ? [...e.snapshots].sort() : [];
    },

    async writeJournal(p: Project) {
      assertSafeId(p.id);
      const entry: JournalEntry = { projectId: p.id, json: serializeProject(p), updatedAt: p.updatedAt, writtenAt: Date.now() };
      await ipc(() => api.fs.cacheSet(`j:${p.id}`, te.encode(JSON.stringify(entry))));
    },
    async readJournal(id: string) { assertSafeId(id); return readJournal(id); },
    async clearJournal(id: string) { assertSafeId(id); await ipc(() => api.fs.cacheSet(`j:${id}`, null)); },

    async importMedia(src: MediaSource, o: ImportMediaOptions = {}): Promise<MediaRef> {
      if (!(src instanceof Blob)) {
        if (src?.kind !== 'native' || typeof src.uri !== 'string' || !src.uri) throw new PlatformError('INVALID_ARG', 'importMedia needs a File or a native path');
        const st = await ipc(() => api.media.stat(src.uri));
        if (!st) throw new PlatformError('NOT_FOUND', `File nahi mili: ${baseName(src.uri)}`);
        o.onProgress?.(st.size, st.size);
        const ref: MediaRef = { scheme: 'file', path: src.uri };
        try { await cache.set(`media-index:${await fingerprintMedia(readableFor(src.uri))}`, src.uri); } catch { /* index is best effort */ }
        return ref;
      }
      const file = src as File;
      const fp = await fingerprintMedia(file);
      const known = await cache.get<string>(`media-index:${fp}`).catch(() => undefined);
      if (known && (await ipc(() => api.media.stat(known)))) { o.onProgress?.(file.size, file.size); return { scheme: 'file', path: known }; }
      const path = await copyFileIn(file, o);
      await cache.set(`media-index:${fp}`, path).catch(() => {});
      return { scheme: 'file', path };
    },

    async openMedia(ref: MediaRef): Promise<Blob | ReadableSource> {
      switch (ref.scheme) {
        case 'file': {
          if (!(await ipc(() => api.media.stat(ref.path)))) throw new PlatformError('NOT_FOUND', `Media file nahi mili: ${baseName(ref.path)}. Relink karo.`);
          return readableFor(ref.path);
        }
        case 'bundled': return httpRangeSource(ref.path, baseName(ref.path), fetchFn);
        case 'opfs': {
          const f = await opfsGetFile(ref.path);
          if (!f) throw new PlatformError('NOT_FOUND', 'Media file nahi mili. Relink karo.');
          return f;
        }
        default: throw new PlatformError('UNSUPPORTED', `Media scheme ${ref.scheme} desktop par support nahi hai. File dobara import karo.`);
      }
    },

    async mediaUrl(ref: MediaRef) {
      if (ref.scheme === 'file') return api.media.toUrl(ref.path);
      if (ref.scheme === 'bundled') return ref.path;
      const k = `${ref.scheme}:${ref.path}`;
      const hit = urlCache.get(k);
      if (hit) return hit;
      const src = await adapter.openMedia(ref);
      const url = src instanceof Blob ? URL.createObjectURL(src) : src.url;
      urlCache.set(k, url);
      return url;
    },

    async statMedia(ref: MediaRef): Promise<MediaStat | null> {
      if (ref.scheme === 'file') return ipc(() => api.media.stat(ref.path));
      if (ref.scheme === 'opfs') { const f = await opfsGetFile(ref.path).catch(() => null); return f ? { size: f.size, mtimeMs: f.lastModified } : null; }
      if (ref.scheme === 'bundled') { try { return { size: await httpRangeSource(ref.path, 'asset', fetchFn).size() }; } catch { return null; } }
      return null;
    },

    async deleteMedia(ref: MediaRef) {
      // Only OPFS copies are app-owned here; files on disk belong to the user (even our userData/media copies
      // may be shared by several projects through the fingerprint index).
      if (ref.scheme === 'opfs') return opfsDelete(ref.path);
      return false;
    },

    async findByFingerprint(fp: string) {
      const known = await cache.get<string>(`media-index:${fp}`).catch(() => undefined);
      if (!known) return null;
      return (await ipc(() => api.media.stat(known)).catch(() => null)) ? { scheme: 'file', path: known } : null;
    },

    async createExportSink(name: string, o: ExportSinkOptions = {}): Promise<WritableSink> {
      const fileName = safeFileName(name, 'export.mp4');
      const sinkId = await ipc(() => api.export.createExportSink(fileName, o.dir));
      return createSink(fileName, 'ipc', {
        async writeAt(position, data) {
          for (let off = 0; off < data.length; off += IPC_MAX_CHUNK) {
            const part = off === 0 && data.length <= IPC_MAX_CHUNK ? data : data.subarray(off, Math.min(data.length, off + IPC_MAX_CHUNK));
            await ipc(() => api.export.write(sinkId, position + off, part));
          }
        },
        async finish(size) {
          const path = await ipc(() => api.export.close(sinkId));
          return { name: baseName(path), ref: { scheme: 'file', path }, size, path };
        },
        async discard() { await ipc(() => api.export.abort(sinkId)); },
      });
    },
  };
  return adapter;
}
