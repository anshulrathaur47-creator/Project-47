/**
 * `.s47` project archives: a plain ZIP (STORE) that any unzip tool can open.
 *
 * ```
 * manifest.json                 { format:'s47', formatVersion:1, projectId, name, media:[...], missing:[...] }
 * project.json                  the project exactly as serializeProject() writes it
 * media/<assetId>/<file name>   optional media copies (bundled assets are never included)
 * ```
 * Import never trusts paths inside the archive: media entries are looked up by the manifest and
 * imported through `StorageAdapter.importMedia`, so they land in app storage under safe names.
 */
import { applyCommands, cmd, newId, serializeProject, type CommandOf, type Id, type MediaRef, type Project } from '@s47/core';
import { PlatformError, isPlatformError, throwIfAborted } from './errors.ts';
import { parseStoredProject } from './projects.ts';
import type { StorageAdapter } from './types.ts';
import { safeFileName } from './util/names.ts';
import { createZip, readZip, type ZipEntry, type ZipInputEntry } from './util/zip.ts';

export const S47_FORMAT_VERSION = 1;
export const S47_MIME = 'application/x-studio47';

export interface S47ManifestMedia {
  assetId: Id;
  /** Path inside the archive. */
  path: string;
  name: string;
  size: number;
  fingerprint: string;
  kind: string;
}

export interface S47Manifest {
  format: 's47';
  formatVersion: number;
  app: 'Studio47';
  projectId: Id;
  name: string;
  schema: number;
  exportedAt: number;
  media: S47ManifestMedia[];
  /** Assets whose media could not be read when exporting. */
  missing: Id[];
}

export type ArchiveProgress = { phase: 'read' | 'zip' | 'unzip' | 'import'; done: number; total: number };

export interface ExportArchiveOptions {
  /** Include media copies (default true). Without media the archive is tiny and relinks by fingerprint on import. */
  includeMedia?: boolean;
  /** Skip media files larger than this (bytes). */
  maxMediaBytes?: number;
  signal?: AbortSignal;
  onProgress?: (p: ArchiveProgress) => void;
}

export interface ExportArchiveResult {
  blob: Blob;
  /** Suggested file name: `<project name>.s47`. */
  fileName: string;
  manifest: S47Manifest;
}

/** Build a `.s47` archive for `project`. */
export async function exportProjectArchive(project: Project, storage: StorageAdapter, opts: ExportArchiveOptions = {}): Promise<ExportArchiveResult> {
  const includeMedia = opts.includeMedia !== false;
  const entries: ZipInputEntry[] = [];
  const media: S47ManifestMedia[] = [];
  const missing: Id[] = [];
  const assets = Object.values(project.assets).filter((a) => !(a.bundled || a.uri.scheme === 'bundled'));
  let i = 0;
  if (includeMedia) {
    for (const a of assets) {
      throwIfAborted(opts.signal);
      opts.onProgress?.({ phase: 'read', done: i++, total: assets.length });
      let blob: Blob;
      try {
        const src = await storage.openMedia(a.uri);
        if (!(src instanceof Blob) && opts.maxMediaBytes !== undefined && (await src.size()) > opts.maxMediaBytes) continue;
        blob = src instanceof Blob ? src : await src.blob();
      } catch (e) {
        if (isPlatformError(e, 'CANCELLED')) throw e;
        missing.push(a.id);
        continue;
      }
      if (opts.maxMediaBytes !== undefined && blob.size > opts.maxMediaBytes) continue;
      const name = safeFileName(a.name || (blob as File).name || a.id, a.id);
      const path = `media/${safeFileName(a.id, 'asset')}/${name}`;
      entries.push({ name: path, data: blob });
      media.push({ assetId: a.id, path, name, size: blob.size, fingerprint: a.fingerprint, kind: a.kind });
    }
  }
  const manifest: S47Manifest = {
    format: 's47', formatVersion: S47_FORMAT_VERSION, app: 'Studio47', projectId: project.id, name: project.name, schema: project.schema,
    exportedAt: Date.now(), media, missing,
  };
  const head: ZipInputEntry[] = [
    { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) },
    { name: 'project.json', data: serializeProject(project) },
  ];
  const blob = await createZip([...head, ...entries], {
    signal: opts.signal,
    comment: 'Studio47 project archive',
    onProgress: (done, total) => opts.onProgress?.({ phase: 'zip', done, total }),
  });
  return { blob: new Blob([blob], { type: S47_MIME }), fileName: `${safeFileName(project.name || 'project', 'project')}.s47`, manifest };
}

export interface ImportArchiveOptions {
  /**
   * What to do when a project with the same id exists: `new-id` (default) imports a copy under a
   * fresh id, `overwrite` replaces it, `fail` rejects with INVALID_ARG.
   */
  onConflict?: 'new-id' | 'overwrite' | 'fail';
  /** Save the imported project to storage (default true). */
  save?: boolean;
  signal?: AbortSignal;
  onProgress?: (p: ArchiveProgress) => void;
}

