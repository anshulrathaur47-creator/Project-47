/**
 * Android StorageAdapter (Capacitor).
 *
 * Layout in `Directory.Data` (the app's private filesDir):
 * ```
 * s47/projects/<id>/project.json        live project (atomic: project.json.tmp -> rename; previous kept as .bak)
 * s47/projects/<id>/meta.json           {name, updatedAt, createdAt, bytes} for a cheap project list
 * s47/projects/<id>/snapshots/vNNN.json immutable export snapshots
 * s47/projects/<id>/journal.json        crash-recovery journal (+ journal.meta.json)
 * s47/cache/<hash>.json                 KV cache entries ({k, v} with tagged binary values)
 * ```
 * Text is written in ≤ 256 KB pieces (`writeFile` then `appendFile`) so big projects never cross
 * the bridge as one giant string.
 *
 * Media is never read through `Filesystem.readFile`:
 * - content:// URIs from the picker are referenced in place (`scheme:'content'`), read with HTTP
 *   Range through the native `/_s47_media_/` route.
 * - absolute app paths (`scheme:'file'`: exports, copies) are read through `Capacitor.convertFileSrc`.
 * - dropped `File`s are copied into OPFS inside the WebView (or app storage through the plugin).
 * Exports stream into `filesDir/exports/` through the S47Files sink (positional writes supported).
 */
import { Directory, Encoding } from '@capacitor/filesystem';
import { serializeProject, type MediaRef, type Project } from '@s47/core';
import { PlatformError, isPlatformError } from '../errors.ts';
import { parseStoredProject } from '../projects.ts';
import { createSink, memorySinkBackend } from '../sink.ts';
import type {
  ExportSinkOptions, ImportMediaOptions, JournalEntry, KV, MediaSource, MediaStat, ProjectMeta, ReadableSource, ReadProjectOptions,
  StorageAdapter, WritableSink, WriteProjectOptions,
} from '../types.ts';
import { decodeValue, encodeValue, hashKey } from '../util/codec.ts';
import { fingerprintMedia } from '../util/fingerprint.ts';
import { httpRangeSource } from '../util/http.ts';
import { assertSafeId, assertSnapshotName, baseName, safeFileName } from '../util/names.ts';
import { copyBlobToOpfs, createOpfsSink, opfsDelete, opfsGetFile, opfsRoot } from '../web/opfs.ts';
import { s47MediaUrl } from '../capacitor-plugins.ts';
import { createPluginSink, uniqueAppPath, writeBlobToAppFile } from './appfile.ts';
import { cap, fsError, type CapacitorDeps } from './deps.ts';

const ROOT = 's47';
const PROJECTS = `${ROOT}/projects`;
const CACHE = `${ROOT}/cache`;
/** Characters per writeFile/appendFile call. */
export const TEXT_CHUNK = 256 * 1024;
const D = Directory.Data;
const UTF8 = Encoding.UTF8;

export interface CapacitorStorageAdapter extends StorageAdapter {
  readonly kind: 'capacitor';
  /** Absolute app path or content URI -> WebView URL. */
  urlFor(ref: MediaRef): string;
  /**
   * Make sure media is a real file on disk (needed by native share / gallery / ASR). OPFS and blob
   * media are copied into `filesDir/<dir>`; returns the absolute path plus a cleanup for temp copies.
   */
  materialize(ref: MediaRef, dir?: string): Promise<{ path?: string; uri?: string; cleanup: () => Promise<void> }>;
}

