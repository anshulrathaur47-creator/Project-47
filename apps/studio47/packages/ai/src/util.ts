// Small helpers shared by the AI tools.
import type { AiCtx, Asset, Id, MediaRef, Project } from '@s47/core';

/** Throw a DOMException-style AbortError if the signal is aborted. */
export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const e = new Error('AI tool cancelled'); e.name = 'AbortError'; throw e;
  }
}

/** Map a progress callback onto the sub-range [a, b] of the overall 0..1 progress. */
export function subProgress(onProgress: (p: number) => void, a: number, b: number): (p: number) => void {
  let last = -1;
  return (p: number) => {
    const v = a + (b - a) * Math.min(1, Math.max(0, Number.isFinite(p) ? p : 0));
    if (v > last) { last = v; onProgress(v); }
  };
}

/** Resolve the asset an AiInput refers to (by id), if any. */
export function inputAsset(project: Project, assetId?: Id): Asset | undefined {
  return assetId ? project.assets[assetId] : undefined;
}

/** MediaRef from an AiInput: explicit `ref`, else the asset's uri. */
export function inputRef(project: Project, input: { assetId?: Id; ref?: MediaRef }): MediaRef {
  const ref = input.ref ?? inputAsset(project, input.assetId)?.uri;
  if (!ref) throw new Error('AI tool needs input.assetId (of a project asset) or input.ref');
  return ref;
}

/** Read a typed option with a fallback. */
export function opt<T>(o: Record<string, unknown> | undefined, key: string, fallback: T): T {
  const v = o?.[key];
  return (v === undefined || v === null ? fallback : v) as T;
}

/** Tiny id generator for created clips when no `newId` is injected (deterministic per seed text). */
export function makeIdGen(seed: string): () => Id {
  let n = 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const base = (h >>> 0).toString(36).padStart(6, '0').slice(-6);
  return () => `ai${base}${(n++).toString(36)}`.slice(0, 12);
}

export const ALL_PLATFORMS: ('android' | 'windows' | 'web')[] = ['android', 'windows', 'web'];
export type { AiCtx };
