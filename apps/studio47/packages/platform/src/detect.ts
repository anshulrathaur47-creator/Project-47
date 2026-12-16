/**
 * Pick the platform at runtime:
 * 1. Electron when the preload exposed `window.s47desktop`;
 * 2. Capacitor when `Capacitor.isNativePlatform()` (the Android APK);
 * 3. otherwise the web adapter (IndexedDB + OPFS).
 * Adapters are loaded with dynamic `import()` so each build only pulls in what it uses.
 */
import type { Platform, PlatformKind } from './types.ts';
import type { S47DesktopApi } from './ipc-contract.ts';

export interface DetectEnv {
  /** Defaults to `globalThis.s47desktop`. */
  s47desktop?: S47DesktopApi;
  /** Defaults to `Capacitor.isNativePlatform()` from `@capacitor/core`. */
  isNativePlatform?: () => boolean;
}

/** Which adapter `createPlatform()` would choose. */
export async function detectPlatformKind(env: DetectEnv = {}): Promise<PlatformKind> {
  const desktop = env.s47desktop ?? (globalThis as { s47desktop?: S47DesktopApi }).s47desktop;
  if (desktop && typeof desktop === 'object' && desktop.fs && desktop.export) return 'electron';
  let isNative = env.isNativePlatform;
  if (!isNative) {
    const g = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (g?.isNativePlatform) isNative = () => g.isNativePlatform!();
    else {
      try {
        const { Capacitor } = await import('@capacitor/core');
        isNative = () => Capacitor.isNativePlatform();
      } catch { isNative = () => false; }
    }
  }
  try { if (isNative()) return 'capacitor'; } catch { /* not native */ }
  return 'web';
}

export interface CreatePlatformOptions extends DetectEnv {
  /** Force a platform (tests, "open in browser mode"). */
  force?: PlatformKind;
  /** Web only: IndexedDB name. */
  dbName?: string;
}

/** Create the platform for the current runtime. */
export async function createPlatform(opts: CreatePlatformOptions = {}): Promise<Platform> {
  const kind = opts.force ?? (await detectPlatformKind(opts));
  switch (kind) {
    case 'electron': {
      const { createElectronPlatform } = await import('./electron/index.ts');
      return createElectronPlatform(opts.s47desktop);
    }
    case 'capacitor': {
      const { createCapacitorPlatform } = await import('./capacitor/index.ts');
      return createCapacitorPlatform();
    }
    default: {
      const { createWebPlatform } = await import('./web/index.ts');
      return createWebPlatform({ dbName: opts.dbName });
    }
  }
}
