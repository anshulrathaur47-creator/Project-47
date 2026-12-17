/**
 * Web NativeBridge. There is no native side in a plain browser:
 * - `asr()` fails with `UNSUPPORTED` and a Hinglish message pointing to the Android/Windows app.
 *   (A sherpa-onnx wasm fallback is not shipped: the 300 MB omnilingual model plus a custom wasm
 *   build cannot be fetched or built offline here; see README "Known limits".)
 * - Models cannot be installed; bundled wasm models (MediaPipe etc.) resolve to app-relative URLs.
 * - Secrets live in IndexedDB, NOT encrypted (`secure: false`): the UI must warn before saving a key.
 * - `share()` uses the Web Share API with files when available, else downloads the file.
 */
import type { MediaRef, ModelRef } from '@s47/core';
import { PlatformError, fromDomError } from '../errors.ts';
import type { AsrEvent, ModelStatus, ModelStore, NativeBridge, SecretStore, StorageAdapter } from '../types.ts';
import { failingIterable } from '../util/channel.ts';
import { baseName, mimeFromName } from '../util/names.ts';
import type { S47Database } from './idb.ts';
import { downloadBlob } from './opfs.ts';

export const WEB_ASR_UNSUPPORTED_MESSAGE =
  'Offline ASR (auto captions/lyrics timing) browser mein nahi chalta. Studio47 Android app ya Windows app install karo, ' +
  'wahan model ek baar download hota hai aur phir bina internet ke chalta hai. Browser mein captions/lyrics manually daal sakte ho.';

/** IndexedDB-backed secret store (unencrypted; `secure` is false). Values are never logged. */
export function createWebSecretStore(db: S47Database): SecretStore {
  const check = (name: string) => {
    if (typeof name !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(name)) throw new PlatformError('INVALID_ARG', 'Invalid secret name');
  };
  return {
    secure: false,
    async available() { return true; },
    async get(name) { check(name); try { return (await db.get('secrets', name)) ?? null; } catch (e) { throw fromDomError(e); } },
    async set(name, value) {
      check(name);
      if (typeof value !== 'string') throw new PlatformError('INVALID_ARG', 'Secret value must be a string');
      try { await db.put('secrets', value, name); } catch (e) { throw fromDomError(e); }
    },
    async delete(name) {
      check(name);
      const had = (await db.get('secrets', name)) !== undefined;
      await db.delete('secrets', name);
      return had;
    },
  };
}

const ASR_STATUS: ModelStatus = { id: 'asr', name: 'Omnilingual ASR 300M (sherpa-onnx)', installed: false, bytes: 0, partialBytes: 0, downloadBytes: 292571207 };

/** Web model store: nothing can be installed; bundled models resolve to app URLs. */
export function createWebModelStore(base = ''): ModelStore {
  const unsupported = () => new PlatformError('UNSUPPORTED', 'Models sirf Studio47 Android/Windows app mein install hote hain.');
  return {
    async status() { return [{ ...ASR_STATUS }]; },
    download() { return failingIterable(unsupported); },
    import() { return failingIterable(unsupported); },
    async remove() { /* nothing installed */ },
    async modelUrl(ref: ModelRef) {
      if (ref.bundled) return ref.url ?? `${base}${ref.file}`;
      throw new PlatformError('MODEL_MISSING', `Model ${ref.id} browser mein available nahi hai.`);
    },
  };
}

export interface WebBridgeOptions {
  storage: StorageAdapter;
  db: S47Database;
  /** Base URL for bundled model files (default ''). */
  modelBase?: string;
}

export function createWebBridge(opts: WebBridgeOptions): NativeBridge {
  const { storage } = opts;
  return {
    platform: 'web',
    asr(): AsyncIterable<AsrEvent> {
      return failingIterable(() => new PlatformError('UNSUPPORTED', WEB_ASR_UNSUPPORTED_MESSAGE));
    },
    models: createWebModelStore(opts.modelBase),
    secrets: createWebSecretStore(opts.db),
    async share(ref: MediaRef, o = {}) {
      const src = await storage.openMedia(ref);
      const blob = src instanceof Blob ? src : await src.blob();
      const name = (blob as File).name || baseName(ref.path).replace(/^(idb|mem|fsa):/, '') || 'studio47.mp4';
      const file = new File([blob], name, { type: blob.type || mimeFromName(name) });
      const nav = globalThis.navigator as (Navigator & { canShare?: (d: ShareData) => boolean }) | undefined;
      if (nav?.share && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({ files: [file], title: o.title, text: o.text });
          return;
        } catch (e) {
          if ((e as { name?: string }).name === 'AbortError') return; // user closed the sheet
          throw new PlatformError('SHARE_FAILED', undefined, { cause: e });
        }
      }
      downloadBlob(file, name);
    },
  };
}
