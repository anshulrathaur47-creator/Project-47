// project.*, asset.*, analysis.set and marker.* handlers.
import type { Asset, Marker, Project, ProjectDefaults } from '../model.ts';
import type { CommandPayloads } from './types.ts';
import { ASPECT_SIZES, createProject, rt } from '../project.ts';
import { type Ctx, fail, withTracks, setTrackClips, assertUnlocked } from './util.ts';

type H<K extends keyof CommandPayloads> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function deepMerge<T>(base: T, patch: unknown): T {
  if (!isObj(base) || !isObj(patch)) return (patch === undefined ? base : patch) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  return out as T;
}

export const projectCreate: H<'project.create'> = (_p, pl, ctx) => {
  const p = createProject({ name: pl.name, aspect: pl.aspect, fps: pl.fps, defaults: pl.defaults, withTracks: pl.withTracks, id: pl.id, now: ctx.now, newId: ctx.newId });
  ctx.changed.add(p.id);
  return p;
};

export const projectSetFormat: H<'project.setFormat'> = (p, pl) => {
  const aspect = pl.aspect ?? p.format.aspect;
  const size = pl.aspect ? ASPECT_SIZES[pl.aspect] : { width: p.format.width, height: p.format.height };
  const width = pl.width ?? size.width, height = pl.height ?? size.height, fps = pl.fps ?? p.format.fps;
  if (!(width > 0 && height > 0 && fps > 0)) fail('format: width, height and fps must be > 0');
  if (fps > 240) fail('format: fps too high');
  return {
    ...p, format: { width, height, fps, aspect },
    defaults: { ...p.defaults, export: { ...p.defaults.export, width, height, fps } },
  };
};

export const projectSetDefaults: H<'project.setDefaults'> = (p, pl) => {
  if (!isObj(pl.patch)) fail('setDefaults: patch must be an object');
  const defaults = deepMerge<ProjectDefaults>(p.defaults, pl.patch);
  if (pl.patch.transitionCycle) defaults.transitionCycle = [...(pl.patch.transitionCycle as string[])];
  const brand = pl.patch.handle ? { ...p.brand, handle: pl.patch.handle } : p.brand;
  return { ...p, defaults, brand };
};

export const projectSetBrand: H<'project.setBrand'> = (p, pl) => ({ ...p, brand: { ...p.brand, ...pl.patch } });
export const projectSetName: H<'project.setName'> = (p, pl) => {
  if (typeof pl.name !== 'string' || !pl.name.trim()) fail('setName: name required');
  return { ...p, name: pl.name.trim() };
};
export const projectBumpVersion: H<'project.bumpVersion'> = (p, pl) => ({ ...p, version: pl.set ?? p.version + 1 });

// ---------------------------------------------------------------- assets

