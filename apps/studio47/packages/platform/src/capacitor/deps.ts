/**
 * Native dependencies of the Android adapter, injectable so tests can pass mocks.
 * `defaultCapacitorDeps()` wires the real Capacitor plugins (proxies; no native call on creation).
 */
import { Capacitor } from '@capacitor/core';
import { Filesystem, type FilesystemPlugin } from '@capacitor/filesystem';
import { Share, type SharePlugin } from '@capacitor/share';
import { S47Files, Sherpa, type S47FilesPlugin, type SherpaPlugin } from '../capacitor-plugins.ts';
import { PlatformError, fromCapacitorError } from '../errors.ts';

/** The Filesystem calls the adapter uses. */
export type FsApi = Pick<FilesystemPlugin, 'readFile' | 'writeFile' | 'appendFile' | 'deleteFile' | 'mkdir' | 'rmdir' | 'readdir' | 'stat' | 'rename'>;

export interface CapacitorDeps {
  filesystem: FsApi;
  /** S47Files (WP14): picker, media URLs, export sink, gallery, share, Keystore secrets. */
  files: S47FilesPlugin;
  /** Sherpa (WP14): offline ASR + model management. */
  sherpa: SherpaPlugin;
  /** `Capacitor.convertFileSrc`: absolute app path -> WebView URL (range-capable local server). */
  convertFileSrc: (path: string) => string;
  /** Fallback share sheet when S47Files.share is missing. */
  share?: Pick<SharePlugin, 'share'>;
  /** `fetch` for range reads (tests inject one). */
  fetch?: typeof fetch;
  /** WebView origin for `/_s47_media_/` URLs (default `https://localhost`). */
  origin?: string;
  /** Use OPFS (inside the WebView) for dropped `File`s and as export fallback. Default: auto-detect. */
  opfs?: boolean;
}

export function defaultCapacitorDeps(): CapacitorDeps {
  const origin = typeof location !== 'undefined' && location.origin && location.origin !== 'null' ? location.origin : 'https://localhost';
  return {
    filesystem: Filesystem,
    files: S47Files,
    sherpa: Sherpa,
    convertFileSrc: (p) => Capacitor.convertFileSrc(p),
    share: Share,
    origin,
  };
}

/** Filesystem plugin error codes (`OS-PLUG-FILE-XXXX`) -> PlatformError. */
export function fsError(e: unknown): PlatformError {
  if (e instanceof PlatformError) return e;
  const code = (e as { code?: unknown } | undefined)?.code;
  const msg = e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e);
  if (code === 'OS-PLUG-FILE-0008' || /does not exist|not exist|no such file|not found/i.test(msg)) {
    return new PlatformError('NOT_FOUND', undefined, { cause: e, nativeCode: typeof code === 'string' ? code : undefined });
  }
  if (code === 'OS-PLUG-FILE-0007') return new PlatformError('PERMISSION_DENIED', undefined, { cause: e, nativeCode: code });
  if (/no space|ENOSPC/i.test(msg)) return new PlatformError('NO_SPACE', undefined, { cause: e, nativeCode: typeof code === 'string' ? code : undefined });
  if (typeof code === 'string' && !code.startsWith('OS-PLUG-FILE')) return fromCapacitorError(e);
  return new PlatformError('IO', msg || undefined, { cause: e, nativeCode: typeof code === 'string' ? code : undefined });
}

/** Call a plugin method, mapping its rejection to a PlatformError. */
export async function cap<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { throw fromCapacitorError(e); }
}
