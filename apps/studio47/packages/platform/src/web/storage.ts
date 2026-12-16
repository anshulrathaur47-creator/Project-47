/**
 * Web/dev StorageAdapter: IndexedDB for projects, snapshots, journal, KV and secrets; OPFS for
 * media copies and exports (IndexedDB Blobs, then memory, as fallbacks).
 */
import { serializeProject, type MediaRef, type Project } from '@s47/core';
import { parseStoredProject } from '../projects.ts';
import { PlatformError, fromDomError } from '../errors.ts';
import { createSink, memorySinkBackend } from '../sink.ts';
import type {
  ExportSinkOptions, ImportMediaOptions, JournalEntry, KV, MediaSource, MediaStat, ProjectMeta, ReadableSource, ReadProjectOptions,
  StorageAdapter, WritableSink, WriteProjectOptions,
} from '../types.ts';
import { fingerprintMedia } from '../util/fingerprint.ts';
import { httpRangeSource } from '../util/http.ts';
import { assertSafeId, assertSnapshotName, safeFileName } from '../util/names.ts';
import { openS47Db, type S47Database } from './idb.ts';
import { copyBlobToOpfs, createFsaSink, createOpfsSink, opfsDelete, opfsGetFile, opfsRoot } from './opfs.ts';

export interface WebStorageOptions {
  /** IndexedDB database name (tests use unique names). */
  dbName?: string;
  /** Use OPFS for media/exports. Default: auto-detect. `false` forces the IndexedDB/memory fallbacks. */
  opfs?: boolean;
}

export interface WebStorageAdapter extends StorageAdapter {
  readonly kind: 'web';
  /** Which media backend is in use. */
  readonly mediaBackend: 'opfs' | 'indexeddb';
  /** Close the database (tests, page teardown). */
  close(): void;
  /** Raw database handle for the web bridge (secrets) and tests. */
  readonly db: S47Database;
}

const memBlobs = new Map<string, Blob>();
let memCounter = 0;

