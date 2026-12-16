/**
 * @s47/platform: storage, native bridge and secrets for web, Electron (Windows) and Capacitor (Android).
 *
 * Start with `createPlatform()`; it picks the right adapter at runtime. Nothing runs on import.
 */
import type { Registries } from '@s47/core';

export type * from './types.ts';
export { PlatformError, isPlatformError, fromIpcError, fromCapacitorError, fromDomError, throwIfAborted, type PlatformErrorCode } from './errors.ts';
export { createSink, memorySinkBackend, type SinkBackend } from './sink.ts';
export { createPlatform, detectPlatformKind, type CreatePlatformOptions, type DetectEnv } from './detect.ts';
export {
  openProject, saveExportSnapshot, createAutosaver, parseStoredProject, type OpenedProject, type Autosaver, type AutosaverOptions,
} from './projects.ts';
export {
  exportProjectArchive, importProjectArchive, S47_FORMAT_VERSION, S47_MIME,
  type S47Manifest, type S47ManifestMedia, type ArchiveProgress, type ExportArchiveOptions, type ExportArchiveResult,
  type ImportArchiveOptions, type ImportArchiveResult,
} from './archive.ts';
export { findMissingMedia, autoRelink, relinkByFingerprint, type RelinkMatch, type RelinkResult } from './relink.ts';

// adapters (also reachable through createPlatform)
export * from './web/index.ts';
export * from './electron/index.ts';
export * from './capacitor/index.ts';

// utilities other packages reuse
export { fingerprintMedia, sha1Hex, FINGERPRINT_EDGE, type Fingerprintable } from './util/fingerprint.ts';
export { httpRangeSource } from './util/http.ts';
export { decodeToMono16k, ASR_SAMPLE_RATE } from './util/pcm.ts';
export { jobIterable, collect, failingIterable } from './util/channel.ts';
export { createZip, readZip, crc32, type ZipEntry, type ZipInputEntry } from './util/zip.ts';
export { encodeValue, decodeValue, toBase64, fromBase64 } from './util/codec.ts';
export { safeFileName, snapshotName, isSafeId, mimeFromName, baseName } from './util/names.ts';
export type { S47DesktopApi } from './ipc-contract.ts';

/** Platform ships no registry plugins (it is infrastructure); present for the uniform package API. */
export function registerAll(_reg: Registries): void { /* nothing to register */ }
