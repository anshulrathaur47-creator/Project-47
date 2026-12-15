// EditorStore: zustand vanilla store with atomic dispatch, undo/redo, batches and coalescing.
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Command, CommandResult, EditorStore, Id, Project } from './model.ts';
import { applyCommands, type ApplyOptions } from './apply.ts';
import { newId as defaultNewId } from './project.ts';

export interface HistoryEntry {
  label: string;
  /** Batch id (e.g. one assistant turn). Consecutive dispatches with the same batchId share an entry. */
  batchId?: string;
  coalesceKey?: string;
  before: Project;
  after: Project;
  cmds: Command[];
  /** Ids generated while applying `cmds` (in order), so a replay (selective batch undo) recreates the same ids. */
  ids: Id[];
  /** Clock time of the last command merged into this entry. */
  time: number;
}

export interface DispatchOptions {
  /** Group commands into one undo step that `undoBatch(batchId)` can revert as a whole. */
  batchId?: string;
  /**
   * Coalesce with the previous history entry when it has the same key and was made less than
   * `coalesceMs` ago (slider drags, nudges). `true` derives a key from the command type + target ids.
   */
  coalesce?: boolean | string;
  /** Coalescing window in ms (default 1000). */
  coalesceMs?: number;
  /** Override the undo label (default: the first command's label). */
  label?: string;
  /**
   * Apply without recording history (e.g. loading analysis results that should not be undoable).
   * Such changes survive undo / redo / undoBatch: they are re-applied (best effort, same ids) on top
   * of the restored project. `replace()` forgets them.
   */
  skipHistory?: boolean;
}

export interface EditorState {
  project: Project;
  /** Increments on every change (dispatch, undo, redo, replace). Use it as a cheap cache key. */
  revision: number;
  past: HistoryEntry[];
  future: HistoryEntry[];
  lastResult?: CommandResult;
}

export interface StudioEditorStore extends EditorStore {
  dispatch(cmd: Command | Command[], opts?: DispatchOptions): CommandResult;
  /** The underlying zustand store (for React `useStore`). */
  readonly store: StoreApi<EditorState>;
  revision(): number;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Labels of the undo stack (oldest first) and redo stack (next redo first). */
  history(): { past: { label: string; batchId?: string }[]; future: { label: string; batchId?: string }[] };
  /** Replace the project (open / restore). Clears history unless `keepHistory`. */
  replace(p: Project, opts?: { keepHistory?: boolean }): void;
  /** Ids of batches currently on the undo stack. */
  batches(): string[];
}

export interface CreateStoreOptions extends ApplyOptions {
  /** Max undo steps kept (default 200). */
  historyLimit?: number;
  /** Clock for coalescing windows (default Date.now). */
  clock?: () => number;
}

function coalesceKeyFor(cmds: Command[]): string {
  return cmds.map((c) => {
    const pl = (c.payload ?? {}) as Record<string, unknown>;
    const target = pl.id ?? pl.clipId ?? pl.assetId ?? (Array.isArray(pl.ids) ? (pl.ids as string[]).join(',') : '');
    return `${c.type}:${String(target)}:${String(pl.path ?? '')}`;
  }).join('|');
}

