/** Desktop (Electron) platform: everything goes through `window.s47desktop` (see `../ipc-contract.ts`). */
import type { S47DesktopApi } from '../ipc-contract.ts';
import { PlatformError } from '../errors.ts';
import type { Platform } from '../types.ts';
import { createElectronBridge, type ElectronBridge } from './bridge.ts';
import { createElectronStorage, type ElectronStorageAdapter, type ElectronStorageOptions } from './storage.ts';

export { createElectronStorage, ipc, IPC_MAX_CHUNK, type ElectronStorageAdapter, type ElectronStorageOptions } from './storage.ts';
export {
  createElectronBridge, createElectronSecretStore, createElectronModelStore, mapDesktopAsrProgress, mapDesktopModelProgress,
  mapDesktopModelStatus, type ElectronBridge, type ElectronBridgeOptions,
} from './bridge.ts';

export interface ElectronPlatform extends Platform {
  kind: 'electron';
  storage: ElectronStorageAdapter;
  bridge: ElectronBridge;
  api: S47DesktopApi;
}

/** Build the desktop platform. `api` defaults to `window.s47desktop`. */
export function createElectronPlatform(api?: S47DesktopApi, opts: ElectronStorageOptions = {}): ElectronPlatform {
  const a = api ?? (globalThis as { s47desktop?: S47DesktopApi }).s47desktop;
  if (!a) throw new PlatformError('UNSUPPORTED', 'Desktop bridge (window.s47desktop) nahi mila.');
  if (a.contractVersion !== 1) throw new PlatformError('UNSUPPORTED', `Desktop app ka version match nahi karta (contract ${String(a.contractVersion)}). App update karo.`);
  const storage = createElectronStorage(a, opts);
  return { kind: 'electron', storage, bridge: createElectronBridge(a, { storage }), api: a };
}
