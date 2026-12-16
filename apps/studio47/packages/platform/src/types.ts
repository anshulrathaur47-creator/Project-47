/**
 * Studio47 platform contracts (BRIEF §2.5).
 *
 * Three implementations exist: `web/` (IndexedDB + OPFS), `electron/` (window.s47desktop, see
 * `ipc-contract.ts`) and `capacitor/` (Filesystem + the S47Files / Sherpa plugins, see
 * `capacitor-plugins.ts`). Everything above this layer (UI, export pipeline, AI tools) talks only to
 * these interfaces, so the same editor runs unchanged on Android, Windows and in a browser.
 *
 * Conventions
 * - Every failure is a {@link import('./errors').PlatformError} with a stable `code`; its message is
 *   simple Hinglish that the UI can show as-is. Secret values never appear in messages or logs.
 * - Long-running native work (ASR, model download, ffmpeg) is exposed as `AsyncIterable`s that
 *   stream progress and end with the result. Breaking out of a `for await` loop (or passing an
 *   aborted `signal`) cancels the native job.
 */
import type { MediaRef, Project, Word, ModelRef } from '@s47/core';

/** Which adapter is active. */
export type PlatformKind = 'web' | 'electron' | 'capacitor';

/* ------------------------------------------------------------------------------ projects */

/** Summary of a stored project, for the projects screen. */
export interface ProjectMeta {
  id: string;
  name: string;
  /** `Project.updatedAt` (ms epoch). */
  updatedAt: number;
  /** `Project.createdAt` when known. */
  createdAt?: number;
  /** Size of the serialised project JSON in bytes. */
  bytes: number;
  /** Immutable snapshots (`v001`, `v002`, ...), oldest first. */
  snapshots: string[];
  /** True when an autosave journal newer than the saved project exists (crash recovery). */
  hasJournal?: boolean;
}

/** One crash-recovery journal entry: the latest in-memory state, written ahead of the real save. */
export interface JournalEntry {
  projectId: string;
  /** Serialised project (same format as project.json). */
  json: string;
  /** `Project.updatedAt` of the journalled state. */
  updatedAt: number;
  /** Wall-clock ms when the journal was written. */
  writtenAt: number;
}

/** Options for reading a project. */
export interface ReadProjectOptions {
  /** Read an immutable snapshot (e.g. `v001`) instead of the live project. */
  snapshot?: string;
}

/** Options for writing a project. */
export interface WriteProjectOptions {
  /** Also store an immutable copy under this snapshot name (`v001`...). Existing snapshots are never overwritten. */
  snapshot?: string;
}

/* ------------------------------------------------------------------------------ media */

/**
 * A file the native side knows by URI/path (Android content:// URI from the picker, or an absolute
 * Windows path from the desktop "Open" dialog). Importing it does NOT copy the bytes: the ref keeps
 * pointing at the original (with a fingerprint for relinking).
 */
export interface NativeUri {
  kind: 'native';
  /** content:// URI (Android) or absolute path (desktop). */
  uri: string;
  name?: string;
  size?: number;
  mimeType?: string;
}

/** Anything `importMedia` accepts. A `File` (from `<input type=file>` or drag and drop) is copied into app storage. */
export type MediaSource = File | NativeUri;

export interface ImportMediaOptions {
  /** Copy progress (bytes). */
  onProgress?: (loaded: number, total: number) => void;
  signal?: AbortSignal;
}

/**
 * Random-access reader over media that should not be loaded into memory at once (HTTP range
 * requests against the desktop `s47://media` protocol or the Android `/_s47_media_/` route).
 */
export interface ReadableSource {
  readonly kind: 'readable-source';
  /** URL usable for `<video src>`, `fetch()` with `Range`, or mediabunny `UrlSource`. */
  readonly url: string;
  readonly name: string;
  /** Total size in bytes. */
  size(): Promise<number>;
  /** Bytes `[start, end)`. */
  read(start: number, end: number): Promise<Uint8Array>;
  /** Whole file as a Blob (only for small files or when a Blob is unavoidable). */
  blob(): Promise<Blob>;
}

/** Result of `statMedia`. `null` means the media is missing (needs relinking). */
export interface MediaStat {
  size: number;
  mtimeMs?: number;
}

/* ------------------------------------------------------------------------------ export sink */

/** The chunk shape mediabunny's `StreamTarget` writes. */
export interface StreamTargetChunk {
  type: 'write';
  data: Uint8Array;
  position: number;
}

