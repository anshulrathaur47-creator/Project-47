// @s47/assets: bundled fonts, SFX, music beds, brand kit, model catalog and the skill index.
// Pure data + URL helpers. No side effects on import, no React.
import type { FontLoader, ModelRef, Registries } from '@s47/core';
import fontsJson from '../fonts/fonts.json';
import sfxJson from '../sfx/manifest.json';
import musicJson from '../music/manifest.json';
import brandJson from '../brand/brand.json';
import modelsJson from '../models.catalog.json';

// ---------------------------------------------------------------- types
export interface FontEntry {
  family: string;
  /** Number for static fonts, CSS range string ("100 900") for variable fonts. */
  weight: number | string;
  style: 'normal' | 'italic' | string;
  /** Path relative to the package root, e.g. "fonts/inter-latin-wght-normal.woff2". */
  file: string;
  subsets: string[];
  license: string;
  variable?: boolean;
  unicodeRange?: string;
  bytes: number;
  source: string;
}
export type SfxCategory = 'transition' | 'impact' | 'accent' | 'riser' | 'emotion' | 'ui' | 'ambience' | 'foley' | string;
export interface SfxEntry {
  id: string; file: string; duration: number; tags: string[]; category: SfxCategory;
  loop?: boolean; license: 'CC0' | string; source: string;
}
export interface MusicBed {
  id: string; title: string; file: string; bpm: number; mood: string; duration: number;
  tags: string[]; loop: boolean; license: 'CC0' | string; source: string;
}
export interface BrandColor { name: string; hex: string; use: string }
export interface Brand {
  handle: string; handleRule: string; colors: BrandColor[];
  fonts: { devanagari: string; devanagariAlt: string[]; caption: string; captionWeight: number; ui: string; handle: string };
  watermark: { text: string; font: string; weight: number; opacity: number; position: string; marginPx: number };
  news: { name: string; tagline: string; logo: string; onlyFor: string; endCard: string; ticker: string; colors: BrandColor[]; layout: string };
}
export interface ModelCatalogEntry extends ModelRef {
  url: string; set: 'core' | 'all' | 'asr' | string; purpose: string;
}
export interface SkillEntry {
  name: string; description: string; tags: string[]; category: string; appFeature: string | null;
  license: string; source: string; docFile?: string; alias?: string; priority?: number; offlineOk?: boolean;
}
export interface FontFaceDescriptor {
  family: string; weight: string; style: string; url: string; unicodeRange?: string; file: string;
}

// ---------------------------------------------------------------- manifests
export const fonts: readonly FontEntry[] = fontsJson as FontEntry[];
export const sfx: readonly SfxEntry[] = sfxJson as SfxEntry[];
export const music: readonly MusicBed[] = musicJson as MusicBed[];
export const brand: Brand = brandJson as Brand;
export const modelsCatalog: readonly ModelCatalogEntry[] = (modelsJson as Array<Omit<ModelCatalogEntry, 'sha256'> & { sha256: string | null }>)
  .map((m) => ({ ...m, sha256: m.sha256 ?? '' }));

/** SFX ids the v1 transitions (BRIEF §1.5) and caption styles cue automatically. Stable. */
export const TRANSITION_SFX_IDS = [
  'whip-pan', 'whoosh-deep', 'boom', 'whoosh-fast', 'whoosh-soft', 'camera-shutter', 'sparkle', 'pop', 'glitch',
  'swoosh-reverse', 'ding', 'riser', 'downlifter', 'heartbeat', 'heart-break', 'typing', 'key-click', 'rain-loop', 'wind-loop',
] as const;
export type TransitionSfxId = (typeof TRANSITION_SFX_IDS)[number];

/** Byte budgets checked by the tests. */
export const BUDGETS = { fontsBytes: 6 * 1024 * 1024, sfxBytes: 3 * 1024 * 1024, musicBytes: 1.5 * 1024 * 1024 } as const;

// ---------------------------------------------------------------- URLs
let base: string | null = null;

/**
 * Optional base URL/path for all asset files (e.g. "/s47-assets/" when the web app copies this
 * package's fonts/, sfx/, music/, brand/, skills/ folders into its public dir, or "app://assets/" in Electron).
 * Without it, URLs resolve relative to this module (works with Vite's `new URL(..., import.meta.url)`).
 */
