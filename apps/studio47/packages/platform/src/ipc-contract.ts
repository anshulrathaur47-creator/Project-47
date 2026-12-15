/**
 * Studio47 desktop IPC contract (WP13 owns this file; WP02 consumes it).
 *
 * The Electron preload script exposes ONE object on the renderer's window:
 *
 *     window.s47desktop: S47DesktopApi
 *
 * This file is pure TypeScript types plus string-literal constants expressed as types.
 * It has NO runtime imports, so it can be imported from the renderer (packages/platform),
 * the preload and the main process alike. The only import is a type-only import of
 * `Word` from @s47/core (erased at compile time).
 *
 * Transport (for reference; the renderer never touches ipcRenderer directly):
 *  - Every method maps to `ipcRenderer.invoke(<channel>, ...args)` with a channel name
 *    from {@link S47IpcChannel}.
 *  - Long-running calls (model download, ASR, ffmpeg) take an optional progress callback.
 *    The preload creates a request id (`reqId`), subscribes to {@link S47_PROGRESS_CHANNEL}
 *    and routes each {@link S47ProgressEnvelope} whose `reqId` matches to the callback,
 *    then unsubscribes when the invoke promise settles.
 *  - Long-running calls can be cancelled with `cancel(reqId)`; their promise then
 *    rejects with an error whose message starts with `CANCELLED`.
 *  - Errors cross IPC as plain `Error`s. Their `message` starts with a stable
 *    upper-case code from {@link S47ErrorCode} followed by `: ` and a human message,
 *    e.g. `"MODEL_MISSING: ASR model is not installed"` (the preload strips Electron's
 *    "Error invoking remote method ..." wrapper). Only `message` survives contextBridge, so
 *    parse the code with `/^([A-Z_]+): /`.
 */
import type { Word } from '@s47/core';

/* ------------------------------------------------------------------------------------ */
/* Common                                                                                */
/* ------------------------------------------------------------------------------------ */

/** Stable error codes used as the prefix of IPC error messages (`CODE: message`). */
export type S47ErrorCode =
  | 'CANCELLED'
  | 'NOT_FOUND'
  | 'INVALID_ARG'
  | 'IO'
  | 'ENCRYPTION_UNAVAILABLE'
  | 'MODEL_MISSING'
  | 'MODEL_VERIFY_FAILED'
  | 'NETWORK'
  | 'NEEDS_PCM'
  | 'FFMPEG_UNAVAILABLE'
  | 'ASR_FAILED';

/** A cancellable long-running call: the promise plus the request id to pass to `cancel`. */
export interface S47Job<T> {
  /** Request id used for progress events and `cancel(reqId)`. */
  reqId: string;
  /** Settles with the result, or rejects (`CANCELLED: ...` after cancel). */
  result: Promise<T>;
}

/** Progress event channel (main -> renderer) shared by every long-running call: `'s47:progress'`. */
export type S47_PROGRESS_CHANNEL = 's47:progress';

/** Envelope sent by main on {@link S47_PROGRESS_CHANNEL}. */
export interface S47ProgressEnvelope<P = unknown> {
  reqId: string;
  progress: P;
}

/* ------------------------------------------------------------------------------------ */
/* Platform                                                                              */
/* ------------------------------------------------------------------------------------ */

export interface S47PlatformInfo {
  /** Always 'windows' in shipped builds; 'linux' / 'mac' when run from source for testing. */
  platform: 'windows' | 'linux' | 'mac';
  /** process.arch, e.g. 'x64'. */
  arch: string;
  /** App version from package.json, e.g. '1.0.0'. */
  appVersion: string;
  /** Electron / Chromium / Node versions. */
  versions: { electron: string; chrome: string; node: string };
  /** true when the app runs from an installer/portable build (app.isPackaged). */
  packaged: boolean;
  /** Absolute paths the app uses. */
  paths: {
    /** %APPDATA%/Studio47 */
    userData: string;
    /** %APPDATA%/Studio47/projects */
    projects: string;
    /** Default export directory: <Videos>/Studio47 */
    exports: string;
    /** %APPDATA%/Studio47/models */
    models: string;
  };
  /** Number of logical CPU cores (used to pick ASR threads and render workers). */
  cpuCount: number;
  /** Total system memory in bytes. */
  totalMemBytes: number;
}

