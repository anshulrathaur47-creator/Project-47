/** Android (Capacitor) platform: Filesystem + the S47Files and Sherpa plugins (see `../capacitor-plugins.ts`). */
import type { Platform } from '../types.ts';
import { createCapacitorBridge, type CapacitorBridge } from './bridge.ts';
import { defaultCapacitorDeps, type CapacitorDeps } from './deps.ts';
import { createCapacitorStorage, type CapacitorStorageAdapter } from './fs.ts';

export { createCapacitorStorage, TEXT_CHUNK, type CapacitorStorageAdapter } from './fs.ts';
export {
  createCapacitorBridge, createCapacitorSecretStore, createCapacitorModelStore, mapSherpaStatus, mapSherpaModelProgress,
  mapSherpaAsrProgress, ASR_MODEL_NAME, type CapacitorBridge,
} from './bridge.ts';
export { defaultCapacitorDeps, fsError, type CapacitorDeps, type FsApi } from './deps.ts';
export { createPluginSink, writeBlobToAppFile, uniqueAppPath, BRIDGE_CHUNK } from './appfile.ts';

export interface CapacitorPlatform extends Platform {
  kind: 'capacitor';
  storage: CapacitorStorageAdapter;
  bridge: CapacitorBridge;
}

/** Build the Android platform. Pass `deps` to override plugins (tests, mirrors). */
export function createCapacitorPlatform(deps: Partial<CapacitorDeps> = {}): CapacitorPlatform {
  const d: CapacitorDeps = { ...defaultCapacitorDeps(), ...deps };
  const storage = createCapacitorStorage(d);
  return { kind: 'capacitor', storage, bridge: createCapacitorBridge(d, storage) };
}