export function setAssetBase(url: string | null): void {
  base = url == null ? null : url.endsWith('/') ? url : `${url}/`;
}
export function getAssetBase(): string | null { return base; }

/** URL of a packaged file, given its path relative to the package root ("sfx/boom.ogg"). */
export function assetUrl(relPath: string): string {
  const rel = relPath.replace(/^\.?\//, '');
  if (rel === '' || rel.split(/[\\/]/).some((seg) => seg === '..')) throw new Error(`not a packaged asset path: ${relPath}`);
  if (base != null) return base + rel;
  const slash = rel.indexOf('/');
  const dir = slash < 0 ? '' : rel.slice(0, slash);
  const name = rel.slice(slash + 1);
  // Static prefixes so Vite can see and emit the files (it turns these into globs).
  switch (dir) {
    case 'fonts': return new URL(`../fonts/${name}`, import.meta.url).href;
    case 'sfx': return new URL(`../sfx/${name}`, import.meta.url).href;
    case 'music': return new URL(`../music/${name}`, import.meta.url).href;
    case 'brand': return new URL(`../brand/${name}`, import.meta.url).href;
    case 'skills':
      if (name.startsWith('docs/')) return new URL(`../skills/docs/${name.slice(5)}`, import.meta.url).href;
      return new URL(`../skills/${name}`, import.meta.url).href;
    default:
      if (rel === 'models.catalog.json') return new URL('../models.catalog.json', import.meta.url).href;
      if (rel === 'manifest.json') return new URL('../manifest.json', import.meta.url).href;
      throw new Error(`not a packaged asset path: ${relPath}`);
  }
}

// ---------------------------------------------------------------- fonts
/** One descriptor per bundled woff2 file (variable fonts carry a weight range). */
export function fontFaces(families?: readonly string[]): FontFaceDescriptor[] {
  const want = families ? new Set(families.map((f) => f.toLowerCase())) : null;
  return fonts
    .filter((f) => !want || want.has(f.family.toLowerCase()))
    .map((f) => ({ family: f.family, weight: String(f.weight), style: f.style, url: assetUrl(f.file), unicodeRange: f.unicodeRange, file: f.file }));
}

/** @font-face CSS for the given families (all when omitted). */
export function fontFaceCss(families?: readonly string[]): string {
  return fontFaces(families).map((f) =>
    `@font-face{font-family:${JSON.stringify(f.family)};font-style:${f.style};font-weight:${f.weight};font-display:block;` +
    `src:url(${JSON.stringify(f.url)}) format("woff2");${f.unicodeRange ? `unicode-range:${f.unicodeRange};` : ''}}`).join('\n');
}

export function fontFamilies(): string[] {
  return [...new Set(fonts.map((f) => f.family))].sort();
}

function weightCovers(w: number | string, wanted: number): boolean {
  if (typeof w === 'number') return w === wanted;
  const [a, b] = w.split(/\s+/).map(Number);
  return b === undefined ? a === wanted : wanted >= a && wanted <= b;
}

/** True when a bundled file covers this family + weight (+ style). */
export function hasFont(family: string, weight = 400, style = 'normal'): boolean {
  return fonts.some((f) => f.family.toLowerCase() === family.toLowerCase() && f.style === style && weightCovers(f.weight, weight));
}

interface FontFaceSetLike { add(f: unknown): void }
type FontFaceCtor = new (family: string, source: string, desc?: Record<string, string>) => { load(): Promise<unknown> };

/**
 * A core `FontLoader` backed by the FontFace API (window or worker). Faces are added to
 * `target` (default `self.fonts` / `document.fonts`). Loads every subset file of the family.
 */
export function createFontLoader(target?: FontFaceSetLike): FontLoader {
  const g = globalThis as unknown as { FontFace?: FontFaceCtor; document?: { fonts?: FontFaceSetLike }; fonts?: FontFaceSetLike };
  const set = target ?? g.document?.fonts ?? g.fonts;
  const loadedFamilies = new Set<string>();
  // One promise per woff2 file: a variable file serves every weight, so it is added to the set only once.
  const files = new Map<string, Promise<void>>();
  const loadFile = (f: FontFaceDescriptor, Ctor: FontFaceCtor, fs: FontFaceSetLike): Promise<void> => {
    let p = files.get(f.file);
    if (p) return p;
    p = (async () => {
      const face = new Ctor(f.family, `url(${JSON.stringify(f.url)}) format("woff2")`, {
        weight: f.weight, style: f.style, ...(f.unicodeRange ? { unicodeRange: f.unicodeRange } : {}), display: 'block',
      });
      await face.load();
      fs.add(face);
    })();
    files.set(f.file, p);
    // A failed load (e.g. a transient network error) must not poison later retries.
    p.catch(() => { if (files.get(f.file) === p) files.delete(f.file); });
    return p;
  };
  return {
    ensure(family, weight) {
      const Ctor = g.FontFace;
      const w = weight == null ? null : Number(weight);
      const faces = fontFaces([family]).filter((f) => w == null || Number.isNaN(w) || weightCovers(/^\d+$/.test(f.weight) ? Number(f.weight) : f.weight, w));
      if (!Ctor || !set) return Promise.reject(new Error('FontFace API is not available here'));
      if (faces.length === 0) return Promise.reject(new Error(`font not bundled: ${family}${weight != null ? ` ${weight}` : ''}`));
      return Promise.all(faces.map((f) => loadFile(f, Ctor, set))).then(() => { loadedFamilies.add(family.toLowerCase()); });
    },
    isLoaded(family) {
      return loadedFamilies.has(family.toLowerCase());
    },
  };
}

// ---------------------------------------------------------------- SFX
const sfxMap = new Map(sfx.map((s) => [s.id, s]));
export function sfxById(id: string): SfxEntry | undefined { return sfxMap.get(id); }
export function sfxUrl(id: string): string {
  const s = sfxMap.get(id);
  if (!s) throw new Error(`SFX not found: ${id}`);
  return assetUrl(s.file);
}

/** Hinglish / Devanagari / spelling variants -> canonical tag words used in the manifest. */
export const SFX_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  dhamaka: ['boom'], dhamaaka: ['boom'], dhamakaa: ['boom'], dhoom: ['boom'], blast: ['boom'], explosion: ['boom'], bass: ['boom'],
  'धमाका': ['boom'], 'धूम': ['boom'],
  woosh: ['whoosh'], wush: ['whoosh'], swish: ['whoosh'], swoosh: ['whoosh', 'swoosh'], hawa: ['whoosh', 'wind'], 'हवा': ['wind', 'whoosh'],
  transition: ['transition'], jhatka: ['whip'],
  dil: ['heart'], 'दिल': ['heart'], dhadkan: ['heartbeat'], 'धड़कन': ['heartbeat'], dard: ['heart-break', 'sad'], 'दर्द': ['heart-break'],
  toota: ['break', 'glass'], tuta: ['break'], 'टूटा': ['break'],
  baarish: ['rain'], barish: ['rain'], 'बारिश': ['rain'], toofan: ['storm', 'wind'], aandhi: ['wind'],
  chamak: ['sparkle'], 'चमक': ['sparkle'], jadoo: ['magic', 'sparkle'], jadu: ['magic', 'sparkle'], magic: ['sparkle'],
  ghanti: ['bell', 'ding'], 'घंटी': ['bell', 'ding'], tring: ['ding'],
  maar: ['punch'], mukka: ['punch'], ghoonsa: ['punch'], dhishoom: ['punch', 'boom'], fight: ['punch'],
  kadam: ['footstep'], chalna: ['footstep'], walk: ['footstep'], steps: ['footstep'],
  kaanch: ['glass'], kanch: ['glass'], 'कांच': ['glass'],
  photo: ['camera', 'shutter'], tasveer: ['camera'], 'तस्वीर': ['camera'],
  type: ['typing'], keyboard: ['typing', 'key'], likhna: ['typing'],
  galat: ['error'], wrong: ['error'], sahi: ['confirmation', 'ding'], correct: ['confirmation', 'ding'], success: ['confirmation'],
  upar: ['riser'], buildup: ['riser'], suspense: ['riser'], neeche: ['downlifter'], girna: ['downlifter', 'drop'],
  kharab: ['glitch'], gadbad: ['glitch'],
};

