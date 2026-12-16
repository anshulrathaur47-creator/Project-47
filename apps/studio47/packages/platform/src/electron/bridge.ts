/**
 * Desktop NativeBridge over `window.s47desktop` (see `../ipc-contract.ts`).
 *
 * - ASR: `asr.transcribe` in main's utilityProcess. Media referenced by absolute path is decoded
 *   natively (wav always, other formats with the optional ffmpeg). On `NEEDS_PCM`, or for media that
 *   only exists in the renderer (OPFS/blob), the renderer decodes to 16 kHz mono PCM itself and sends
 *   that instead. Progress callbacks become an `AsyncIterable`; leaving the loop cancels the job.
 * - Secrets: Electron `safeStorage` (DPAPI) behind IPC; values never pass through logs here.
 * - Models: status / resumable download / import from a file or folder / remove.
 * - ffmpeg: optional native passthrough with `-progress` streaming.
 */
import type { MediaRef, ModelRef } from '@s47/core';
import type {
  S47AsrProgress, S47AsrRequest, S47AsrResult, S47DesktopApi, S47FfmpegEncoders, S47FfmpegInfo, S47FfmpegProgress, S47Job,
  S47ModelId, S47ModelProgress, S47ModelStatus,
} from '../ipc-contract.ts';
import { PlatformError, fromIpcError, isPlatformError } from '../errors.ts';
import type {
  AsrEvent, AsrRequest, FfmpegEvent, ModelImportSource, ModelProgress, ModelStatus, ModelStore, NativeBridge, NativeUri, SecretStore,
  StorageAdapter,
} from '../types.ts';
import { jobIterable } from '../util/channel.ts';
import { baseName, mimeFromName } from '../util/names.ts';
import { decodeToMono16k } from '../util/pcm.ts';
import { ipc } from './storage.ts';

const SECRET_NAME_RE = /^[A-Za-z0-9_.-]{1,64}$/;

/** safeStorage-backed secret store. */
export function createElectronSecretStore(api: S47DesktopApi): SecretStore {
  const check = (name: string) => {
    if (typeof name !== 'string' || !SECRET_NAME_RE.test(name)) throw new PlatformError('INVALID_ARG', 'Invalid secret name');
  };
  return {
    secure: true,
    async available() { try { return await api.secrets.available(); } catch { return false; } },
    async get(name) { check(name); return ipc(() => api.secrets.get(name)); },
    async set(name, value) {
      check(name);
      if (typeof value !== 'string') throw new PlatformError('INVALID_ARG', 'Secret value must be a string');
      // never include the value in an error: rethrow with the code and a generic message only
      try { await api.secrets.set(name, value); } catch (e) { const pe = fromIpcError(e); throw new PlatformError(pe.code, undefined, { nativeCode: pe.nativeCode }); }
    },
    async delete(name) { check(name); return ipc(() => api.secrets.delete(name)); },
  };
}

/** Contract status -> normalised status. */
export function mapDesktopModelStatus(s: S47ModelStatus): ModelStatus {
  return {
    id: s.id, name: s.name, installed: s.installed, bytes: s.bytes, partialBytes: s.partialBytes, downloadBytes: s.downloadBytes, dir: s.dir,
    vad: s.installed ? true : undefined,
  };
}

/** Contract model progress -> normalised progress. */
export function mapDesktopModelProgress(p: S47ModelProgress): ModelProgress {
  switch (p.phase) {
    case 'download':
      return { phase: 'download', fraction: p.total > 0 ? Math.min(1, p.received / p.total) : 0, loaded: p.received, total: p.total, file: p.file, bytesPerSec: p.bytesPerSec };
    case 'verify':
      return { phase: 'verify', fraction: p.total > 0 ? Math.min(1, p.done / p.total) : 0, loaded: p.done, total: p.total, file: p.file };
    case 'extract':
      return { phase: 'extract', fraction: p.total > 0 ? Math.min(1, p.done / p.total) : 0, loaded: p.done, total: p.total };
    default:
      return { phase: 'done', fraction: 1 };
  }
}

function asModelId(id: string): S47ModelId {
  if (id !== 'asr') throw new PlatformError('INVALID_ARG', `Unknown model id: ${id}`);
  return id;
}

/** Run an `S47Job` as an AsyncIterable of progress items followed by the final item(s). */
function jobStream<P, R, T>(
  start: (onProgress: (p: P) => void) => S47Job<R>,
  cancel: (reqId: string) => Promise<void>,
  mapProgress: (p: P) => T | null,
  finish: (r: R) => T[],
  signal?: AbortSignal,
): AsyncIterable<T> {
  return jobIterable<T, R>(
    (ctl) => {
      const job = start((p) => { const m = mapProgress(p); if (m !== null) ctl.emit(m); });
      return { result: job.result, cancel: () => cancel(job.reqId) };
    },
    finish,
    { signal, mapError: fromIpcError },
  );
}