/* ------------------------------------------------------------------------------------ */
/* Dialog                                                                                */
/* ------------------------------------------------------------------------------------ */

/** Electron-style file filter, e.g. `{ name: 'Video', extensions: ['mp4','mov'] }`. */
export interface S47FileFilter {
  name: string;
  /** Extensions without dot; `'*'` for all files. */
  extensions: string[];
}

/** A file the user picked. */
export interface S47PickedFile {
  /** Absolute path on disk. Use `media.toUrl(path)` to read it in the renderer. */
  path: string;
  /** Base name, e.g. 'clip.mp4'. */
  name: string;
  /** Size in bytes. */
  size: number;
}

export interface S47DialogApi {
  /**
   * Show the native "Open" dialog (multi-select).
   * @param filters file-type filters; empty or omitted = all files.
   * @param opts.title window title, opts.directory=true to pick folders instead of files
   *        (used by "import extracted model folder").
   * @returns the picked files, or `[]` if the user cancelled.
   */
  openFiles(
    filters?: S47FileFilter[],
    opts?: { title?: string; multi?: boolean; directory?: boolean },
  ): Promise<S47PickedFile[]>;
}

/* ------------------------------------------------------------------------------------ */
/* Filesystem: projects and cache                                                        */
/* ------------------------------------------------------------------------------------ */

/** Summary of a stored project (from projects/<id>/project.json). */
export interface S47ProjectListEntry {
  id: string;
  /** `Project.name` read from the JSON, or the id if it could not be parsed. */
  name: string;
  /** `Project.updatedAt` from the JSON (ms epoch), else the file mtime. */
  updatedAt: number;
  /** Size of project.json in bytes. */
  bytes: number;
  /** Snapshot names saved for this project (without `.json`), oldest first. */
  snapshots: string[];
}

export interface S47FsApi {
  /**
   * Read `projects/<id>/project.json` (or a named snapshot).
   * @param id project id (`[A-Za-z0-9_.-]{1,64}`, no leading/trailing dot, not a Windows device
   *        name such as CON or NUL); anything else rejects with `INVALID_ARG`.
   * @param opts.snapshot read `projects/<id>/snapshots/<snapshot>.json` instead.
   * @returns the raw JSON text. Rejects with `NOT_FOUND` if missing.
   */
  readProjectJson(id: string, opts?: { snapshot?: string }): Promise<string>;

  /**
   * Atomically write `projects/<id>/project.json`: writes `project.json.tmp`, fsyncs,
   * then renames over the old file (a crash never leaves a half-written project).
   * The previous version is kept as `project.json.bak`.
   * @param json the serialised project (the caller does JSON.stringify).
   * @param opts.snapshot also write an immutable copy `snapshots/<snapshot>.json` (e.g. 'v001').
   */
  writeProjectJson(id: string, json: string, opts?: { snapshot?: string }): Promise<void>;

  /** List all projects in `%APPDATA%/Studio47/projects`, newest `updatedAt` first. */
  listProjects(): Promise<S47ProjectListEntry[]>;

  /**
   * Delete a project folder (project.json, backups and snapshots). Media files referenced
   * by absolute path are never touched. Resolves `false` if it did not exist.
   */
  deleteProject(id: string): Promise<boolean>;

  /**
   * Read a cache entry (analysis, peaks, thumbnails) stored under `userData/cache`.
   * @param key any string (hashed to a file name).
   * @returns the bytes, or `null` if missing.
   */
  cacheGet(key: string): Promise<Uint8Array | null>;

  /** Write a cache entry (atomic). Pass `null` to delete it. */
  cacheSet(key: string, value: Uint8Array | null): Promise<void>;
}

/* ------------------------------------------------------------------------------------ */
/* Media                                                                                 */
/* ------------------------------------------------------------------------------------ */

