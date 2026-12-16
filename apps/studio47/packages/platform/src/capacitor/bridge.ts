/**
 * Android NativeBridge (Capacitor): Sherpa plugin for offline ASR and model management, S47Files
 * for Keystore secrets, share sheet, gallery and the document picker.
 *
 * Plugin progress events (`asrProgress`, `modelProgress`) are turned into `AsyncIterable`s: the
 * listener is registered before the native call starts (so no event is lost), filtered by job id,
 * and removed when the job ends. Leaving the `for await` loop or aborting the signal cancels the
 * native job.
 */
import type { MediaRef, ModelRef, Word } from '@s47/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type {
  SherpaAsrProgressEvent, SherpaModelProgressEvent, SherpaModelStatus, SherpaTranscribeResult, SherpaWord,
} from '../capacitor-plugins.ts';
import { PlatformError, fromCapacitorError } from '../errors.ts';
import type {
  AsrEvent, AsrRequest, ModelImportSource, ModelProgress, ModelStatus, ModelStore, NativeBridge, NativeUri, SecretStore,
} from '../types.ts';
import { jobIterable, newRequestId } from '../util/channel.ts';
import { baseName, mimeFromName } from '../util/names.ts';
import { cap, type CapacitorDeps } from './deps.ts';
import type { CapacitorStorageAdapter } from './fs.ts';

const SECRET_NAME_RE = /^[A-Za-z0-9_.-]{1,64}$/;

/** Android Keystore (AES-GCM) secret store through S47Files. */
export function createCapacitorSecretStore(deps: Pick<CapacitorDeps, 'files'>): SecretStore {
  const { files } = deps;
  const check = (name: string) => {
    if (typeof name !== 'string' || !SECRET_NAME_RE.test(name)) throw new PlatformError('INVALID_ARG', 'Invalid secret name');
  };
  return {
    secure: true,
    async available() {
      try { await files.secretGet({ key: '__s47_probe__' }); return true; } catch { return false; }
    },
    async get(name) { check(name); return (await cap(() => files.secretGet({ key: name }))).value ?? null; },
    async set(name, value) {
      check(name);
      if (typeof value !== 'string') throw new PlatformError('INVALID_ARG', 'Secret value must be a string');
      try { await files.secretSet({ key: name, value }); } catch (e) {
        const pe = fromCapacitorError(e);
        throw new PlatformError(pe.code, undefined, { nativeCode: pe.nativeCode }); // never echo the value
      }
    },
    async delete(name) {
      check(name);
      const had = (await cap(() => files.secretGet({ key: name }))).value != null;
      if (had) await cap(() => files.secretDelete({ key: name }));
      return had;
    },
  };
}

export const ASR_MODEL_NAME = 'Omnilingual ASR 300M (sherpa-onnx, int8)';

/** Sherpa status -> normalised status. */
export function mapSherpaStatus(s: SherpaModelStatus): ModelStatus {
  return {
    id: 'asr', name: ASR_MODEL_NAME, installed: s.installed, bytes: s.modelBytes, partialBytes: s.partialBytes, downloadBytes: s.totalBytes,
    dir: s.dir, vad: s.vad, busy: s.state === 'busy',
  };
}

/** Sherpa model progress -> normalised progress (null for terminal events handled by the promise). */
export function mapSherpaModelProgress(e: SherpaModelProgressEvent): ModelProgress | null {
  if (e.phase === 'cancelled' || e.phase === 'error') return null;
  return { phase: e.phase, fraction: Math.max(0, Math.min(1, e.fraction)), loaded: e.loaded, total: e.total, file: e.file || undefined };
}

const toWords = (ws: SherpaWord[] | undefined): Word[] => (ws ?? []).map((w) => (w.conf !== undefined ? { w: w.w, t: w.t, e: w.e, conf: w.conf } : { w: w.w, t: w.t, e: w.e }));

/** Keep words overlapping `[a, b)`. */
function inRange(ws: Word[], range?: [number, number]): Word[] {
  if (!range) return ws;
  const [a, b] = range;
  return ws.filter((w) => w.e > a && w.t < b);
}

/** Map one Sherpa ASR event to a stream item. */
export function mapSherpaAsrProgress(e: SherpaAsrProgressEvent, range?: [number, number]): AsrEvent | null {
  if (e.phase === 'cancelled') return null;
  const ev: AsrEvent = { progress: Math.max(0, Math.min(1, e.fraction)), phase: e.phase };
  if (e.words?.length) ev.partialWords = inRange(toWords(e.words), range);
  return ev;
}

async function listen(add: () => Promise<PluginListenerHandle>): Promise<() => Promise<void>> {
  const h = await add();
  return async () => { try { await h.remove(); } catch { /* already gone */ } };
}