export interface ImportArchiveResult {
  project: Project;
  manifest: S47Manifest | null;
  /** Assets whose media came from the archive. */
  imported: { assetId: Id; ref: MediaRef }[];
  /** Assets relinked by fingerprint to media already on this device. */
  relinked: Id[];
  /** Assets still without media (relink them manually). */
  missing: Id[];
  /** True when the project got a new id because of a conflict. */
  renamed: boolean;
}

/** Find `name` at the root, or inside a single top-level folder (a re-zipped extracted archive). */
function locate(entries: ZipEntry[], name: string): { entry: ZipEntry; prefix: string } | null {
  const direct = entries.find((e) => e.name === name);
  if (direct) return { entry: direct, prefix: '' };
  const nested = entries.filter((e) => e.name.endsWith(`/${name}`) && e.name.split('/').length === 2);
  return nested.length === 1 ? { entry: nested[0], prefix: nested[0].name.slice(0, -name.length) } : null;
}

/** Read a `.s47` archive (Blob/File) into storage. */
export async function importProjectArchive(archive: Blob, storage: StorageAdapter, opts: ImportArchiveOptions = {}): Promise<ImportArchiveResult> {
  const entries = await readZip(archive);
  const pj = locate(entries, 'project.json');
  if (!pj) throw new PlatformError('BAD_ARCHIVE', '.s47 file mein project.json nahi mila.');
  let project: Project;
  try { project = parseStoredProject(await pj.entry.text()); } catch (e) {
    throw isPlatformError(e, 'CORRUPT') ? new PlatformError('BAD_ARCHIVE', e.message, { cause: e }) : e;
  }
  let manifest: S47Manifest | null = null;
  const mf = entries.find((e) => e.name === `${pj.prefix}manifest.json`);
  if (mf) {
    try {
      const m = JSON.parse(await mf.text()) as S47Manifest;
      if (m?.format !== 's47') throw new Error('format');
      if (m.formatVersion > S47_FORMAT_VERSION) throw new PlatformError('BAD_ARCHIVE', 'Ye .s47 file naye Studio47 version ki hai. App update karo.');
      manifest = { ...m, media: Array.isArray(m.media) ? m.media : [], missing: Array.isArray(m.missing) ? m.missing : [] };
    } catch (e) {
      if (isPlatformError(e)) throw e;
      manifest = null; // unreadable manifest: still import the project, just without media
    }
  }

  // id conflicts
  let renamed = false;
  const exists = await storage.readProject(project.id).then(() => true, (e) => {
    if (isPlatformError(e, 'NOT_FOUND')) return false;
    return true; // unreadable/corrupt existing project still occupies the id
  });
  if (exists) {
    const policy = opts.onConflict ?? 'new-id';
    if (policy === 'fail') throw new PlatformError('INVALID_ARG', `Project "${project.name}" pehle se hai.`);
    if (policy === 'new-id') { project = { ...project, id: newId() }; renamed = true; }
  }

  // media
  const commands: CommandOf<'asset.update'>[] = [];
  const imported: { assetId: Id; ref: MediaRef }[] = [];
  const relinked: Id[] = [];
  const missing: Id[] = [];
  const byAsset = new Map((manifest?.media ?? []).map((m) => [m.assetId, m]));
  const assets = Object.values(project.assets);
  let i = 0;
  for (const a of assets) {
    throwIfAborted(opts.signal);
    opts.onProgress?.({ phase: 'import', done: i++, total: assets.length });
    if (a.bundled || a.uri.scheme === 'bundled') continue;
    const m = byAsset.get(a.id);
    const entry = m ? entries.find((e) => e.name === `${pj.prefix}${m.path}`) : undefined;
    if (m && entry && !entry.dir) {
      const data = await entry.blob({ verify: true });
      const file = new File([data], safeFileName(m.name, a.id), { type: data.type });
      const ref = await storage.importMedia(file, { signal: opts.signal });
      imported.push({ assetId: a.id, ref });
      commands.push(cmd('asset.update', { id: a.id, patch: { uri: ref } }, `Import media ${a.name}`));
      continue;
    }
    if (await storage.statMedia(a.uri).catch(() => null)) continue; // same device: original still there
    const ref = a.fingerprint?.startsWith('s1:') && storage.findByFingerprint ? await storage.findByFingerprint(a.fingerprint).catch(() => null) : null;
    if (ref) {
      relinked.push(a.id);
      commands.push(cmd('asset.update', { id: a.id, patch: { uri: ref } }, `Relink ${a.name}`));
    } else missing.push(a.id);
  }
  opts.onProgress?.({ phase: 'import', done: assets.length, total: assets.length });
  if (commands.length) {
    const out = applyCommands(project, commands, { now: project.updatedAt });
    if (!out.result.ok) throw new PlatformError('BAD_ARCHIVE', out.result.error);
    project = out.project;
  }
  if (opts.save !== false) await storage.writeProject(project);
  return { project, manifest, imported, relinked, missing, renamed };
}
