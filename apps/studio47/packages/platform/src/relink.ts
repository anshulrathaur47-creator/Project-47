/**
 * Media relinking by fingerprint. Assets store `fingerprint` (`s1:` = sha1 of size + first/last
 * 64 KB, see `fingerprintMedia`), so a moved/renamed/re-picked file is recognised by content.
 *
 * Everything here returns core `asset.update` commands; dispatch them through the editor store
 * (the only way projects change), or `applyCommands` for a project that is not open yet.
 */
import { cmd, type Asset, type CommandOf, type Id, type MediaRef, type Project } from '@s47/core';
import { throwIfAborted } from './errors.ts';
import type { MediaSource, NativeUri, StorageAdapter } from './types.ts';
import { fingerprintMedia } from './util/fingerprint.ts';
import { baseName } from './util/names.ts';

/** Asset ids whose media cannot be opened (bundled assets are always present). */
export async function findMissingMedia(project: Project, storage: StorageAdapter): Promise<Id[]> {
  const out: Id[] = [];
  for (const a of Object.values(project.assets)) {
    if (a.bundled || a.uri.scheme === 'bundled') continue;
    const st = await storage.statMedia(a.uri).catch(() => null);
    if (!st) out.push(a.id);
  }
  return out;
}

export interface RelinkMatch {
  assetId: Id;
  ref: MediaRef;
  /** How the match was made. `name` only when the asset has no `s1:` fingerprint (legacy). */
  by: 'fingerprint' | 'name' | 'index';
}

export interface RelinkResult {
  matches: RelinkMatch[];
  /** `asset.update` commands (uri + fingerprint) for every match. */
  commands: CommandOf<'asset.update'>[];
  /** Missing assets that are still missing. */
  missing: Id[];
  /** Candidates that matched nothing (by name). */
  unused: string[];
}

const isS1 = (fp: string | undefined) => typeof fp === 'string' && fp.startsWith('s1:');

function update(asset: Asset, ref: MediaRef, fingerprint?: string): CommandOf<'asset.update'> {
  const patch: Partial<Omit<Asset, 'id'>> = { uri: ref };
  if (fingerprint && fingerprint !== asset.fingerprint) patch.fingerprint = fingerprint;
  return cmd('asset.update', { id: asset.id, patch }, `Relink ${asset.name}`);
}

/**
 * Relink from the storage's own fingerprint index (media imported earlier on this device), with no
 * user interaction. Only assets in `ids` (default: every missing asset) are considered.
 */
export async function autoRelink(project: Project, storage: StorageAdapter, ids?: Id[]): Promise<RelinkResult> {
  const missing = ids ?? (await findMissingMedia(project, storage));
  const matches: RelinkMatch[] = [];
  const commands: CommandOf<'asset.update'>[] = [];
  const still: Id[] = [];
  for (const id of missing) {
    const a = project.assets[id];
    if (!a) continue;
    const ref = isS1(a.fingerprint) && storage.findByFingerprint ? await storage.findByFingerprint(a.fingerprint).catch(() => null) : null;
    if (ref && !(ref.scheme === a.uri.scheme && ref.path === a.uri.path)) {
      matches.push({ assetId: id, ref, by: 'index' });
      commands.push(update(a, ref));
    } else still.push(id);
  }
  return { matches, commands, missing: still, unused: [] };
}

/**
 * Match user-picked files against missing assets. Each candidate is fingerprinted (≤ 128 KB read)
 * and imported only if it matches. Assets without an `s1:` fingerprint fall back to the file name.
 */
export async function relinkByFingerprint(
  project: Project,
  storage: StorageAdapter,
  candidates: MediaSource[],
  opts: { ids?: Id[]; signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<RelinkResult> {
  const missingIds = opts.ids ?? (await findMissingMedia(project, storage));
  const byFp = new Map<string, Asset[]>();
  const legacy: Asset[] = [];
  for (const id of missingIds) {
    const a = project.assets[id];
    if (!a) continue;
    if (isS1(a.fingerprint)) { const l = byFp.get(a.fingerprint) ?? []; l.push(a); byFp.set(a.fingerprint, l); } else legacy.push(a);
  }
  const matched = new Set<Id>();
  const matches: RelinkMatch[] = [];
  const commands: CommandOf<'asset.update'>[] = [];
  const unused: string[] = [];
  let done = 0;
  for (const c of candidates) {
    throwIfAborted(opts.signal);
    const name = c instanceof Blob ? (c as File).name ?? 'file' : (c as NativeUri).name ?? baseName((c as NativeUri).uri);
    let fp: string | null = null;
    let nativeRef: MediaRef | null = null;
    let size = -1;
    try {
      if (c instanceof Blob) { fp = await fingerprintMedia(c); size = c.size; } else {
        nativeRef = await storage.importMedia(c); // native refs are not copied
        const src = await storage.openMedia(nativeRef);
        fp = await fingerprintMedia(src);
        size = src instanceof Blob ? src.size : await src.size();
      }
    } catch { fp = null; }
    const targets = (fp ? byFp.get(fp) ?? [] : []).filter((a) => !matched.has(a.id));
    let by: RelinkMatch['by'] = 'fingerprint';
    if (!targets.length) {
      const l = legacy.find((a) => !matched.has(a.id) && a.name === name);
      if (l) { targets.push(l); by = 'name'; }
    }
    if (targets.length) {
      const ref = nativeRef ?? (await storage.importMedia(c, { signal: opts.signal }));
      for (const a of targets) {
        matched.add(a.id);
        matches.push({ assetId: a.id, ref, by });
        commands.push(update(a, ref, fp ?? undefined));
      }
    } else unused.push(name);
    opts.onProgress?.(++done, candidates.length);
  }
  return { matches, commands, missing: missingIds.filter((id) => !matched.has(id)), unused };
}