export interface S47MediaApi {
  /**
   * Turn an absolute file path into a URL the renderer can `fetch()`, or use as
   * `<video src>` / `<img src>`: `s47://media/<encodeURIComponent(absPath)>`.
   * Synchronous and pure (no IPC).
   *
   * The `s47://media/` handler supports one `Range: bytes=a-b` / `bytes=a-` / `bytes=-n`
   * (206 Partial Content with `Content-Range`, `Accept-Ranges: bytes`; 416 when unsatisfiable;
   * multi-range or malformed headers are ignored and the whole file is sent with 200), sets the MIME type from the extension, and sends
   * `Cross-Origin-Resource-Policy: cross-origin` + CORS headers so it works under COEP.
   * For safety it only serves files with media/font/subtitle/LUT extensions
   * (mp4 mov m4v mkv webm avi mp3 wav m4a aac flac ogg opus png jpg jpeg webp gif bmp
   * svg ttf otf woff woff2 srt vtt lrc txt cube); other files, the app's own secrets/models
   * (also through symlinks), and on Windows UNC/network paths (`\\server\share`) give 403.
   */
  toUrl(absPath: string): string;

  /** Inverse of {@link toUrl}: returns the absolute path, or null if not an s47 media URL. */
  fromUrl(url: string): string | null;

  /** `fs.stat` of a media file: size and mtime, or null if missing (relink detection). */
  stat(absPath: string): Promise<{ size: number; mtimeMs: number } | null>;
}

/* ------------------------------------------------------------------------------------ */
/* Export sink                                                                           */
/* ------------------------------------------------------------------------------------ */

export interface S47ExportApi {
  /**
   * Create a file for chunked, random-access writes (mediabunny StreamTarget).
   * Data goes to `<dir>/<fileName>.part` and is renamed on close.
   * If `<fileName>` already exists, ` (2)`, ` (3)`... is appended.
   * @param fileName e.g. '2026-12-15_toba_v3.mp4'. Rejected with `INVALID_ARG`: path separators,
   *        `: * ? " < > |`, a leading dot, a trailing dot/space, Windows device names (CON, NUL, COM1...),
   *        and any extension outside: mp4 m4v mov webm mkv gif m4a mp3 wav aac flac ogg opus png jpg
   *        jpeg webp srt vtt lrc ass txt json csv xml fcpxml edl otio zip s47 pdf (case-insensitive).
   * @param dir target directory (absolute; network/UNC paths are rejected on Windows);
   *        default `<Videos>/Studio47` (created if needed).
   * @returns sinkId used by write/close/abort.
   */
  createExportSink(fileName: string, dir?: string): Promise<string>;

  /**
   * Write `data` at byte offset `position` (pwrite). Writes may arrive out of order
   * and may overwrite earlier bytes (mp4 moov/mdat patching). Chunks over 64 MB are rejected
   * (`INVALID_ARG`); keep them <= 16 MB. A failed write rejects with `IO` and poisons the sink:
   * later writes and `close` reject, so abort and redo the export.
   */
  write(sinkId: string, position: number, data: Uint8Array): Promise<void>;

  /**
   * Wait for pending writes, fsync, close and rename `.part` to the final name. Resolves the
   * final absolute path. If any write failed, the partial file is deleted and this rejects with `IO`.
   */
  close(sinkId: string): Promise<string>;

  /** Close and delete the partial file (export cancelled or failed). */
  abort(sinkId: string): Promise<void>;
}

/* ------------------------------------------------------------------------------------ */
/* Shell                                                                                 */
/* ------------------------------------------------------------------------------------ */

export interface S47ShellApi {
  /** Open Explorer with the file selected ("Show in folder" after export). */
  showItemInFolder(absPath: string): Promise<void>;
  /** Open an https:// URL in the default browser (other schemes are rejected). */
  openExternal(url: string): Promise<void>;
}

/* ------------------------------------------------------------------------------------ */
/* Secrets                                                                               */
/* ------------------------------------------------------------------------------------ */

export interface S47SecretsApi {
  /**
   * `true` if OS-level encryption (DPAPI on Windows) is available. When false, `set`
   * rejects with `ENCRYPTION_UNAVAILABLE` (secrets are never stored in plain text).
   */
  available(): Promise<boolean>;
  /** Read a secret (e.g. 'anthropic_api_key'), or null if not set. */
  get(name: string): Promise<string | null>;
  /** Encrypt with Electron safeStorage and store in `userData/secrets.json` (atomic). */
  set(name: string, value: string): Promise<void>;
  /** Remove a secret. Resolves false if it was not set. */
  delete(name: string): Promise<boolean>;
}

/* ------------------------------------------------------------------------------------ */
/* Models                                                                                */
/* ------------------------------------------------------------------------------------ */