const tokenize = (q: string): string[] => q.toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

export interface SfxSearchOptions { limit?: number; category?: SfxCategory }
export interface SfxHit { sfx: SfxEntry; score: number }

/** Simple tokenised scoring search over ids, tags and categories (with Hinglish synonyms). Deterministic. */
export function searchSfxScored(query: string, opts: SfxSearchOptions = {}): SfxHit[] {
  const raw = tokenize(query);
  if (raw.length === 0) return [];
  const terms = raw.map((t) => ({ t, alts: [t, ...(SFX_SYNONYMS[t] ?? [])] }));
  const hits: SfxHit[] = [];
  for (const s of sfx) {
    if (opts.category && s.category !== opts.category) continue;
    const idTokens = s.id.split('-');
    let score = 0;
    let matched = 0;
    for (const { alts } of terms) {
      let best = 0;
      for (const [i, a] of alts.entries()) {
        const w = i === 0 ? 1 : 0.9; // synonyms weigh slightly less than the typed word
        let sc = 0;
        if (s.id === a) sc = 10;
        else if (idTokens.includes(a)) sc = 5;
        else if (s.tags.includes(a)) sc = 3;
        else if (s.category === a) sc = 2;
        // Prefix match ("whoo" -> whoosh) only for the typed word and only when it is most of the tag,
        // so short Hinglish words do not hit unrelated tags ("sad" must not find "sadak").
        else if (i === 0 && a.length >= 4 && [...s.tags, ...idTokens].some((t) => t.startsWith(a) && a.length * 2 >= t.length)) sc = 1.5;
        best = Math.max(best, sc * w);
      }
      if (best > 0) matched++;
      score += best;
    }
    if (matched === 0) continue;
    score *= matched / terms.length; // reward matching every word
    if (s.source.startsWith('studio-generated')) score += 0.25; // curated transition SFX first on ties
    hits.push({ sfx: s, score: Math.round(score * 1000) / 1000 });
  }
  hits.sort((a, b) => b.score - a.score || (a.sfx.id < b.sfx.id ? -1 : a.sfx.id > b.sfx.id ? 1 : 0));
  return opts.limit != null ? hits.slice(0, Math.max(0, Math.floor(opts.limit))) : hits;
}
export function searchSfx(query: string, opts: SfxSearchOptions = {}): SfxEntry[] {
  return searchSfxScored(query, opts).map((h) => h.sfx);
}

