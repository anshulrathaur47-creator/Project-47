/**
 * Platform-independent project persistence helpers built on {@link StorageAdapter}:
 * crash recovery (journal vs saved copy), export snapshots (`v001`...) and the autosaver
 * (journal soon after every change, real save 1.5 s after the last change, BRIEF §1.12).
 */
import { parseProject, type Project } from '@s47/core';
import { PlatformError, isPlatformError } from './errors.ts';
import type { JournalEntry, StorageAdapter } from './types.ts';
import { snapshotName } from './util/names.ts';

/** Parse stored project JSON, turning format errors into `CORRUPT`. */
export function parseStoredProject(json: string, what = 'Project'): Project {
  try {
    return parseProject(json);
  } catch (e) {
    throw new PlatformError('CORRUPT', `${what} file kharab hai: ${(e as Error).message}`.slice(0, 300), { cause: e });
  }
}

export interface OpenedProject {
  project: Project;
  /** Where the returned state came from. */
  source: 'saved' | 'journal';
  /** True when a newer unsaved journal was found (the UI can say "pichla kaam recover kiya"). */
  recovered: boolean;
  /** Set when the saved copy was unreadable and the journal was used instead. */
  savedError?: PlatformError;
}

/**
 * Open a project for editing with crash recovery: if the autosave journal is newer than the saved
 * project (or the saved copy is missing/corrupt), the journal state is returned. The journal is
 * left in place; the caller saves (which clears it) once the user continues.
 */
export async function openProject(storage: StorageAdapter, id: string): Promise<OpenedProject> {
  let saved: Project | null = null;
  let savedError: PlatformError | undefined;
  try {
    saved = await storage.readProject(id);
  } catch (e) {
    if (!isPlatformError(e) || (e.code !== 'NOT_FOUND' && e.code !== 'CORRUPT')) throw e;
    savedError = e;
  }
  let journal: JournalEntry | null = null;
  try { journal = await storage.readJournal(id); } catch { journal = null; }
  if (journal && (!saved || journal.updatedAt > saved.updatedAt)) {
    try {
      const project = parseStoredProject(journal.json, 'Recovery journal');
      if (project.id === id) return { project, source: 'journal', recovered: true, ...(savedError ? { savedError } : {}) };
    } catch {
      /* broken journal: fall back to the saved copy */
    }
  }
  if (!saved) throw savedError ?? new PlatformError('NOT_FOUND', 'Project nahi mila.');
  return { project: saved, source: 'saved', recovered: false };
}

/**
 * Write the immutable export snapshot for `project.version` (`v001` for version 1) together with
 * the live save. Call it right after bumping `version` for an export. Returns the snapshot name.
 * Re-running with identical content is a no-op; different content under an existing name rejects.
 */
export async function saveExportSnapshot(storage: StorageAdapter, project: Project): Promise<string> {
  const name = snapshotName(Math.max(1, project.version));
  await storage.writeProject(project, { snapshot: name });
  return name;
}

export interface AutosaverOptions {
  /** Real save delay after the last change (BRIEF: 1.5 s). */
  saveDelayMs?: number;
  /** Journal write delay (coalesces bursts of commands). */
  journalDelayMs?: number;
  /** Called after each successful save. */
  onSaved?: (p: Project) => void;
  /** Called when a save or journal write fails (the next change retries). */
  onError?: (e: unknown, what: 'save' | 'journal') => void;
}

export interface Autosaver {
  /** Tell the autosaver about the latest project state (after every dispatched command). */
  notify(p: Project): void;
  /** Mark `p` as the stored baseline (after opening or an explicit save) without writing. */
  markSaved(p: Project): void;
  /** Save now if there are unsaved changes; resolves when stored. */
  flush(): Promise<void>;
  /** True while changes are not yet saved for real. */
  readonly dirty: boolean;
  /** Resolves once every write already started (journal or save) has finished. Does not start new ones. */
  idle(): Promise<void>;
  /** Stop timers. With `flush` (default true) pending changes are saved first. */
  dispose(opts?: { flush?: boolean }): Promise<void>;
}

/**
 * Debounced autosave with a crash-recovery journal. Writes never overlap: a change that arrives
 * while a save is in flight is saved right after it. The project object is treated as immutable
 * (core commands use structural sharing), so identity comparison detects changes.
 */
export function createAutosaver(storage: StorageAdapter, opts: AutosaverOptions = {}): Autosaver {
  const saveDelay = opts.saveDelayMs ?? 1500;
  const journalDelay = opts.journalDelayMs ?? 200;
  let latest: Project | null = null;
  let savedRef: Project | null = null;
  let journalRef: Project | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let journalTimer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();
  let disposed = false;

  const enqueue = (fn: () => Promise<void>) => {
    const p = chain.then(fn);
    chain = p.catch(() => {});
    return p;
  };

  const doJournal = () => enqueue(async () => {
    const p = latest;
    if (!p || p === savedRef || p === journalRef) return;
    try { await storage.writeJournal(p); journalRef = p; } catch (e) { opts.onError?.(e, 'journal'); }
  });

  const doSave = () => enqueue(async () => {
    const p = latest;
    if (!p || p === savedRef) return;
    try {
      await storage.writeProject(p);
      savedRef = p;
      opts.onSaved?.(p);
    } catch (e) {
      opts.onError?.(e, 'save');
      throw e;
    }
  });

  return {
    get dirty() { return !!latest && latest !== savedRef; },
    notify(p: Project) {
      if (disposed) return;
      latest = p;
      if (journalTimer) clearTimeout(journalTimer);
      journalTimer = setTimeout(() => { journalTimer = null; void doJournal(); }, journalDelay);
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { saveTimer = null; void doSave().catch(() => {}); }, saveDelay);
    },
    markSaved(p: Project) {
      latest = p;
      savedRef = p;
      journalRef = p;
    },
    idle() { return chain; },
    async flush() {
      if (journalTimer) { clearTimeout(journalTimer); journalTimer = null; }
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      await doSave();
    },
    async dispose(o = {}) {
      if (o.flush !== false) await this.flush().catch(() => {});
      disposed = true;
      if (journalTimer) clearTimeout(journalTimer);
      if (saveTimer) clearTimeout(saveTimer);
      journalTimer = saveTimer = null;
      await chain;
    },
  };
}