/** Model ids. v1 has only the omnilingual ASR model (+ its silero VAD). */
export type S47ModelId = 'asr';

export interface S47ModelStatus {
  id: S47ModelId;
  /** true when model.int8.onnx, tokens.txt and silero_vad.onnx are present and complete. */
  installed: boolean;
  /** Bytes on disk of the installed model files (0 if not installed). */
  bytes: number;
  /** Install directory: `userData/models/asr`. */
  dir: string;
  /** Bytes of a partial download that `download()` will resume from (0 if none). */
  partialBytes: number;
  /** Total download size in bytes (archive + VAD), for the UI ("292 MB"). */
  downloadBytes: number;
  /** Human-readable model name. */
  name: string;
}

export type S47ModelProgress =
  | { phase: 'download'; file: string; received: number; total: number; bytesPerSec: number }
  | { phase: 'verify'; file: string; done: number; total: number }
  | { phase: 'extract'; done: number; total: number }
  | { phase: 'done' };

export interface S47ModelsApi {
  /** Status of every known model. */
  status(): Promise<S47ModelStatus[]>;

  /**
   * Download and install a model into `userData/models/<id>`. If the model is already
   * installed this resolves at once without network access (call `remove` first to re-download).
   * - Resumes a previous partial download with HTTP Range.
   * - Verifies size and sha256 of each file before extracting; a bad file is deleted
   *   and the call rejects with `MODEL_VERIFY_FAILED`.
   * - Extracts the .tar.bz2 (Windows' built-in tar.exe if present, else pure JS).
   * Cancel with `models.cancel(reqId)`; the partial file is kept for resume.
   * Network errors (including no data for 60 s, or a server that resumes at the wrong offset)
   * reject with `NETWORK`.
   */
  download(id: S47ModelId, onProgress?: (p: S47ModelProgress) => void): S47Job<S47ModelStatus>;

  /**
   * Install from a local file or folder the user picked:
   * - the official `.tar.bz2` archive (size + sha256 verified, then extracted), or
   * - an extracted folder containing `model.int8.onnx` and `tokens.txt`
   *   (copied; `silero_vad.onnx` is copied from it too if present, else downloaded
   *   later or imported separately), or
   * - a single `silero_vad.onnx` file.
   */
  import(id: S47ModelId, path: string, onProgress?: (p: S47ModelProgress) => void): S47Job<S47ModelStatus>;

  /**
   * Delete the installed model and any partial downloads. download/import/remove run one at a
   * time (a second call waits for the first).
   */
  remove(id: S47ModelId): Promise<void>;

  /** Cancel a running download/import by request id. */
  cancel(reqId: string): Promise<void>;
}

/* ------------------------------------------------------------------------------------ */
/* ASR                                                                                   */
/* ------------------------------------------------------------------------------------ */

/**
 * ASR input. Exactly one of `path` or `wavPcm`.
 *
 * Decoding choice (documented design):
 *  - `path` to a `.wav` (PCM 16/24/32-bit int or 32-bit float, any rate, any channels) is
 *    decoded in the ASR utility process with no extra tools.
 *  - `path` to any other media (mp4, mp3, m4a...) is decoded with ffmpeg **if the
 *    optional ffmpeg is installed** (`ffmpeg.available()`); otherwise the call rejects
 *    with `NEEDS_PCM`.
 *  - `wavPcm`: the renderer decodes the media itself (WebCodecs / AudioContext
 *    `decodeAudioData` + OfflineAudioContext at 16 kHz mono) and sends Float32 PCM.
 *    This always works, so the renderer should fall back to it on `NEEDS_PCM`.
 */
export interface S47AsrRequest {
  /** Absolute path of a media file. */
  path?: string;
  /** Mono float32 PCM in [-1, 1]. */
  wavPcm?: Float32Array;
  /** Sample rate of `wavPcm` (default 16000; other rates are resampled). */
  sampleRate?: number;
  /**
   * Language hint. The omnilingual CTC model has no language switch (it detects the
   * language itself), so this is currently recorded only. Hindi speech can come out in
   * Urdu script on songs: normalising script/aligning to known lyrics is done by
   * @s47/text, not here.
   */
  lang?: 'auto' | 'hi' | 'en';
  /** Only transcribe [startSec, endSec) of the input. */
  startSec?: number;
  endSec?: number;
  /** Decoder threads (default: min(4, cpuCount)). */
  numThreads?: number;
}