/** A finished file written through a {@link WritableSink}. */
export interface ExportedFile {
  name: string;
  /** Where the file lives now (opfs / file / blob scheme). */
  ref: MediaRef;
  size: number;
  /** Absolute path on disk (desktop/Android) when known. */
  path?: string;
}

/**
 * Chunked, random-access output file for the export pipeline. Writes may arrive out of order and
 * may overwrite earlier bytes (mp4 header patching). Implementations serialise writes internally,
 * so callers may fire several writes without awaiting each one.
 */
export interface WritableSink {
  readonly name: string;
  /** Backend used: OPFS file, in-memory fallback, File System Access handle, desktop IPC, Android plugin. */
  readonly backend: 'opfs' | 'memory' | 'fsa' | 'ipc' | 'capacitor';
  /** Highest byte offset written so far (= file size on close). */
  readonly size: number;
  write(position: number, data: Uint8Array): Promise<void>;
  /** Flush and finish the file. */
  close(): Promise<ExportedFile>;
  /** Drop the partial file. Safe to call more than once and after a failed write. */
  abort(): Promise<void>;
  /** A WritableStream for mediabunny `new StreamTarget(sink.writable)`. Closing it closes the sink. */
  readonly writable: WritableStream<StreamTargetChunk>;
}

export interface ExportSinkOptions {
  /**
   * Web only: write straight into a file the user picked with `showSaveFilePicker`
   * (see `pickSaveFile`). Without it the export goes to OPFS.
   */
  handle?: FileSystemFileHandle;
  /** Desktop only: target directory (default `<Videos>/Studio47`). */
  dir?: string;
}

/* ------------------------------------------------------------------------------ KV */

/**
 * Small persistent cache for analysis results, peaks and thumbnails. Values may be any JSON-like
 * value plus typed arrays (`Uint8Array`, `Float32Array`, ...), `ArrayBuffer` and (web only) `Blob`.
 * The cache can be wiped by the OS at any time: treat a miss as normal.
 */
export interface KV {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

/* ------------------------------------------------------------------------------ storage */

export interface StorageAdapter {
  readonly kind: PlatformKind;

  /** Read and migrate a project (or one of its snapshots). Rejects `NOT_FOUND`. */
  readProject(id: string, opts?: ReadProjectOptions): Promise<Project>;
  /** Save a project atomically; clears its journal. With `snapshot`, also writes an immutable copy. */
  writeProject(p: Project, opts?: WriteProjectOptions): Promise<void>;
  /** All projects, newest `updatedAt` first. */
  listProjects(): Promise<ProjectMeta[]>;
  /** Delete a project with its snapshots and journal (media files are never touched). */
  deleteProject(id: string): Promise<boolean>;
  /** Snapshot names of a project, oldest first. */
  listSnapshots(id: string): Promise<string[]>;

  /** Crash-recovery journal: cheap write of the latest unsaved state. */
  writeJournal(p: Project): Promise<void>;
  readJournal(id: string): Promise<JournalEntry | null>;
  clearJournal(id: string): Promise<void>;

  /** Bring a file into the app and return a durable reference to it. */
  importMedia(file: MediaSource, opts?: ImportMediaOptions): Promise<MediaRef>;
  /** Open media for reading: a Blob (sliceable) or a range-capable {@link ReadableSource}. */
  openMedia(ref: MediaRef): Promise<Blob | ReadableSource>;
  /** A URL for `<video>/<img>/<audio>` or `fetch`. Web blob URLs are cached per ref. */
  mediaUrl(ref: MediaRef): Promise<string>;
  /** Size of the media, or null if it is missing. */
  statMedia(ref: MediaRef): Promise<MediaStat | null>;
  /** Delete media that the app owns (OPFS / app storage copies). Refs to user files are left alone. */
  deleteMedia?(ref: MediaRef): Promise<boolean>;
  /**
   * Look up media imported earlier by its `s1:` fingerprint (see `fingerprintMedia`). Returns a ref
   * that still exists, or null. Used for automatic relinking and to dedupe re-imports.
   */
  findByFingerprint?(fingerprint: string): Promise<MediaRef | null>;

  /** Chunked writer for an export. */
  createExportSink(name: string, opts?: ExportSinkOptions): Promise<WritableSink>;

