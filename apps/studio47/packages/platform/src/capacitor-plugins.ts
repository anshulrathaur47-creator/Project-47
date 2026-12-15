/**
 * Capacitor native plugin contract for the Studio47 Android app (WP14).
 *
 * Owned by WP14 (apps/android). Implemented natively in
 *   apps/android/android/app/src/main/java/com/anshul/studio47/SherpaPlugin.kt
 *   apps/android/android/app/src/main/java/com/anshul/studio47/files/S47FilesPlugin.kt
 * Consumed by packages/platform/src/capacitor/*. Pure types + two lazy registerPlugin proxies;
 * nothing runs on import except creating the proxies (registerPlugin does no native call).
 *
 * Conventions
 * - Times are seconds (float, ms precision). Sizes are bytes.
 * - Rejections carry `code` (see SherpaErrorCode / S47FilesErrorCode) and a Hinglish `message`
 *   that can be shown to the user as-is.
 * - `uri` = Android content:// URI (from pickMedia / SAF). `path` = absolute path inside app
 *   storage, or a path relative to the app's filesDir (e.g. "exports/out.mp4").
 * - `url` fields are range-capable https://localhost/_s47_media_/... URLs that the WebView can
 *   fetch() with Range headers or use as <video src>. Never read media with Filesystem.readFile.
 */
import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

/* ------------------------------------------------------------------ Sherpa (offline ASR) */

/** Same shape as core `Word` ({w,t,e,conf?}); conf is never set by the CTC model. */
export interface SherpaWord {
  w: string;
  t: number;
  e: number;
  conf?: number;
}

export type SherpaModelState = 'missing' | 'partial' | 'busy' | 'ready';

export interface SherpaModelStatus {
  /** 'sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12' */
  modelId: string;
  /** model.int8.onnx + tokens.txt present in filesDir/models/asr */
  installed: boolean;
  /** silero_vad.onnx present. Without it audio is cut into fixed 28 s windows. */
  vad: boolean;
  /** sha256 checked (download, or an imported .tar.bz2 whose sha256 matched) or exact sizes matched (import of loose files) */
  verified: boolean;
  state: SherpaModelState;
  /** bytes of the installed model files */
  modelBytes: number;
  /** bytes already downloaded of the .tar.bz2 (resume point) */
  partialBytes: number;
  /** expected .tar.bz2 size: 292571207 */
  totalBytes: number;
  /** free bytes in app storage (needs ~690 MB for download+extract, ~370 MB for an import) */
  freeBytes: number;
  dir: string;
  /** recognizer currently loaded in native memory (~400 MB) */
  loaded: boolean;
}

export type SherpaModelPhase =
  | 'download'
  | 'verify'
  | 'extract'
  | 'import'
  | 'done'
  | 'cancelled'
  | 'error';

export interface SherpaModelProgressEvent {
  phase: SherpaModelPhase;
  loaded: number;
  total: number;
  /** 0..1 within the current phase */
  fraction: number;
  /** file being processed, or the error message when phase === 'error' */
  file: string;
}

export interface SherpaDownloadOptions {
  /** override the .tar.bz2 URL (mirror). sha256 + size are still checked. */
  url?: string;
  /** override the silero_vad.onnx URL */
  vadUrl?: string;
}

export interface SherpaImportOptions {
  /** content:// (or file://) URI of the .tar.bz2 */
  uri?: string;
  /** several files: model.int8.onnx + tokens.txt (+ silero_vad.onnx), or one .tar.bz2 */
  uris?: string[];
  // With neither uri nor uris, the system file picker opens (multi-select).
}

export type AsrLang = 'auto' | 'hi' | 'en';

export interface SherpaTranscribeOptions {
  /** content:// or file:// URI of any audio/video MediaExtractor can read (mp4, m4a, mp3, wav, ...) */
  uri?: string;
  /** absolute path in app storage */
  path?: string;
  /** Recorded in the result only: the Omnilingual CTC model has no language switch. */
  lang?: AsrLang;
  /** caller-chosen id to match asrProgress events and cancelTranscribe; generated if absent */
  jobId?: string;
  /** onnxruntime threads, default min(4, cpu count) */
  numThreads?: number;
}

export type SherpaAsrPhase = 'decode-audio' | 'vad' | 'asr' | 'done' | 'cancelled';