const ASSET_KINDS = ['video', 'audio', 'image', 'font', 'lottie'];
export const assetAdd: H<'asset.add'> = (p, pl, ctx) => {
  const a = pl.asset;
  if (!a || !ASSET_KINDS.includes(a.kind)) fail('asset.add: asset.kind must be video|audio|image|font|lottie');
  if (!a.uri || typeof a.uri.path !== 'string') fail('asset.add: asset.uri {scheme, path} required');
  const id = a.id ?? ctx.newId();
  if (p.assets[id]) fail(`asset already exists: ${id}`);
  const asset: Asset = { ...a, id, fingerprint: a.fingerprint ?? `${a.name}:${a.duration ?? 0}` } as Asset;
  ctx.created.push(id); ctx.changed.add(id);
  return { ...p, assets: { ...p.assets, [id]: asset } };
};
export const assetRemove: H<'asset.remove'> = (p, pl, ctx) => {
  if (!p.assets[pl.id]) fail(`asset not found: ${pl.id}`);
  const assets = { ...p.assets }; delete assets[pl.id];
  const analysis = { ...p.analysis }; delete analysis[pl.id];
  ctx.changed.add(pl.id);
  let tracks = p.tracks;
  if (pl.removeClips !== false) {
    tracks = tracks.map((t) => {
      const keep = t.clips.filter((c) => !(c.type === 'media' && c.assetId === pl.id));
      if (keep.length === t.clips.length) return t;
      assertUnlocked(t);
      t.clips.forEach((c) => { if (!keep.includes(c)) ctx.changed.add(c.id); });
      return setTrackClips(t, keep);
    });
  } else if (tracks.some((t) => t.clips.some((c) => c.type === 'media' && c.assetId === pl.id))) {
    ctx.warnings.push('clips still reference the removed asset (they will render as missing media)');
  }
  const brand = p.brand.logo === pl.id ? { ...p.brand, logo: undefined } : p.brand;
  return { ...withTracks(p, tracks), assets, analysis, brand };
};
export const assetUpdate: H<'asset.update'> = (p, pl, ctx) => {
  const a = p.assets[pl.id];
  if (!a) fail(`asset not found: ${pl.id}`);
  ctx.changed.add(pl.id);
  return { ...p, assets: { ...p.assets, [pl.id]: { ...a, ...pl.patch, id: a.id } } };
};
export const analysisSet: H<'analysis.set'> = (p, pl, ctx) => {
  if (!p.assets[pl.assetId]) fail(`asset not found: ${pl.assetId}`);
  if (!isObj(pl.analysis)) fail('analysis.set: analysis must be an object');
  ctx.changed.add(pl.assetId);
  const prev = pl.replace ? {} : p.analysis[pl.assetId] ?? {};
  return { ...p, analysis: { ...p.analysis, [pl.assetId]: { ...prev, ...pl.analysis } } };
};

// ---------------------------------------------------------------- markers

const MARKER_KINDS: Marker['kind'][] = ['beat', 'downbeat', 'cut', 'note', 'chapter'];
const sortMarkers = (m: Marker[]) => [...m].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
function checkMarker(t: number, kind: string) {
  if (!(t >= 0) || !Number.isFinite(t)) fail('marker: t must be >= 0');
  if (!MARKER_KINDS.includes(kind as Marker['kind'])) fail(`marker: kind must be one of ${MARKER_KINDS.join('|')}`);
}
export const markerAdd: H<'marker.add'> = (p, pl, ctx) => {
  checkMarker(pl.t, pl.kind);
  const id = pl.id ?? ctx.newId();
  if (p.markers.some((m) => m.id === id)) fail(`marker exists: ${id}`);
  const m: Marker = { id, t: rt(pl.t), kind: pl.kind, ...(pl.label !== undefined ? { label: pl.label } : {}) };
  ctx.created.push(id); ctx.changed.add(id);
  return { ...p, markers: sortMarkers([...p.markers, m]) };
};
export const markerAddMany: H<'marker.addMany'> = (p, pl, ctx) => {
  const base = pl.replaceKind ? p.markers.filter((m) => m.kind !== pl.replaceKind) : p.markers;
  const add = pl.markers.map((m) => {
    checkMarker(m.t, m.kind);
    const id = m.id ?? ctx.newId();
    ctx.created.push(id); ctx.changed.add(id);
    return { ...m, id, t: rt(m.t) };
  });
  return { ...p, markers: sortMarkers([...base, ...add]) };
};
export const markerRemove: H<'marker.remove'> = (p, pl, ctx) => {
  const ids = new Set(pl.ids);
  const markers = p.markers.filter((m) => !ids.has(m.id));
  if (markers.length === p.markers.length) fail('marker.remove: no such marker');
  pl.ids.forEach((i) => ctx.changed.add(i));
  return { ...p, markers };
};
export const markerUpdate: H<'marker.update'> = (p, pl, ctx) => {
  const i = p.markers.findIndex((m) => m.id === pl.id);
  if (i < 0) fail(`marker not found: ${pl.id}`);
  const m = { ...p.markers[i], ...pl.patch, id: pl.id };
  checkMarker(m.t, m.kind);
  const markers = p.markers.slice(); markers[i] = { ...m, t: rt(m.t) };
  ctx.changed.add(pl.id);
  return { ...p, markers: sortMarkers(markers) };
};