  cache: KV;
}

/* ------------------------------------------------------------------------------ secrets / models */

/**
 * Secret storage (the Claude API key). `secure` says whether values are OS-encrypted
 * (Electron safeStorage / Android Keystore). On the web it is false and the UI must warn.
 * Implementations never log or serialise values.
 */
export interface SecretStore {
  readonly secure: boolean;
  /** False when secrets cannot be stored at all right now (e.g. no OS encryption on desktop). */
  available(): Promise<boolean>;
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  delete(name: string): Promise<boolean>;
}

/** Normalised status of an offline model. */
export interface ModelStatus {
  /** 'asr' in v1 (sherpa-onnx omnilingual 300M CTC int8 + silero VAD). */
  id: string;
  name: string;
  installed: boolean;
  /** Bytes on disk of the installed files. */
  bytes: number;
  /** Bytes of a partial download that will be resumed. */
  partialBytes: number;
  /** Total download size. */
  downloadBytes: number;
  /** Install directory, when the platform exposes one. */
  dir?: string;
  /** VAD model present (Android reports it; desktop includes it in `installed`). */
  vad?: boolean;
  /** Something is running on this model right now (download, import, recognizer busy). */
  busy?: boolean;
}

/** Progress while downloading/importing a model. `fraction` is 0..1 within `phase`. */
export interface ModelProgress {
  phase: 'download' | 'verify' | 'extract' | 'import' | 'done';
  fraction: number;
  loaded?: number;
  total?: number;
  file?: string;
  bytesPerSec?: number;
}

/** What `ModelStore.import` accepts: a desktop path / Android URI(s), or nothing to open the native picker. */
export interface ModelImportSource {
  /** Desktop: absolute path to the .tar.bz2 or an extracted folder. Android: content:// URI. */
  path?: string;
  /** Android: several URIs (model.int8.onnx + tokens.txt [+ silero_vad.onnx]). */
  uris?: string[];
}

export interface ModelStore {
  status(): Promise<ModelStatus[]>;
  /** Download (resumable) and install. Yields progress, ends with the final status. */
  download(id: string, opts?: { signal?: AbortSignal }): AsyncIterable<ModelProgress | { status: ModelStatus }>;
  /** Install from local files (no network). Yields progress, ends with the final status. */
  import(id: string, src?: ModelImportSource, opts?: { signal?: AbortSignal }): AsyncIterable<ModelProgress | { status: ModelStatus }>;
  remove(id: string): Promise<void>;
  /** Resolve a model file to a URL/path for wasm/JS consumers (core `AiCtx.modelUrl`). */
  modelUrl(ref: ModelRef): Promise<string>;
}

/* ------------------------------------------------------------------------------ bridge */

export type AsrLang = 'auto' | 'hi' | 'en';

export interface AsrRequest {
  ref: MediaRef;
  lang?: AsrLang;
  /** Only transcribe this part of the media (seconds). Desktop honours it natively; Android filters words. */
  range?: [number, number];
  signal?: AbortSignal;
}

/**
 * ASR stream items. Progress items arrive first (`partialWords` are the words of the chunk just
 * decoded, absolute times, so captions can stream in); the last item is `{ words }` with every word.
 */
export type AsrEvent =
  | { progress: number; phase?: string; partialWords?: Word[] }
  | { words: Word[]; text?: string; durationSec?: number; script?: string };

export type FfmpegEvent =
  | { progress: number; outTimeSec?: number; frame?: number; speed?: number }
  | { done: true; exitCode: number };

export interface NativeBridge {
  platform: 'android' | 'windows' | 'web';
  /** Offline speech recognition. On the web it throws `UNSUPPORTED` on first iteration. */
  asr(req: AsrRequest): AsyncIterable<AsrEvent>;
  /** Desktop only: run the optional native ffmpeg. Rejects `FFMPEG_FAILED` on a non-zero exit. */
  ffmpeg?(args: string[], opts?: { durationSec?: number; signal?: AbortSignal }): AsyncIterable<FfmpegEvent>;
  /** Later: text to speech. */
  tts?(text: string, voice: string): Promise<MediaRef>;
  models: ModelStore;
  secrets: SecretStore;
  /** Share sheet (Android/web) or "show in folder" (desktop). */
  share(ref: MediaRef, opts?: { title?: string; text?: string }): Promise<void>;
  /** Android: copy into the gallery (Movies/Studio47). */
  saveToGallery?(ref: MediaRef, opts?: { name?: string; album?: string }): Promise<void>;
  /**
   * Native file picker (Android SAF / desktop Open dialog). Returns refs to the picked files without
   * copying them; pass each to `storage.importMedia`. Resolves `[]` when the user cancels.
   * Missing on the web (use `<input type=file>` and pass the `File`s instead).
   */
  pickMedia?(opts?: { kinds?: ('video' | 'audio' | 'image')[]; multiple?: boolean }): Promise<NativeUri[]>;
}

/** Everything the app needs from the host platform. */
export interface Platform {
  kind: PlatformKind;
  storage: StorageAdapter;
  bridge: NativeBridge;
}