export interface SherpaAsrProgressEvent {
  jobId: string;
  phase: SherpaAsrPhase;
  /** overall 0..1 (decode 0-0.25, vad 0.25-0.35, asr 0.35-1) */
  fraction: number;
  /** 1-based chunk just finished (phase 'asr') */
  chunk?: number;
  chunks?: number;
  /** words of the chunk just finished, absolute times: lets the UI stream captions */
  words?: SherpaWord[];
}

export interface SherpaTranscribeResult {
  jobId: string;
  words: SherpaWord[];
  /** words joined with single spaces (no punctuation, English is lowercase) */
  text: string;
  durationSec: number;
  chunks: number;
  /** true if Silero VAD found speech; false = fixed windows were used */
  vad: boolean;
  elapsedMs: number;
  /** elapsed / duration */
  rtf: number;
  lang: AsrLang | string;
  /** dominant script of the output. 'arabic' = Urdu script: run the Urdu->Devanagari pass. */
  script: 'devanagari' | 'arabic' | 'latin' | 'mixed' | 'unknown';
  source: { mime: string; sampleRate: number; channels: number };
}

export type SherpaErrorCode =
  | 'BUSY'
  | 'CANCELLED'
  | 'MODEL_MISSING'
  | 'MODEL_ERROR'
  | 'NO_SPACE'
  | 'SIZE_MISMATCH'
  | 'SHA256_MISMATCH'
  | 'BAD_ARCHIVE'
  | 'IMPORT_INCOMPLETE'
  | 'IMPORT_UNKNOWN'
  /** model download got a non-2xx answer (e.g. HTTP_404); 4xx fail at once, 5xx after retries */
  | `HTTP_${number}`
  | 'NO_AUDIO_TRACK'
  | 'BAD_ARGS'
  | 'OOM'
  | 'ASR_ERROR';

