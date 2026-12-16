/** Web platform: IndexedDB + OPFS storage, browser bridge. */
import type { Platform } from '../types.ts';
import { createWebBridge } from './bridge.ts';
import { createWebStorage, type WebStorageAdapter, type WebStorageOptions } from './storage.ts';

export { createWebStorage, type WebStorageAdapter, type WebStorageOptions } from './storage.ts';
export { createWebBridge, createWebSecretStore, createWebModelStore, WEB_ASR_UNSUPPORTED_MESSAGE } from './bridge.ts';
export {
  opfsRoot, opfsGetFile, opfsDelete, copyBlobToOpfs, createOpfsSink, canPickSaveFile, pickSaveFile, saveBlobAs, downloadBlob,
} from './opfs.ts';

export interface WebPlatform extends Platform { kind: 'web'; storage: WebStorageAdapter }

export async function createWebPlatform(opts: WebStorageOptions & { modelBase?: string } = {}): Promise<WebPlatform> {
  const storage = await createWebStorage(opts);
  return { kind: 'web', storage, bridge: createWebBridge({ storage, db: storage.db, modelBase: opts.modelBase }) };
}