export function createCapacitorStorage(deps: CapacitorDeps): CapacitorStorageAdapter {
  const fs = deps.filesystem;
  const files = deps.files;
  const fetchFn = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const origin = deps.origin ?? 'https://localhost';
  const urlCache = new Map<string, string>();
  const memBlobs = new Map<string, Blob>();
  let memN = 0;
  let opfsP: Promise<boolean> | null = null;
  const useOpfs = () => {
    if (!opfsP) opfsP = deps.opfs === false ? Promise.resolve(false) : opfsRoot().then((r) => !!r, () => false);
    return opfsP;
  };

  /* -------------------------------------------------------------- text files */

  const pdir = (id: string) => `${PROJECTS}/${id}`;

  async function readText(path: string): Promise<string | null> {
    try {
      const r = await fs.readFile({ path, directory: D, encoding: UTF8 });
      return typeof r.data === 'string' ? r.data : await r.data.text();
    } catch (e) {
      const pe = fsError(e);
      if (pe.code === 'NOT_FOUND') return null;
      throw pe;
    }
  }

  /** Write text in chunks (writeFile then appendFile). Not atomic by itself. */
  async function writeTextChunked(path: string, text: string): Promise<void> {
    try {
      await fs.writeFile({ path, directory: D, encoding: UTF8, data: text.slice(0, TEXT_CHUNK), recursive: true });
      for (let i = TEXT_CHUNK; i < text.length; i += TEXT_CHUNK) {
        await fs.appendFile({ path, directory: D, encoding: UTF8, data: text.slice(i, i + TEXT_CHUNK) });
      }
    } catch (e) { throw fsError(e); }
  }

  async function remove(path: string): Promise<boolean> {
    try { await fs.deleteFile({ path, directory: D }); return true; } catch (e) {
      if (fsError(e).code === 'NOT_FOUND') return false;
      throw fsError(e);
    }
  }

  async function rename(from: string, to: string): Promise<void> {
    try { await fs.rename({ from, to, directory: D, toDirectory: D }); } catch (e) { throw fsError(e); }
  }

  /**
   * Atomic replace: write `<path>.tmp` completely, verify its length, then swap it in. The old file
   * becomes `<path>.bak`, so a crash at any point leaves either the old or the new complete file.
   */
  async function writeTextAtomic(path: string, text: string, verify = false): Promise<void> {
    const tmp = `${path}.tmp`;
    const bak = `${path}.bak`;
    await writeTextChunked(tmp, text);
    if (verify) {
      const written = await readText(tmp);
      if (written === null || written.length !== text.length) throw new PlatformError('IO', 'Project save verify fail hua (file adhoori likhi gayi).');
    }
    await remove(bak);
    try { await rename(path, bak); } catch (e) { if (!isPlatformError(e, 'NOT_FOUND')) throw e; }
    await rename(tmp, path);
  }

  /** Read a file written by {@link writeTextAtomic}, recovering from a crash between the renames. */
  async function readTextAtomic(path: string): Promise<string | null> {
    const main = await readText(path);
    if (main !== null) return main;
    for (const alt of [`${path}.tmp`, `${path}.bak`]) {
      const t = await readText(alt);
      if (t === null) continue;
      try { JSON.parse(t); return t; } catch { /* incomplete tmp: try the next one */ }
    }
    return null;
  }

  async function readdir(path: string): Promise<{ name: string; type: 'file' | 'directory' }[]> {
    try { return (await fs.readdir({ path, directory: D })).files.map((f) => ({ name: f.name, type: f.type })); } catch (e) {
      if (fsError(e).code === 'NOT_FOUND') return [];
      throw fsError(e);
    }
  }

  /* -------------------------------------------------------------- KV */

  const kvPath = (key: string) => `${CACHE}/${hashKey(key)}.json`;
  const cache: KV = {
    async get<T>(key: string) {
      const t = await readText(kvPath(key)).catch(() => null);
      if (t === null) return undefined;
      try {
        const o = JSON.parse(t) as { k: string; v: string };
        return o.k === key ? decodeValue<T>(o.v) : undefined; // hash collision = miss
      } catch { return undefined; }
    },
    async set(key, value) { await writeTextAtomic(kvPath(key), JSON.stringify({ k: key, v: encodeValue(value) })); },
    async delete(key) { await remove(kvPath(key)); await remove(`${kvPath(key)}.bak`); },
  };

  /* -------------------------------------------------------------- journal */

  async function readJournal(id: string): Promise<JournalEntry | null> {
    const t = await readText(`${pdir(id)}/journal.json`);
    if (t === null) return null;
    try {
      const j = JSON.parse(t) as JournalEntry;
      return j && typeof j.json === 'string' && j.projectId === id ? j : null;
    } catch { return null; } // torn write: no usable journal
  }
  async function journalMeta(id: string): Promise<{ updatedAt: number } | null> {
    const t = await readText(`${pdir(id)}/journal.meta.json`).catch(() => null);
    if (t === null) return null;
    try { return JSON.parse(t) as { updatedAt: number }; } catch { return null; }
  }
  async function clearJournal(id: string) {
    await remove(`${pdir(id)}/journal.meta.json`);
    await remove(`${pdir(id)}/journal.json`);
  }

  /* -------------------------------------------------------------- media */

  function urlFor(ref: MediaRef): string {
    switch (ref.scheme) {
      case 'content': return s47MediaUrl(ref.path, baseName(ref.path) || 'media', origin);
      case 'file': return deps.convertFileSrc(ref.path.startsWith('file://') ? ref.path : `file://${ref.path}`);
      case 'bundled': return ref.path;
      default: throw new PlatformError('INVALID_ARG', `No direct URL for ${ref.scheme} media`);
    }
  }

  async function nativeStat(ref: MediaRef): Promise<MediaStat | null> {
    const st = await cap(() => files.stat(ref.scheme === 'content' ? { uri: ref.path } : { path: ref.path })).catch((e) => {
      if (isPlatformError(e, 'NOT_FOUND')) return null;
      throw e;
    });
    if (!st || !st.exists) return null;
    if (typeof st.size === 'number' && st.size >= 0) return { size: st.size };
    try { return { size: await httpRangeSource(urlFor(ref), 'media', fetchFn).size() }; } catch { return null; }
  }

  async function indexMedia(fp: string, ref: MediaRef) {
    await cache.set(`media-index:${fp}`, ref).catch(() => {});
  }

  const adapter: CapacitorStorageAdapter = {
    kind: 'capacitor',
    cache,
    urlFor,

    async readProject(id: string, o: ReadProjectOptions = {}): Promise<Project> {
      assertSafeId(id);
      let json: string | null;
      if (o.snapshot) {
        assertSnapshotName(o.snapshot);
        json = await readText(`${pdir(id)}/snapshots/${o.snapshot}.json`);
      } else {
        json = await readTextAtomic(`${pdir(id)}/project.json`);
      }
      if (json === null) throw new PlatformError('NOT_FOUND', o.snapshot ? `Snapshot ${o.snapshot} nahi mila.` : 'Project nahi mila.');
      return parseStoredProject(json, o.snapshot ? `Snapshot ${o.snapshot}` : 'Project');
    },

    async writeProject(p: Project, o: WriteProjectOptions = {}) {
      assertSafeId(p.id);
      const json = serializeProject(p);
      if (o.snapshot) {
        assertSnapshotName(o.snapshot);
        const sp = `${pdir(p.id)}/snapshots/${o.snapshot}.json`;
        const existing = await readText(sp);
        if (existing !== null && existing !== json) throw new PlatformError('INVALID_ARG', `Snapshot ${o.snapshot} pehle se hai (snapshots badle nahi ja sakte).`);
        if (existing === null) await writeTextAtomic(sp, json, true);
      }
      await writeTextAtomic(`${pdir(p.id)}/project.json`, json, true);
      const bytes = new TextEncoder().encode(json).length;
      await writeTextAtomic(`${pdir(p.id)}/meta.json`, JSON.stringify({ name: p.name, updatedAt: p.updatedAt, createdAt: p.createdAt, bytes }));
      const jm = await journalMeta(p.id);
      if (jm && jm.updatedAt <= p.updatedAt) await clearJournal(p.id);
    },

    async listProjects(): Promise<ProjectMeta[]> {
      const dirs = (await readdir(PROJECTS)).filter((f) => f.type === 'directory');
      const out = await Promise.all(dirs.map(async ({ name: id }): Promise<ProjectMeta | null> => {
        const snaps = (await readdir(`${pdir(id)}/snapshots`))
          .filter((f) => f.type === 'file' && f.name.endsWith('.json')).map((f) => f.name.slice(0, -5)).sort();
        const jm = await journalMeta(id);
        let meta: { name: string; updatedAt: number; createdAt?: number; bytes: number } | null = null;
        const mt = await readTextAtomic(`${pdir(id)}/meta.json`).catch(() => null);
        if (mt) { try { meta = JSON.parse(mt); } catch { meta = null; } }
        if (!meta) {
          const pj = await readTextAtomic(`${pdir(id)}/project.json`).catch(() => null);
          if (pj) {
            try { const p = JSON.parse(pj) as Project; meta = { name: p.name ?? id, updatedAt: p.updatedAt ?? 0, createdAt: p.createdAt, bytes: pj.length }; } catch { meta = { name: id, updatedAt: 0, bytes: pj.length }; }
          }
        }
        if (!meta) {
          if (!jm) return null; // empty folder
          const j = await readJournal(id);
          let name = id;
          try { name = (JSON.parse(j?.json ?? '{}') as { name?: string }).name ?? id; } catch { /* keep id */ }
          return { id, name, updatedAt: jm.updatedAt, bytes: j?.json.length ?? 0, snapshots: snaps, hasJournal: true };
        }
        return { id, name: meta.name, updatedAt: meta.updatedAt, createdAt: meta.createdAt, bytes: meta.bytes, snapshots: snaps, hasJournal: !!jm && jm.updatedAt > meta.updatedAt };
      }));
      return out.filter((m): m is ProjectMeta => !!m).sort((a, b) => b.updatedAt - a.updatedAt);
    },

    async deleteProject(id: string) {
      assertSafeId(id);
      const existed = (await readdir(pdir(id))).length > 0;
      if (!existed) return false;
      try { await fs.rmdir({ path: pdir(id), directory: D, recursive: true }); } catch (e) {
        if (fsError(e).code !== 'NOT_FOUND') throw fsError(e);
      }
      return true;
    },

    async listSnapshots(id: string) {
      assertSafeId(id);
      return (await readdir(`${pdir(id)}/snapshots`)).filter((f) => f.name.endsWith('.json')).map((f) => f.name.slice(0, -5)).sort();
    },

    async writeJournal(p: Project) {
      assertSafeId(p.id);
      const entry: JournalEntry = { projectId: p.id, json: serializeProject(p), updatedAt: p.updatedAt, writtenAt: Date.now() };
      // journal is written plainly (a torn write just means no recovery); meta last so it never points at a missing journal
      await writeTextChunked(`${pdir(p.id)}/journal.json`, JSON.stringify(entry));
      await writeTextChunked(`${pdir(p.id)}/journal.meta.json`, JSON.stringify({ updatedAt: p.updatedAt, writtenAt: entry.writtenAt }));
    },
    async readJournal(id: string) { assertSafeId(id); return readJournal(id); },
    async clearJournal(id: string) { assertSafeId(id); await clearJournal(id); },

    async importMedia(src: MediaSource, o: ImportMediaOptions = {}): Promise<MediaRef> {
      if (!(src instanceof Blob)) {
        if (src?.kind !== 'native' || typeof src.uri !== 'string' || !src.uri) throw new PlatformError('INVALID_ARG', 'importMedia needs a File or a content:// URI');
        const ref: MediaRef = /^content:/i.test(src.uri)
          ? { scheme: 'content', path: src.uri }
          : { scheme: 'file', path: src.uri.replace(/^file:\/\//i, '') };
        const st = await nativeStat(ref);
        if (!st) throw new PlatformError('NOT_FOUND', `File nahi mili: ${src.name ?? baseName(src.uri)}`);
        o.onProgress?.(st.size, st.size);
        try { await indexMedia(await fingerprintMedia(httpRangeSource(urlFor(ref), src.name ?? 'media', fetchFn)), ref); } catch { /* best effort */ }
        return ref;
      }
      const file = src as File;
      const name = safeFileName(file.name || 'media');
      const fp = await fingerprintMedia(file);
      const known = await adapter.findByFingerprint!(fp);
      if (known) { o.onProgress?.(file.size, file.size); return known; }
      let ref: MediaRef;
      if (await useOpfs()) {
        ref = { scheme: 'opfs', path: await copyBlobToOpfs('media', name, file, o) };
      } else {
        const f = await writeBlobToAppFile(files, await uniqueAppPath(files, 'media', name), file, o);
        ref = { scheme: 'file', path: f.path };
      }
      await indexMedia(fp, ref);
      return ref;
    },

    async openMedia(ref: MediaRef): Promise<Blob | ReadableSource> {
      switch (ref.scheme) {
        case 'content':
        case 'file': {
          if (!(await nativeStat(ref))) throw new PlatformError('NOT_FOUND', `Media file nahi mili: ${baseName(ref.path)}. Relink karo.`);
          return httpRangeSource(urlFor(ref), baseName(ref.path), fetchFn);
        }
        case 'bundled': return httpRangeSource(ref.path, baseName(ref.path), fetchFn);
        case 'opfs': {
          const f = await opfsGetFile(ref.path).catch(() => null);
          if (!f) throw new PlatformError('NOT_FOUND', 'Media file nahi mili. Relink karo.');
          return f;
        }
        case 'blob': {
          const b = ref.path.startsWith('mem:') ? memBlobs.get(ref.path.slice(4)) : undefined;
          if (!b) throw new PlatformError('NOT_FOUND', 'Media file nahi mili. Relink karo.');
          return b;
        }
        default: throw new PlatformError('UNSUPPORTED', `Unknown media scheme ${(ref as MediaRef).scheme}`);
      }
    },

    async mediaUrl(ref: MediaRef) {
      if (ref.scheme === 'content' || ref.scheme === 'file' || ref.scheme === 'bundled') return urlFor(ref);
      const k = `${ref.scheme}:${ref.path}`;
      const hit = urlCache.get(k);
      if (hit) return hit;
      const b = await adapter.openMedia(ref);
      const url = b instanceof Blob ? URL.createObjectURL(b) : b.url;
      urlCache.set(k, url);
      return url;
    },

    async statMedia(ref: MediaRef): Promise<MediaStat | null> {
      switch (ref.scheme) {
        case 'content':
        case 'file': return nativeStat(ref).catch(() => null);
        case 'opfs': { const f = await opfsGetFile(ref.path).catch(() => null); return f ? { size: f.size, mtimeMs: f.lastModified } : null; }
        case 'bundled': try { return { size: await httpRangeSource(ref.path, 'asset', fetchFn).size() }; } catch { return null; }
        case 'blob': { const b = memBlobs.get(ref.path.slice(4)); return b ? { size: b.size } : null; }
        default: return null;
      }
    },

    async deleteMedia(ref: MediaRef) {
      const url = urlCache.get(`${ref.scheme}:${ref.path}`);
      if (url) { URL.revokeObjectURL?.(url); urlCache.delete(`${ref.scheme}:${ref.path}`); }
      if (ref.scheme === 'opfs') return opfsDelete(ref.path);
      if (ref.scheme === 'blob') return memBlobs.delete(ref.path.slice(4));
      // only our own copies/exports inside app storage; picked documents belong to the user
      if (ref.scheme === 'file' && /\/(media|exports)\/[^/]+$/.test(ref.path)) {
        return (await cap(() => files.deleteFile({ path: ref.path }))).deleted;
      }
      return false;
    },

    async findByFingerprint(fp: string) {
      const ref = await cache.get<MediaRef>(`media-index:${fp}`).catch(() => undefined);
      if (!ref) return null;
      return (await adapter.statMedia(ref)) ? ref : null;
    },

    async createExportSink(name: string, _o: ExportSinkOptions = {}): Promise<WritableSink> {
      const fileName = safeFileName(name, 'export.mp4');
      try {
        const rel = await uniqueAppPath(files, 'exports', fileName);
        return await createPluginSink(files, rel, baseName(rel));
      } catch (e) {
        // plugin missing (e.g. running the Android build in a desktop browser): OPFS, then memory
        if (!isPlatformError(e, 'UNSUPPORTED') && !/not implemented|not available/i.test(String((e as Error)?.message))) throw e;
      }
      if (await useOpfs()) return createOpfsSink(fileName);
      return createSink(fileName, 'memory', memorySinkBackend(async (blob, size) => {
        const key = `x${++memN}`;
        memBlobs.set(key, new Blob([blob], { type: 'video/mp4' }));
        return { name: fileName, ref: { scheme: 'blob', path: `mem:${key}` }, size };
      }));
    },

    async materialize(ref: MediaRef, dir = 'share') {
      if (ref.scheme === 'file') return { path: ref.path, cleanup: async () => {} };
      if (ref.scheme === 'content') return { uri: ref.path, cleanup: async () => {} };
      const src = await adapter.openMedia(ref);
      const blob = src instanceof Blob ? src : await src.blob();
      const name = safeFileName((blob as File).name || baseName(ref.path).replace(/^mem:/, '') || 'studio47.mp4');
      const f = await writeBlobToAppFile(files, await uniqueAppPath(files, dir, name), blob);
      return { path: f.path, cleanup: async () => { await files.deleteFile({ path: f.path }).catch(() => {}); } };
    },
  };
  return adapter;
}