export interface SherpaPlugin {
  modelStatus(): Promise<SherpaModelStatus>;
  /** Resumable (HTTP Range) download of VAD + model, sha256 check, tar.bz2 extract, archive deleted. */
  downloadModel(options?: SherpaDownloadOptions): Promise<SherpaModelStatus>;
  /** Import from disk (no network). Resolves with status + importedFiles. */
  importModel(options?: SherpaImportOptions): Promise<SherpaModelStatus & { importedFiles: string[] }>;
  /** Cancels a running download/verify/extract/import (partial download is kept for resume). */
  cancelModelJob(): Promise<void>;
  removeModel(options?: { keepPartial?: boolean }): Promise<SherpaModelStatus>;
  transcribe(options: SherpaTranscribeOptions): Promise<SherpaTranscribeResult>;
  /** Without jobId cancels every running job. The job rejects with code 'CANCELLED'. */
  cancelTranscribe(options?: { jobId?: string }): Promise<void>;
  /** Free the recognizer's native memory; the next transcribe() reloads it (a few seconds). */
  unloadModel(): Promise<void>;
  addListener(
    eventName: 'modelProgress',
    listenerFunc: (event: SherpaModelProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'asrProgress',
    listenerFunc: (event: SherpaAsrProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
  removeAllListeners(): Promise<void>;
}

/* ------------------------------------------------------------------ S47Files */

export interface S47PickedFile {
  /** content:// URI with a persisted read grant (survives app restarts) */
  uri: string;
  name: string;
  /** -1 if the provider does not report it */
  size: number;
  mimeType: string;
  /** range-capable WebView URL for this document */
  url: string;
}

export interface S47AppFile {
  /** absolute path inside app storage */
  path: string;
  name: string;
  size: number;
  mimeType: string;
  url: string;
  exists?: boolean;
  isDir?: boolean;
}

export type S47MediaKind = 'video' | 'audio' | 'image';

export interface S47CopyProgressEvent {
  id: string;
  loaded: number;
  total: number;
}

export interface S47DeviceInfo {
  sdkInt: number;
  model: string;
  manufacturer: string;
  abis: string[];
  totalMemBytes: number;
  availMemBytes: number;
  heapMaxBytes: number;
  cpus: number;
  freeBytes: number;
  webViewPackage: string | null;
  /** e.g. "131.0.6778.135"; WebCodecs needs major >= 94 */
  webViewVersion: string | null;
}

export type S47FilesErrorCode =
  | 'BAD_ARGS'
  | 'FORBIDDEN'
  | 'IO_ERROR'
  | 'NO_SPACE'
  | 'PERMISSION_DENIED'
  | 'SHARE_ERROR';

export interface S47FilesPlugin {
  /** System document picker (no storage permission needed). Cancel resolves with files: []. */
  pickMedia(options?: { types?: (S47MediaKind | string)[]; multiple?: boolean }): Promise<{ files: S47PickedFile[] }>;
  stat(options: { uri?: string; path?: string }): Promise<(S47PickedFile | S47AppFile) & { exists: boolean }>;
  /** Range-capable URL for a content uri or app path (same as s47MediaUrl() but resolved natively). */
  mediaUrl(options: { uri?: string; path?: string; name?: string }): Promise<{ url: string }>;
  /** Stream a picked document into app storage (default dir 'media'); emits copyProgress. */
  copyToApp(options: { uri: string; dir?: string; name?: string; id?: string }): Promise<S47AppFile>;

  /**
   * Export sink: open (truncate unless append), append base64 chunks, optional patch, close.
   * All sink calls (openWrite/appendChunk/writeAt/closeWrite/deleteFile) run natively on one
   * thread in call order, so firing several appendChunk calls without awaiting each is safe.
   * Names from JS or content providers are reduced to a base name; paths must stay inside app storage.
   */
  openWrite(options: { path?: string; name?: string; append?: boolean }): Promise<{ path: string }>;
  appendChunk(options: { path: string; data: string }): Promise<{ written: number }>;
  writeAt(options: { path: string; position: number; data: string }): Promise<{ written: number }>;
  closeWrite(options: { path: string }): Promise<S47AppFile>;
  deleteFile(options: { path: string }): Promise<{ deleted: boolean }>;
  listDir(options?: { path?: string }): Promise<{ files: S47AppFile[] }>;

  /** Copies into MediaStore Movies/<album> (Pictures/Music for images/audio). Default album Studio47. */
  saveToGallery(options: { path: string; name?: string; mimeType?: string; album?: string }): Promise<{
    uri: string;
    relativePath: string;
  }>;
  /** Android share sheet for an app file (FileProvider) or a content uri. */
  share(options: { path?: string; uri?: string; mimeType?: string; title?: string; text?: string }): Promise<void>;

  /** Android Keystore AES-GCM. value is null when unset. */
  secretGet(options: { key: string }): Promise<{ value: string | null }>;
  secretSet(options: { key: string; value: string }): Promise<void>;
  secretDelete(options: { key: string }): Promise<void>;

  deviceInfo(): Promise<S47DeviceInfo>;

  addListener(
    eventName: 'copyProgress',
    listenerFunc: (event: S47CopyProgressEvent) => void,
  ): Promise<PluginListenerHandle>;
  removeAllListeners(): Promise<void>;
}

/* ------------------------------------------------------------------ proxies + helpers */

export const Sherpa = registerPlugin<SherpaPlugin>('Sherpa');
export const S47Files = registerPlugin<S47FilesPlugin>('S47Files');

/** Route served by the native S47WebViewClient (MediaRoute.kt). */
export const S47_MEDIA_PREFIX = '/_s47_media_/';

function base64UrlUtf8(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Synchronous version of S47Files.mediaUrl(): content:// URI or absolute app path ->
 * range-capable URL on the app origin (https://localhost by default).
 */
export function s47MediaUrl(target: string, name?: string, origin = 'https://localhost'): string {
  const fallback = target.split('/').pop() || 'media';
  return `${origin}${S47_MEDIA_PREFIX}${base64UrlUtf8(target)}/${encodeURIComponent(name || fallback)}`;
}

/** Major Chromium version from the WebView user agent, or 0 if unknown. */
export function webViewMajor(userAgent: string): number {
  const m = /Chrome\/(\d+)/.exec(userAgent);
  return m ? Number(m[1]) : 0;
}

/** Throughput-friendly chunk size for appendChunk (base64 crosses the bridge as a string). */
export const S47_APPEND_CHUNK_BYTES = 1 << 20;

/** Uint8Array -> base64 without blowing the call stack on large chunks. */
export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + step)));
  }
  return btoa(bin);
}