/** Create the editor store. Pure command application, so undo restores the exact previous object. */
export function createEditorStore(initial: Project, opts: CreateStoreOptions = {}): StudioEditorStore {
  const limit = opts.historyLimit ?? 200;
  const clock = opts.clock ?? (() => Date.now());
  const store = createStore<EditorState>()(() => ({ project: initial, revision: 0, past: [], future: [] }));
  const freshId = opts.newId ?? defaultNewId;
  /** Apply and record every generated id; `replayIds` are handed out first (selective undo replays). */
  const apply = (p: Project, cmds: Command[], replayIds: Id[] = []) => {
    const ids: Id[] = [];
    let k = 0;
    const newId = () => { const id = k < replayIds.length ? replayIds[k++] : freshId(); ids.push(id); return id; };
    return { ...applyCommands(p, cmds, { now: opts.now ?? clock(), newId }), ids };
  };
  /** skipHistory dispatches, re-applied after undo / redo so they are never lost. */
  let sticky: { cmds: Command[]; ids: Id[] }[] = [];
  const withSticky = (p: Project): Project => {
    for (const st of sticky) { const r = apply(p, st.cmds, st.ids); if (r.result.ok) p = r.project; }
    return p;
  };
  const set = (patch: Partial<EditorState>) => {
    const s = store.getState();
    store.setState({ ...patch, revision: s.revision + 1 });
  };

  function dispatch(cmd: Command | Command[], dopts: DispatchOptions = {}): CommandResult {
    const cmds = Array.isArray(cmd) ? cmd : [cmd];
    if (!cmds.length) return { ok: true, changedIds: [] };
    const s = store.getState();
    const { project, result, ids } = apply(s.project, cmds);
    if (!result.ok) { store.setState({ lastResult: result }); return result; }
    if (project === s.project) { store.setState({ lastResult: result }); return result; }
    if (dopts.skipHistory) { sticky = [...sticky, { cmds: [...cmds], ids }]; set({ project, lastResult: result }); return result; }
    const now = clock();
    const key = dopts.coalesce === true ? coalesceKeyFor(cmds) : typeof dopts.coalesce === 'string' ? dopts.coalesce : undefined;
    const top = s.past[s.past.length - 1];
    const label = dopts.label ?? cmds[0].label ?? cmds[0].type;
    let past: HistoryEntry[];
    if (top && key && top.coalesceKey === key && now - top.time <= (dopts.coalesceMs ?? 1000) && top.batchId === dopts.batchId) {
      past = [...s.past.slice(0, -1), { ...top, after: project, cmds: [...top.cmds, ...cmds], ids: [...top.ids, ...ids], time: now }];
    } else if (top && dopts.batchId && top.batchId === dopts.batchId) {
      past = [...s.past.slice(0, -1), { ...top, after: project, cmds: [...top.cmds, ...cmds], ids: [...top.ids, ...ids], time: now }];
    } else {
      past = [...s.past, { label, batchId: dopts.batchId, coalesceKey: key, before: s.project, after: project, cmds: [...cmds], ids, time: now }];
      if (past.length > limit) past = past.slice(past.length - limit);
    }
    set({ project, past, future: [], lastResult: result });
    return result;
  }

  function undo() {
    const s = store.getState();
    const e = s.past[s.past.length - 1];
    if (!e) return;
    set({ project: withSticky(e.before), past: s.past.slice(0, -1), future: [e, ...s.future] });
  }
  function redo() {
    const s = store.getState();
    const e = s.future[0];
    if (!e) return;
    set({ project: withSticky(e.after), past: [...s.past, e], future: s.future.slice(1) });
  }

  /**
   * Revert every command of a batch (all history entries carrying that batchId, even if other
   * edits happened in between). If the batch is only the latest step this is a plain undo.
   * Otherwise the project is rebuilt from the state before the batch's first entry by replaying
   * every later non-batch step with the same generated ids (selective undo), and the history is
   * rewritten as if the batch never happened (redo is cleared). If a later step no longer applies
   * without the batch, nothing changes and the error is kept in `lastResult`.
   */
  function undoBatch(batchId: string) {
    const s = store.getState();
    const idx = s.past.findIndex((e) => e.batchId === batchId);
    if (idx < 0) return;
    if (idx === s.past.length - 1) { undo(); return; }
    let p = s.past[idx].before;
    const rebuilt: HistoryEntry[] = [];
    for (const e of s.past.slice(idx + 1)) {
      if (e.batchId === batchId) continue;
      const r = apply(p, e.cmds, e.ids);
      if (!r.result.ok) { store.setState({ lastResult: { ok: false, changedIds: [], error: `cannot undo batch ${batchId}: ${r.result.error}` } }); return; }
      rebuilt.push({ ...e, before: p, after: r.project, ids: r.ids });
      p = r.project;
    }
    set({ project: withSticky(p), past: [...s.past.slice(0, idx), ...rebuilt], future: [], lastResult: { ok: true, changedIds: [] } });
  }

  const subscribe = (fn: (p: Project) => void) => store.subscribe((st, prev) => { if (st.project !== prev.project) fn(st.project); });

  return {
    store,
    get: () => store.getState().project,
    dispatch, undo, redo, undoBatch, subscribe,
    revision: () => store.getState().revision,
    canUndo: () => store.getState().past.length > 0,
    canRedo: () => store.getState().future.length > 0,
    history: () => ({
      past: store.getState().past.map((e) => ({ label: e.label, batchId: e.batchId })),
      future: store.getState().future.map((e) => ({ label: e.label, batchId: e.batchId })),
    }),
    replace: (p, o = {}) => { if (!o.keepHistory) sticky = []; set(o.keepHistory ? { project: p } : { project: p, past: [], future: [] }); },
    batches: () => [...new Set(store.getState().past.map((e) => e.batchId).filter((b): b is string => !!b))],
  };
}
export type { Id };