export function createElectronModelStore(api: S47DesktopApi): ModelStore {
  const finalStatus = (s: S47ModelStatus) => [{ status: mapDesktopModelStatus(s) }];
  return {
    async status() { return (await ipc(() => api.models.status())).map(mapDesktopModelStatus); },
    download(id, o = {}) {
      return jobStream<S47ModelProgress, S47ModelStatus, ModelProgress | { status: ModelStatus }>(
        (cb) => api.models.download(asModelId(id), cb),
        (r) => api.models.cancel(r),
        mapDesktopModelProgress,
        finalStatus,
        o.signal,
      );
    },
    import(id, src: ModelImportSource = {}, o = {}) {
      return jobIterable<ModelProgress | { status: ModelStatus }, S47ModelStatus>(
        async (ctl) => {
          const mid = asModelId(id);
          let path = src.path ?? src.uris?.[0];
          if (!path) {
            const picked = await ipc(() => api.dialog.openFiles(
              [{ name: 'ASR model (.tar.bz2 / .onnx)', extensions: ['bz2', 'onnx', 'txt'] }],
              { title: 'ASR model chuno (.tar.bz2, ya model folder ki koi file)', multi: false },
            ));
            if (!picked.length) throw new PlatformError('CANCELLED', 'Model import cancel kiya.');
            path = picked[0].path;
          }
          const job = api.models.import(mid, path, (p) => ctl.emit(mapDesktopModelProgress(p)));
          return { result: job.result, cancel: () => api.models.cancel(job.reqId) };
        },
        finalStatus,
        { signal: o.signal, mapError: fromIpcError },
      );
    },
    async remove(id) { await ipc(() => api.models.remove(asModelId(id))); },
    async modelUrl(ref: ModelRef) {
      if (ref.bundled) return ref.url ?? ref.file;
      const st = (await ipc(() => api.models.status())).find((s) => s.id === ref.id);
      if (!st?.installed) throw new PlatformError('MODEL_MISSING');
      // native consumers (sherpa-onnx-node) take a path; s47://media deliberately refuses model files
      return `${st.dir.replace(/[\\/]+$/, '')}/${ref.file}`;
    },
  };
}

/** Map one desktop ASR progress event onto the 0..1 overall scale. */
export function mapDesktopAsrProgress(p: S47AsrProgress): AsrEvent | null {
  switch (p.phase) {
    case 'loading-model': return { progress: 0.02, phase: p.phase };
    case 'decoding-audio': return { progress: 0.05, phase: p.phase };
    case 'vad': return { progress: 0.1, phase: p.phase };
    case 'transcribing': return { progress: 0.1 + 0.9 * Math.max(0, Math.min(1, p.fraction)), phase: p.phase, partialWords: p.words };
    case 'done': return { progress: 1, phase: p.phase };
    default: return null;
  }
}

function asrFinish(r: S47AsrResult): AsrEvent[] {
  return [{ words: r.words, text: r.text, durationSec: r.durationSec }];
}

export interface ElectronBridge extends NativeBridge {
  platform: 'windows';
  ffmpeg(args: string[], opts?: { durationSec?: number; signal?: AbortSignal }): AsyncIterable<FfmpegEvent>;
  /** Optional ffmpeg: where it is (never bundled). */
  ffmpegInfo(): Promise<S47FfmpegInfo>;
  /** Working H.264/HEVC/AAC encoders (hardware-tested). */
  ffmpegEncoders(): Promise<S47FfmpegEncoders>;
  /** Install a user-provided ffmpeg folder or BtbN zip. With no path, opens a folder picker. */
  installFfmpeg(path?: string): Promise<S47FfmpegInfo>;
  pickMedia(opts?: { kinds?: ('video' | 'audio' | 'image')[]; multiple?: boolean }): Promise<NativeUri[]>;
}

const PICK_EXT: Record<'video' | 'audio' | 'image', string[]> = {
  video: ['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi'],
  audio: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus'],
  image: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'],
};

export interface ElectronBridgeOptions {
  /** Used to share/decode media that is not a plain file path. */
  storage: StorageAdapter;
}