export type S47AsrProgress =
  | { phase: 'loading-model' }
  | { phase: 'decoding-audio' }
  | { phase: 'vad'; segments: number; audioSec: number }
  /** `fraction` is 0..1 over all speech segments; `words` are the words of the segment just decoded. */
  | { phase: 'transcribing'; fraction: number; segment: number; segments: number; words: Word[] }
  | { phase: 'done' };

export interface S47AsrResult {
  /** Words in time order: `w` text, `t` start sec, `e` end sec (absolute in the input). */
  words: Word[];
  /** Words joined by spaces. */
  text: string;
  /** Duration of the decoded audio in seconds. */
  durationSec: number;
  /** Speech segments found by VAD: [startSec, endSec]. */
  segments: [number, number][];
  /** Wall-clock decode time in ms (model load excluded). */
  elapsedMs: number;
}

export interface S47AsrApi {
  /**
   * Transcribe speech offline (sherpa-onnx omnilingual 300M CTC int8 + silero VAD,
   * in an Electron utilityProcess so the UI never blocks).
   * Audio is cut by VAD into speech segments of at most 30 s (padded 0.2 s) and each is
   * decoded; progress streams per segment. Rejects with `MODEL_MISSING` if the model is
   * not installed (see `models`).
   */
  transcribe(req: S47AsrRequest, onProgress?: (p: S47AsrProgress) => void): S47Job<S47AsrResult>;
  /** Cancel a running transcription. */
  cancel(reqId: string): Promise<void>;
}

/* ------------------------------------------------------------------------------------ */
/* ffmpeg (optional)                                                                     */
/* ------------------------------------------------------------------------------------ */

export interface S47FfmpegInfo {
  available: boolean;
  /** Absolute path of ffmpeg(.exe) if found. */
  path?: string;
  /** First line of `ffmpeg -version`. */
  version?: string;
  /** Where it was found. */
  source?: 'userData' | 'resources' | 'env';
}

export interface S47FfmpegEncoders {
  /** H.264 encoders that actually work on this machine, best first, e.g. ['h264_nvenc','libx264']. */
  h264: string[];
  /** HEVC encoders that work. */
  hevc: string[];
  /** AAC encoder available ('aac' is built into ffmpeg). */
  aac: boolean;
  /** Every encoder name listed by `ffmpeg -encoders` (before the hardware test). */
  listed: string[];
}

export type S47FfmpegProgress = {
  /** Output time reached in seconds (from `-progress pipe:1`). */
  outTimeSec: number;
  /** Frames written so far. */
  frame: number;
  /** Encoding speed as a multiple of realtime. */
  speed: number;
  /** 0..1 when `durationSec` was given to `run`, else -1. */
  fraction: number;
};

export interface S47FfmpegApi {
  /**
   * Find the optional ffmpeg (never bundled in the installer): `userData/ffmpeg/ffmpeg.exe`,
   * then `resources/ffmpeg/ffmpeg.exe`, then the `S47_FFMPEG` environment variable.
   */
  available(): Promise<S47FfmpegInfo>;

  /**
   * Probe encoders: list `-encoders`, then test-encode 1 frame with each hardware encoder
   * (h264_nvenc, h264_qsv, h264_amf, hevc_*) to keep only the ones that work.
   * Cached for the session. Rejects with `FFMPEG_UNAVAILABLE` if no ffmpeg.
   */
  encoders(): Promise<S47FfmpegEncoders>;

  /**
   * Run ffmpeg with `args` (no shell; `-progress pipe:1 -nostats` are added).
   * @param opts.durationSec expected output duration, for `fraction`.
   * @returns the exit code (0 = success). The last 64 KB of stderr is available via the
   *          rejection message only when the process could not start.
   */
  run(
    args: string[],
    onProgress?: (p: S47FfmpegProgress) => void,
    opts?: { durationSec?: number },
  ): S47Job<number>;

  /** Kill a running ffmpeg job. */
  cancel(reqId: string): Promise<void>;

  /**
   * Import a user-provided ffmpeg into `userData/ffmpeg`: a folder that contains
   * `ffmpeg(.exe)` (directly or in `bin/`, e.g. an extracted BtbN win64-gpl-shared build;
   * all DLLs next to it are copied, ffplay is skipped), or on Windows the BtbN `.zip`
   * itself (extracted with the built-in tar.exe).
   */
  install(path: string): Promise<S47FfmpegInfo>;
}

