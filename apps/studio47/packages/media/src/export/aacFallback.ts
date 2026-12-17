/**
 * AAC fallback: `@mediabunny/aac-encoder` (MPL-2.0, WASM) registered as a mediabunny custom encoder
 * when the platform has no native AAC encoder (Chromium on Linux, some Android WebViews).
 * Registration is global and idempotent here.
 */
import { registerAacEncoder } from '@mediabunny/aac-encoder';

let registered = false;
/** Register the WASM AAC encoder once. Returns true if this call registered it. */
export function ensureWasmAac(): boolean {
  if (registered) return false;
  registerAacEncoder();
  registered = true;
  return true;
}
/** Whether the WASM AAC encoder has been registered in this realm. */
export function isWasmAacRegistered(): boolean { return registered; }
