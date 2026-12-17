/**
 * Preload (sandboxed, contextIsolation): exposes `window.s47desktop` implementing
 * S47DesktopApi from packages/platform/src/ipc-contract.ts. Only `ipcRenderer.invoke` with
 * the contract's channels is reachable from the page.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type {
  S47AsrProgress, S47AsrRequest, S47AsrResult, S47DesktopApi, S47FfmpegProgress, S47IpcChannel, S47IpcMap,
  S47Job, S47ModelId, S47ModelProgress, S47ModelStatus, S47ProgressEnvelope,
} from '@s47/platform/ipc-contract';

const PROGRESS_CHANNEL = 's47:progress';

/**
 * Electron prefixes errors from main with "Error invoking remote method '<ch>': Error: ".
 * Strip that so messages start with the contract's `CODE: ` prefix (only `message`
 * survives contextBridge, so the code stays in the message).
 */
function cleanError(e: unknown): Error {
  const raw = String((e as Error)?.message ?? e);
  return new Error(raw.replace(/^Error invoking remote method '[^']*': (?:[A-Za-z]*Error: )?/, ''));
}

function invoke<K extends S47IpcChannel>(ch: K, ...args: S47IpcMap[K]['args']): Promise<S47IpcMap[K]['ret']> {
  return (ipcRenderer.invoke(ch, ...args) as Promise<S47IpcMap[K]['ret']>).catch((e) => { throw cleanError(e); });
}

const listeners = new Map<string, (p: unknown) => void>();
ipcRenderer.on(PROGRESS_CHANNEL, (_e, env: S47ProgressEnvelope) => {
  const cb = listeners.get(env?.reqId);
  if (cb) {
    try { cb(env.progress); } catch (err) { console.error('[s47] progress callback failed', err); }
  }
});

let seq = 0;
function newReqId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  return c?.randomUUID ? c.randomUUID() : `req-${Date.now().toString(36)}-${++seq}-${Math.random().toString(36).slice(2)}`;
}

/** Start a job channel whose first argument is the reqId, routing progress to `onProgress`. */
function startJob<K extends 's47:models.download' | 's47:models.import' | 's47:asr.transcribe' | 's47:ffmpeg.run', P>(
  ch: K, onProgress: ((p: P) => void) | undefined, rest: (reqId: string) => S47IpcMap[K]['args'],
): S47Job<S47IpcMap[K]['ret']> {
  const reqId = newReqId();
  if (typeof onProgress === 'function') listeners.set(reqId, onProgress as (p: unknown) => void);
  const result = invoke(ch, ...rest(reqId)).finally(() => listeners.delete(reqId));
  return { reqId, result };
}

const cancel = (reqId: string) => invoke('s47:cancel', reqId);

function toUrl(absPath: string): string {
  if (typeof absPath !== 'string' || !absPath) throw new Error('INVALID_ARG: path required');
  return `s47://media/${encodeURIComponent(absPath)}`;
}

function fromUrl(url: string): string | null {
  const prefix = 's47://media/';
  if (typeof url !== 'string' || !url.startsWith(prefix)) return null;
  try { return decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]); } catch { return null; }
}

const api: S47DesktopApi = {
  contractVersion: 1,
  info: () => invoke('s47:info'),
  dialog: {
    openFiles: (filters, opts) => invoke('s47:dialog.openFiles', filters, opts),
  },
  fs: {
    readProjectJson: (id, opts) => invoke('s47:fs.readProjectJson', id, opts),
    writeProjectJson: (id, json, opts) => invoke('s47:fs.writeProjectJson', id, json, opts),
    listProjects: () => invoke('s47:fs.listProjects'),
    deleteProject: (id) => invoke('s47:fs.deleteProject', id),
    cacheGet: (key) => invoke('s47:fs.cacheGet', key),
    cacheSet: (key, value) => invoke('s47:fs.cacheSet', key, value),
  },
  media: {
    toUrl,
    fromUrl,
    stat: (p) => invoke('s47:media.stat', p),
  },
  export: {
    createExportSink: (fileName, dir) => invoke('s47:export.create', fileName, dir),
    write: (id, position, data) => invoke('s47:export.write', id, position, data),
    close: (id) => invoke('s47:export.close', id),
    abort: (id) => invoke('s47:export.abort', id),
  },
  shell: {
    showItemInFolder: (p) => invoke('s47:shell.showItemInFolder', p),
    openExternal: (url) => invoke('s47:shell.openExternal', url),
  },
  secrets: {
    available: () => invoke('s47:secrets.available'),
    get: (n) => invoke('s47:secrets.get', n),
    set: (n, v) => invoke('s47:secrets.set', n, v),
    delete: (n) => invoke('s47:secrets.delete', n),
  },
  models: {
    status: () => invoke('s47:models.status'),
    download: (id: S47ModelId, onProgress?: (p: S47ModelProgress) => void): S47Job<S47ModelStatus> =>
      startJob('s47:models.download', onProgress, (r) => [r, id]),
    import: (id: S47ModelId, p: string, onProgress?: (p: S47ModelProgress) => void): S47Job<S47ModelStatus> =>
      startJob('s47:models.import', onProgress, (r) => [r, id, p]),
    remove: (id) => invoke('s47:models.remove', id),
    cancel,
  },
  asr: {
    transcribe: (req: S47AsrRequest, onProgress?: (p: S47AsrProgress) => void): S47Job<S47AsrResult> =>
      startJob('s47:asr.transcribe', onProgress, (r) => [r, req]),
    cancel,
  },
  ffmpeg: {
    available: () => invoke('s47:ffmpeg.available'),
    encoders: () => invoke('s47:ffmpeg.encoders'),
    run: (args: string[], onProgress?: (p: S47FfmpegProgress) => void, opts?: { durationSec?: number }): S47Job<number> =>
      startJob('s47:ffmpeg.run', onProgress, (r) => [r, args, opts]),
    cancel,
    install: (p) => invoke('s47:ffmpeg.install', p),
  },
};

contextBridge.exposeInMainWorld('s47desktop', api);