function keyFor(prefix: string): string {
  memCounter++;
  return `${prefix}${Date.now().toString(36)}-${memCounter.toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
}

export async function createWebStorage(opts: WebStorageOptions = {}): Promise<WebStorageAdapter> {
  if (typeof indexedDB === 'undefined') throw new PlatformError('UNSUPPORTED', 'Is browser mein IndexedDB nahi hai; projects save nahi ho sakte.');
  let db: S47Database;
  try { db = await openS47Db(opts.dbName); } catch (e) { throw fromDomError(e); }
  const useOpfs = opts.opfs === false ? false : !!(await opfsRoot());
  const urlCache = new Map<string, string>();

  const refKey = (ref: MediaRef) => `${ref.scheme}:${ref.path}`;

  async function readMediaBlob(ref: MediaRef): Promise<Blob | null> {
    if (ref.scheme === 'opfs') return useOpfs || (await opfsRoot()) ? opfsGetFile(ref.path) : null;
    if (ref.scheme === 'blob') {
      if (ref.path.startsWith('idb:')) return (await db.get('blobs', ref.path.slice(4))) ?? null;
      if (ref.path.startsWith('mem:')) return memBlobs.get(ref.path.slice(4)) ?? null;
      if (ref.path.startsWith('fsa:')) {
        const h = (await db.get('kv', `fsa:${ref.path.slice(4)}`)) as FileSystemFileHandle | undefined;
        if (!h) return null;
        try { return await h.getFile(); } catch (e) { throw fromDomError(e); }
      }
      return null;
    }
    return null;
  }

  const cache: KV = {
    async get<T>(key: string) { try { return (await db.get('kv', `c:${key}`)) as T | undefined; } catch (e) { throw fromDomError(e); } },
    async set(key, value) { try { await db.put('kv', value, `c:${key}`); } catch (e) { throw fromDomError(e); } },
    async delete(key) { try { await db.delete('kv', `c:${key}`); } catch (e) { throw fromDomError(e); } },
  };

  const adapter: WebStorageAdapter = {
    kind: 'web',
    mediaBackend: useOpfs ? 'opfs' : 'indexeddb',
    db,
    close() { db.close(); for (const u of urlCache.values()) URL.revokeObjectURL?.(u); urlCache.clear(); },
    cache,

    async readProject(id: string, o: ReadProjectOptions = {}): Promise<Project> {
      assertSafeId(id);
      let json: string | undefined;
      if (o.snapshot) {
        assertSnapshotName(o.snapshot);
        json = (await db.get('snapshots', `${id}/${o.snapshot}`))?.json;
      } else {
        json = (await db.get('projects', id))?.json;
      }
      if (json === undefined) throw new PlatformError('NOT_FOUND', o.snapshot ? `Snapshot ${o.snapshot} nahi mila.` : 'Project nahi mila.');
      return parseStoredProject(json, o.snapshot ? `Snapshot ${o.snapshot}` : "Project");
    },

    async writeProject(p: Project, o: WriteProjectOptions = {}) {
      assertSafeId(p.id);
      if (o.snapshot) assertSnapshotName(o.snapshot);
      const json = serializeProject(p);
      const bytes = new TextEncoder().encode(json).length;
      try {
        const tx = db.transaction(['projects', 'snapshots', 'journal'], 'readwrite');
        const done = tx.done;
        if (o.snapshot) {
          const key = `${p.id}/${o.snapshot}`;
          const existing = await tx.objectStore('snapshots').get(key);
          if (existing && existing.json !== json) {
            tx.abort();
            await done.catch(() => {});
            throw new PlatformError('INVALID_ARG', `Snapshot ${o.snapshot} pehle se hai (snapshots badle nahi ja sakte).`);
          }
          if (!existing) await tx.objectStore('snapshots').put({ key, projectId: p.id, name: o.snapshot, json, savedAt: Date.now() });
        }
        await tx.objectStore('projects').put({ id: p.id, json, name: p.name, updatedAt: p.updatedAt, createdAt: p.createdAt, bytes });
        const j = await tx.objectStore('journal').get(p.id);
        // keep a journal that is newer than what we just saved (edits made while saving)
        if (j && j.updatedAt <= p.updatedAt) await tx.objectStore('journal').delete(p.id);
        await done;
      } catch (e) { throw fromDomError(e); }
    },

    async listProjects(): Promise<ProjectMeta[]> {
      const [rows, snaps, journals] = await Promise.all([db.getAll('projects'), db.getAllKeys('snapshots'), db.getAll('journal')]);
      const snapMap = new Map<string, string[]>();
      for (const k of snaps) {
        const i = k.lastIndexOf('/');
        const pid = k.slice(0, i);
        if (!snapMap.has(pid)) snapMap.set(pid, []);
        snapMap.get(pid)!.push(k.slice(i + 1));
      }
      const jMap = new Map(journals.map((j) => [j.projectId, j]));
      const metas: ProjectMeta[] = rows.map((r) => ({
        id: r.id, name: r.name, updatedAt: r.updatedAt, createdAt: r.createdAt, bytes: r.bytes,
        snapshots: (snapMap.get(r.id) ?? []).sort(),
        hasJournal: (jMap.get(r.id)?.updatedAt ?? -Infinity) > r.updatedAt,
      }));
      // a project that crashed before its first save exists only as a journal
      for (const j of journals) {
        if (rows.some((r) => r.id === j.projectId)) continue;
        let name = j.projectId;
        try { name = (JSON.parse(j.json) as { name?: string }).name ?? name; } catch { /* keep id */ }
        metas.push({ id: j.projectId, name, updatedAt: j.updatedAt, bytes: j.json.length, snapshots: [], hasJournal: true });
      }
      return metas.sort((a, b) => b.updatedAt - a.updatedAt);
    },

    async deleteProject(id: string) {
      assertSafeId(id);
      const tx = db.transaction(['projects', 'snapshots', 'journal'], 'readwrite');
      const had = !!(await tx.objectStore('projects').get(id)) || !!(await tx.objectStore('journal').get(id));
      await tx.objectStore('projects').delete(id);
      await tx.objectStore('journal').delete(id);
      for (const k of await tx.objectStore('snapshots').index('byProject').getAllKeys(id)) await tx.objectStore('snapshots').delete(k);
      await tx.done;
      return had;
    },

    async listSnapshots(id: string) {
      assertSafeId(id);
      const keys = await db.getAllKeysFromIndex('snapshots', 'byProject', id);
      return keys.map((k) => k.slice(k.lastIndexOf('/') + 1)).sort();
    },

    async writeJournal(p: Project) {
      assertSafeId(p.id);
      try { await db.put('journal', { projectId: p.id, json: serializeProject(p), updatedAt: p.updatedAt, writtenAt: Date.now() }); } catch (e) { throw fromDomError(e); }
    },
    async readJournal(id: string): Promise<JournalEntry | null> {
      assertSafeId(id);
      return (await db.get('journal', id)) ?? null;
    },
    async clearJournal(id: string) {
      assertSafeId(id);
      await db.delete('journal', id);
    },

    async importMedia(src: MediaSource, o: ImportMediaOptions = {}): Promise<MediaRef> {
      if (!(src instanceof Blob)) throw new PlatformError('UNSUPPORTED', 'Browser mein sirf picked/dropped files import ho sakti hain.');
      const name = safeFileName((src as File).name || 'media');
      const fp = await fingerprintMedia(src);
      const known = await db.get('mediaIndex', fp);
      if (known && (await adapter.statMedia(known.ref))) { o.onProgress?.(src.size, src.size); return known.ref; }
      let ref: MediaRef;
      if (useOpfs) {
        ref = { scheme: 'opfs', path: await copyBlobToOpfs('media', name, src, o) };
      } else {
        const key = keyFor('m-');
        try { await db.put('blobs', new Blob([src], { type: src.type }), key); } catch (e) { throw fromDomError(e); }
        o.onProgress?.(src.size, src.size);
        ref = { scheme: 'blob', path: `idb:${key}` };
      }
      await db.put('mediaIndex', { fingerprint: fp, ref, size: src.size, name });
      return ref;
    },

    async openMedia(ref: MediaRef): Promise<Blob | ReadableSource> {
      if (ref.scheme === 'bundled') return httpRangeSource(ref.path, ref.path.split('/').pop() || 'asset');
      if (ref.scheme === 'file' || ref.scheme === 'content') throw new PlatformError('UNSUPPORTED', 'Ye media sirf Studio47 app (Android/Windows) mein khulta hai. File dobara import karo.');
      const b = await readMediaBlob(ref);
      if (!b) throw new PlatformError('NOT_FOUND', 'Media file nahi mili. Relink karo.');
      return b;
    },

    async mediaUrl(ref: MediaRef) {
      if (ref.scheme === 'bundled') return ref.path;
      const k = refKey(ref);
      const hit = urlCache.get(k);
      if (hit) return hit;
      const b = await adapter.openMedia(ref);
      const url = b instanceof Blob ? URL.createObjectURL(b) : b.url;
      urlCache.set(k, url);
      return url;
    },

    async statMedia(ref: MediaRef): Promise<MediaStat | null> {
      if (ref.scheme === 'bundled') {
        try { return { size: await httpRangeSource(ref.path, 'asset').size() }; } catch { return null; }
      }
      if (ref.scheme === 'file' || ref.scheme === 'content') return null;
      const b = await readMediaBlob(ref).catch(() => null);
      return b ? { size: b.size, mtimeMs: (b as File).lastModified } : null;
    },

    async deleteMedia(ref: MediaRef) {
      let ok = false;
      if (ref.scheme === 'opfs') ok = await opfsDelete(ref.path);
      else if (ref.scheme === 'blob' && ref.path.startsWith('idb:')) {
        ok = !!(await db.get('blobs', ref.path.slice(4)));
        await db.delete('blobs', ref.path.slice(4));
      } else if (ref.scheme === 'blob' && ref.path.startsWith('mem:')) ok = memBlobs.delete(ref.path.slice(4));
      const url = urlCache.get(refKey(ref));
      if (url) { URL.revokeObjectURL?.(url); urlCache.delete(refKey(ref)); }
      const tx = db.transaction('mediaIndex', 'readwrite');
      for (const row of await tx.store.getAll()) if (row.ref.scheme === ref.scheme && row.ref.path === ref.path) await tx.store.delete(row.fingerprint);
      await tx.done;
      return ok;
    },

    async findByFingerprint(fp: string) {
      const row = await db.get('mediaIndex', fp).catch(() => undefined);
      if (!row) return null;
      return (await adapter.statMedia(row.ref)) ? row.ref : null;
    },

    async createExportSink(name: string, o: ExportSinkOptions = {}): Promise<WritableSink> {
      const fileName = safeFileName(name, 'export.mp4');
      if (o.handle) {
        const key = keyFor('h-');
        await db.put('kv', o.handle, `fsa:${key}`);
        return createFsaSink(o.handle, { scheme: 'blob', path: `fsa:${key}` });
      }
      if (useOpfs) return createOpfsSink(fileName);
      // fallback: assemble in memory, then persist to IndexedDB (or keep in memory if that fails)
      return createSink(fileName, 'memory', memorySinkBackend(async (blob, size) => {
        const key = keyFor('x-');
        const typed = new Blob([blob], { type: fileName.endsWith('.mp4') ? 'video/mp4' : blob.type });
        try {
          await db.put('blobs', typed, key);
          return { name: fileName, ref: { scheme: 'blob', path: `idb:${key}` }, size };
        } catch {
          memBlobs.set(key, typed);
          return { name: fileName, ref: { scheme: 'blob', path: `mem:${key}` }, size };
        }
      }));
    },
  };
  return adapter;
}
