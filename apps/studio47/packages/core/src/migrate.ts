// Project JSON (de)serialisation with schema migrations.
import type { Project, Track, Clip } from './model.ts';
import { HOUSE_DEFAULTS, HOUSE_BRAND, ASPECT_SIZES } from './project.ts';

/** Current project schema version. */
export const CURRENT_SCHEMA = 1 as const;

type AnyObj = Record<string, unknown>;
/**
 * Migrations keyed by the version they upgrade FROM. `0` = legacy / unversioned JSON (early
 * prototypes and hand-written fixtures) → v1. Add `1: (p) => …v2` when the schema changes.
 */
export const MIGRATIONS: Record<number, (p: AnyObj) => AnyObj> = {
  0: (p) => {
    const format = (p.format ?? {}) as AnyObj;
    const aspect = (format.aspect as keyof typeof ASPECT_SIZES) ?? '9:16';
    const size = ASPECT_SIZES[aspect] ?? ASPECT_SIZES['9:16'];
    const defaults = { ...HOUSE_DEFAULTS, ...((p.defaults ?? {}) as AnyObj) } as AnyObj;
    defaults.safeZone = { ...HOUSE_DEFAULTS.safeZone, ...((defaults.safeZone ?? {}) as AnyObj) };
    defaults.export = { ...HOUSE_DEFAULTS.export, ...((defaults.export ?? {}) as AnyObj) };
    const tracks = ((p.tracks ?? []) as AnyObj[]).map((t, i) => ({
      name: `Track ${i + 1}`, ...t,
      clips: ((t.clips ?? []) as AnyObj[]).map((c) => ({ effects: [], ...c })),
    }));
    return {
      ...p, schema: 1,
      id: p.id ?? 'legacy',
      name: p.name ?? 'Untitled',
      createdAt: p.createdAt ?? 0, updatedAt: p.updatedAt ?? 0,
      format: { width: size.width, height: size.height, fps: 30, aspect, ...format },
      defaults, assets: p.assets ?? {}, tracks, markers: p.markers ?? [], analysis: p.analysis ?? {},
      brand: { ...HOUSE_BRAND, ...((p.brand ?? {}) as AnyObj) }, version: p.version ?? 0,
    };
  },
};

export class ProjectFormatError extends Error { constructor(m: string) { super(m); this.name = 'ProjectFormatError'; } }

/** Upgrade any supported project JSON object to the current schema and normalise it. */
export function migrateProject(raw: unknown): Project {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ProjectFormatError('project must be an object');
  let p = { ...(raw as AnyObj) };
  let v = typeof p.schema === 'number' ? p.schema : 0;
  if (v > CURRENT_SCHEMA) throw new ProjectFormatError(`project schema ${v} is newer than this app (${CURRENT_SCHEMA}); please update Studio47`);
  while (v < CURRENT_SCHEMA) {
    const m = MIGRATIONS[v];
    if (!m) throw new ProjectFormatError(`no migration from schema ${v}`);
    p = m(p);
    v = p.schema as number;
  }
  const proj = p as unknown as Project;
  validateProject(proj);
  return {
    ...proj,
    tracks: proj.tracks.map((t: Track) => ({ ...t, clips: [...t.clips].sort((a: Clip, b: Clip) => a.start - b.start) })),
    markers: [...proj.markers].sort((a, b) => a.t - b.t),
  };
}

/** Throws ProjectFormatError when required structure is missing or broken. */
export function validateProject(p: Project): void {
  const bad = (m: string) => { throw new ProjectFormatError(m); };
  if (p.schema !== 1) bad('schema must be 1');
  if (typeof p.id !== 'string') bad('id missing');
  if (!p.format || !(p.format.width > 0) || !(p.format.height > 0) || !(p.format.fps > 0)) bad('format invalid');
  if (!Array.isArray(p.tracks)) bad('tracks must be an array');
  const ids = new Set<string>();
  for (const t of p.tracks) {
    if (typeof t.id !== 'string' || !Array.isArray(t.clips)) bad(`track invalid: ${String(t?.id)}`);
    if (ids.has(t.id)) bad(`duplicate id ${t.id}`);
    ids.add(t.id);
    for (const c of t.clips) {
      if (typeof c.id !== 'string' || !(c.duration > 0) || !(c.start >= 0)) bad(`clip invalid: ${String(c?.id)}`);
      if (ids.has(c.id)) bad(`duplicate id ${c.id}`);
      ids.add(c.id);
      if (!Array.isArray(c.effects)) bad(`clip ${c.id}: effects must be an array`);
    }
  }
}

/** Serialise a project to JSON (drops non-serialisable caches such as analysis peaks). */
export function serializeProject(p: Project, space?: number): string {
  return JSON.stringify(p, (k, v) => (k === 'peaks' && v instanceof Float32Array ? undefined : v), space);
}
/** Parse + migrate project JSON text. */
export function parseProject(json: string): Project {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch (e) { throw new ProjectFormatError(`invalid JSON: ${(e as Error).message}`); }
  return migrateProject(raw);
}