export function createCapacitorModelStore(deps: Pick<CapacitorDeps, 'sherpa' | 'convertFileSrc'>): ModelStore {
  const { sherpa } = deps;
  const check = (id: string) => { if (id !== 'asr') throw new PlatformError('INVALID_ARG', `Unknown model id: ${id}`); };
  const modelJob = (run: () => Promise<SherpaModelStatus>, signal?: AbortSignal) =>
    jobIterable<ModelProgress | { status: ModelStatus }, SherpaModelStatus>(
      async (ctl) => {
        const off = await listen(() => sherpa.addListener('modelProgress', (e: SherpaModelProgressEvent) => {
          const m = mapSherpaModelProgress(e);
          if (m) ctl.emit(m);
        }));
        let result: Promise<SherpaModelStatus>;
        try { result = run(); } catch (e) { await off(); throw e; }
        return { result, cancel: () => sherpa.cancelModelJob(), cleanup: off };
      },
      (s) => [{ status: mapSherpaStatus(s) }],
      { signal, mapError: fromCapacitorError },
    );
  return {
    async status() { return [mapSherpaStatus(await cap(() => sherpa.modelStatus()))]; },
    download(id, o = {}) {
      check(id);
      return modelJob(() => sherpa.downloadModel(), o.signal);
    },
    import(id, src: ModelImportSource = {}, o = {}) {
      check(id);
      const opts = src.uris?.length ? { uris: src.uris } : src.path ? { uri: src.path } : {};
      return modelJob(() => sherpa.importModel(opts), o.signal);
    },
    async remove(id) { check(id); await cap(() => sherpa.removeModel()); },
    async modelUrl(ref: ModelRef) {
      if (ref.bundled) return ref.url ?? ref.file;
      const st = await cap(() => sherpa.modelStatus());
      if (!st.installed) throw new PlatformError('MODEL_MISSING');
      return deps.convertFileSrc(`file://${st.dir.replace(/\/+$/, '')}/${ref.file}`);
    },
  };
}

export interface CapacitorBridge extends NativeBridge {
  platform: 'android';
  saveToGallery(ref: MediaRef, opts?: { name?: string; album?: string }): Promise<void>;
  pickMedia(opts?: { kinds?: ('video' | 'audio' | 'image')[]; multiple?: boolean }): Promise<NativeUri[]>;
  /** Free the recognizer's ~400 MB of native memory (it reloads on the next `asr`). */
  unloadAsr(): Promise<void>;
}

export function createCapacitorBridge(deps: CapacitorDeps, storage: CapacitorStorageAdapter): CapacitorBridge {
  const { files, sherpa } = deps;

  function asr(req: AsrRequest): AsyncIterable<AsrEvent> {
    const range = req?.range;
    let tempCleanup: (() => Promise<void>) | null = null;
    return jobIterable<AsrEvent, SherpaTranscribeResult>(
      async (ctl) => {
        if (!req?.ref) throw new PlatformError('INVALID_ARG', 'asr needs a media ref');
        const jobId = newRequestId('asr');
        // OPFS/blob media: copy to a real file first (MediaExtractor needs a path/URI)
        const target = await storage.materialize(req.ref, 'cache-asr');
        tempCleanup = target.cleanup;
        const off = await listen(() => sherpa.addListener('asrProgress', (e: SherpaAsrProgressEvent) => {
          if (e.jobId !== jobId) return;
          const m = mapSherpaAsrProgress(e, range);
          if (m) ctl.emit(m);
        }));
        let result: Promise<SherpaTranscribeResult>;
        try {
          result = sherpa.transcribe({ ...(target.uri ? { uri: target.uri } : { path: target.path }), lang: req.lang ?? 'auto', jobId });
        } catch (e) { await off(); throw e; }
        return {
          result,
          cancel: () => sherpa.cancelTranscribe({ jobId }),
          cleanup: async () => { await off(); await tempCleanup?.(); tempCleanup = null; },
        };
      },
      (r) => [{ words: inRange(toWords(r.words), range), text: r.text, durationSec: r.durationSec, script: r.script }],
      { signal: req?.signal, mapError: fromCapacitorError },
    );
  }

  return {
    platform: 'android',
    asr,
    models: createCapacitorModelStore(deps),
    secrets: createCapacitorSecretStore(deps),
    async share(ref, o = {}) {
      const t = await storage.materialize(ref, 'share');
      const mimeType = mimeFromName(baseName(t.path ?? t.uri ?? ref.path));
      try {
        await files.share({ ...(t.uri ? { uri: t.uri } : { path: t.path }), mimeType, title: o.title, text: o.text });
      } catch (e) {
        const pe = fromCapacitorError(e);
        if (pe.code === 'CANCELLED') return;
        if (deps.share && t.path && /not implemented|UNIMPLEMENTED/i.test(`${pe.nativeCode} ${pe.message}`)) {
          try { await deps.share.share({ files: [`file://${t.path}`], title: o.title, text: o.text }); return; } catch (e2) {
            throw new PlatformError('SHARE_FAILED', undefined, { cause: e2 });
          }
        }
        throw pe.code === 'IO' ? new PlatformError('SHARE_FAILED', pe.message, { cause: e, nativeCode: pe.nativeCode }) : pe;
      }
      // the share target reads the file asynchronously, so temp copies in share/ are left in place
    },
    async saveToGallery(ref, o = {}) {
      const t = await storage.materialize(ref, 'cache-gallery');
      try {
        if (!t.path) throw new PlatformError('UNSUPPORTED', 'Ye file pehle se gallery/device par hai.');
        const name = o.name ?? baseName(t.path);
        await cap(() => files.saveToGallery({ path: t.path!, name, mimeType: mimeFromName(name), album: o.album ?? 'Studio47' }));
      } finally {
        await t.cleanup();
      }
    },
    async pickMedia(o = {}) {
      const { files: picked } = await cap(() => files.pickMedia({ types: o.kinds, multiple: o.multiple !== false }));
      return picked.map((f) => ({ kind: 'native' as const, uri: f.uri, name: f.name, size: f.size >= 0 ? f.size : undefined, mimeType: f.mimeType }));
    },
    async unloadAsr() { await cap(() => sherpa.unloadModel()); },
  };
}