export function createElectronBridge(api: S47DesktopApi, opts: ElectronBridgeOptions): ElectronBridge {
  const { storage } = opts;

  const transcribe = (req: S47AsrRequest, signal?: AbortSignal) =>
    jobStream<S47AsrProgress, S47AsrResult, AsrEvent>(
      (cb) => api.asr.transcribe(req, cb),
      (r) => api.asr.cancel(r),
      mapDesktopAsrProgress,
      asrFinish,
      signal,
    );

  /** Decode media in the renderer and send PCM (fallback path). */
  async function* viaPcm(ref: MediaRef, req: AsrRequest): AsyncGenerator<AsrEvent> {
    yield { progress: 0.01, phase: 'decoding-audio' };
    const src = await storage.openMedia(ref);
    const blob = src instanceof Blob ? src : await src.blob();
    const { pcm, sampleRate } = await decodeToMono16k(blob, { signal: req.signal, range: req.range });
    const off = req.range?.[0] ?? 0;
    for await (const ev of transcribe({ wavPcm: pcm, sampleRate, lang: req.lang }, req.signal)) {
      // PCM was cut to the range: shift times back to absolute media time
      if (off && 'words' in ev) yield { ...ev, words: ev.words.map((w) => ({ ...w, t: w.t + off, e: w.e + off })) };
      else if (off && 'partialWords' in ev && ev.partialWords) yield { ...ev, partialWords: ev.partialWords.map((w) => ({ ...w, t: w.t + off, e: w.e + off })) };
      else yield ev;
    }
  }

  async function* asr(req: AsrRequest): AsyncGenerator<AsrEvent> {
    if (!req?.ref) throw new PlatformError('INVALID_ARG', 'asr needs a media ref');
    if (req.ref.scheme === 'file') {
      const native: S47AsrRequest = {
        path: req.ref.path, lang: req.lang,
        ...(req.range ? { startSec: req.range[0], endSec: req.range[1] } : {}),
      };
      try {
        yield* transcribe(native, req.signal);
        return;
      } catch (e) {
        if (!isPlatformError(e, 'NEEDS_PCM')) throw e;
        // no ffmpeg for this container: decode in the renderer instead
      }
    }
    yield* viaPcm(req.ref, req);
  }

  const bridge: ElectronBridge = {
    platform: 'windows',
    asr: (req) => asr(req),
    ffmpeg(args, o = {}) {
      if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) throw new PlatformError('INVALID_ARG', 'ffmpeg args must be strings');
      return jobIterable<FfmpegEvent, number>(
        (ctl) => {
          const job = api.ffmpeg.run(args, (p: S47FfmpegProgress) => ctl.emit({
            progress: p.fraction >= 0 ? p.fraction : o.durationSec ? Math.min(1, p.outTimeSec / o.durationSec) : -1,
            outTimeSec: p.outTimeSec, frame: p.frame, speed: p.speed,
          }), o.durationSec !== undefined ? { durationSec: o.durationSec } : undefined);
          return { result: job.result, cancel: () => api.ffmpeg.cancel(job.reqId) };
        },
        (code) => {
          if (code !== 0) throw new PlatformError('FFMPEG_FAILED', `ffmpeg exit code ${code}`, { nativeCode: `EXIT_${code}` });
          return [{ done: true, exitCode: 0 }];
        },
        { signal: o.signal, mapError: fromIpcError },
      );
    },
    ffmpegInfo: () => ipc(() => api.ffmpeg.available()),
    ffmpegEncoders: () => ipc(() => api.ffmpeg.encoders()),
    async installFfmpeg(path?: string) {
      let p = path;
      if (!p) {
        const picked = await ipc(() => api.dialog.openFiles([], { title: 'ffmpeg folder chuno (bin/ffmpeg.exe wala)', directory: true }));
        if (!picked.length) throw new PlatformError('CANCELLED');
        p = picked[0].path;
      }
      return ipc(() => api.ffmpeg.install(p));
    },
    models: createElectronModelStore(api),
    secrets: createElectronSecretStore(api),
    async share(ref: MediaRef) {
      if (ref.scheme === 'file') { await ipc(() => api.shell.showItemInFolder(ref.path)); return; }
      // renderer-only media (OPFS/blob): write it into the exports folder, then show it there
      const src = await storage.openMedia(ref);
      const blob = src instanceof Blob ? src : await src.blob();
      const sink = await storage.createExportSink((blob as File).name || baseName(ref.path) || 'studio47.mp4');
      try {
        const CH = 8 << 20;
        for (let off = 0; off < blob.size; off += CH) await sink.write(off, new Uint8Array(await blob.slice(off, off + CH).arrayBuffer()));
        const out = await sink.close();
        if (out.path) await ipc(() => api.shell.showItemInFolder(out.path!));
      } catch (e) { await sink.abort(); throw e; }
    },
    async pickMedia(o = {}) {
      const kinds = o.kinds?.length ? o.kinds : (['video', 'audio', 'image'] as const);
      const filters = [{ name: 'Media', extensions: kinds.flatMap((k) => PICK_EXT[k]) }];
      const files = await ipc(() => api.dialog.openFiles(filters, { title: 'Media chuno', multi: o.multiple !== false }));
      return files.map((f) => ({ kind: 'native' as const, uri: f.path, name: f.name, size: f.size, mimeType: mimeFromName(f.name) }));
    },
  };
  return bridge;
}