// ---------------------------------------------------------------- music
export function musicBeds(filter?: { mood?: string; minBpm?: number; maxBpm?: number }): MusicBed[] {
  return music.filter((m) => (!filter?.mood || m.mood === filter.mood || m.tags.includes(filter.mood))
    && (filter?.minBpm == null || m.bpm >= filter.minBpm) && (filter?.maxBpm == null || m.bpm <= filter.maxBpm));
}
export function musicById(id: string): MusicBed | undefined { return music.find((m) => m.id === id); }

// ---------------------------------------------------------------- models
export function modelRef(id: string): ModelCatalogEntry {
  const m = modelsCatalog.find((x) => x.id === id);
  if (!m) throw new Error(`model not in catalog: ${id}`);
  return m;
}
export function bundledModels(): ModelCatalogEntry[] { return modelsCatalog.filter((m) => m.bundled); }

// ---------------------------------------------------------------- skills (lazy: ~80 KB text + index JSON)
export async function skillsIndex(): Promise<SkillEntry[]> {
  return (await import('../skills/skills-index.json')).default as SkillEntry[];
}
/** The frozen skill list block (`name | description | tags` per line) for the Claude system prompt. */
export async function skillIndexText(): Promise<string> {
  return (await import('../skills/skill-index.txt?raw')).default;
}
export function skillDocUrl(entry: Pick<SkillEntry, 'docFile'>): string | null {
  return entry.docFile ? assetUrl(`skills/${entry.docFile}`) : null;
}

// ---------------------------------------------------------------- plugin entry
/** Assets register no registry plugins; they are consumed through the helpers above. */
export function registerAll(_reg: Registries): void {}