/* ------------------------------------------------------------------------------------ */
/* Root API                                                                              */
/* ------------------------------------------------------------------------------------ */

/** The API on `window.s47desktop`, exposed by the Electron preload via contextBridge. */
export interface S47DesktopApi {
  /** Contract version; bump on breaking change. */
  readonly contractVersion: 1;
  /** Platform info (one IPC round-trip per call; the values do not change while the app runs, so cache it). */
  info(): Promise<S47PlatformInfo>;
  dialog: S47DialogApi;
  fs: S47FsApi;
  media: S47MediaApi;
  export: S47ExportApi;
  shell: S47ShellApi;
  secrets: S47SecretsApi;
  models: S47ModelsApi;
  asr: S47AsrApi;
  ffmpeg: S47FfmpegApi;
}

declare global {
  interface Window {
    /** Present only inside the Studio47 desktop app. */
    s47desktop?: S47DesktopApi;
  }
}

/* ------------------------------------------------------------------------------------ */
/* Channel map (for implementers: main handlers and preload)                             */
/* ------------------------------------------------------------------------------------ */

/**
 * Every `ipcMain.handle` channel with its argument tuple and resolved value.
 * Job channels take `reqId` as their first argument.
 * Main's handlers are type-checked against this map (see apps/desktop/src/main.ts).
 */
export interface S47IpcMap {
  's47:info': { args: []; ret: S47PlatformInfo };
  's47:dialog.openFiles': { args: [filters?: S47FileFilter[], opts?: { title?: string; multi?: boolean; directory?: boolean }]; ret: S47PickedFile[] };
  's47:fs.readProjectJson': { args: [id: string, opts?: { snapshot?: string }]; ret: string };
  's47:fs.writeProjectJson': { args: [id: string, json: string, opts?: { snapshot?: string }]; ret: void };
  's47:fs.listProjects': { args: []; ret: S47ProjectListEntry[] };
  's47:fs.deleteProject': { args: [id: string]; ret: boolean };
  's47:fs.cacheGet': { args: [key: string]; ret: Uint8Array | null };
  's47:fs.cacheSet': { args: [key: string, value: Uint8Array | null]; ret: void };
  's47:media.stat': { args: [absPath: string]; ret: { size: number; mtimeMs: number } | null };
  's47:export.create': { args: [fileName: string, dir?: string]; ret: string };
  's47:export.write': { args: [sinkId: string, position: number, data: Uint8Array]; ret: void };
  's47:export.close': { args: [sinkId: string]; ret: string };
  's47:export.abort': { args: [sinkId: string]; ret: void };
  's47:shell.showItemInFolder': { args: [absPath: string]; ret: void };
  's47:shell.openExternal': { args: [url: string]; ret: void };
  's47:secrets.available': { args: []; ret: boolean };
  's47:secrets.get': { args: [name: string]; ret: string | null };
  's47:secrets.set': { args: [name: string, value: string]; ret: void };
  's47:secrets.delete': { args: [name: string]; ret: boolean };
  's47:models.status': { args: []; ret: S47ModelStatus[] };
  's47:models.download': { args: [reqId: string, id: S47ModelId]; ret: S47ModelStatus };
  's47:models.import': { args: [reqId: string, id: S47ModelId, path: string]; ret: S47ModelStatus };
  's47:models.remove': { args: [id: S47ModelId]; ret: void };
  's47:asr.transcribe': { args: [reqId: string, req: S47AsrRequest]; ret: S47AsrResult };
  's47:ffmpeg.available': { args: []; ret: S47FfmpegInfo };
  's47:ffmpeg.encoders': { args: []; ret: S47FfmpegEncoders };
  's47:ffmpeg.run': { args: [reqId: string, args: string[], opts?: { durationSec?: number }]; ret: number };
  's47:ffmpeg.install': { args: [path: string]; ret: S47FfmpegInfo };
  /** Cancel any job (download, import, asr, ffmpeg) by reqId. */
  's47:cancel': { args: [reqId: string]; ret: void };
}

/** Union of all invoke channel names. */
export type S47IpcChannel = keyof S47IpcMap;
