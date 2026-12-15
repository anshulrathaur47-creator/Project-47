// Library search: the @s47/assets tokenised SFX search (Hinglish synonyms included) extended with
// category filters, synth-only sounds and music beds by mood / BPM.
import { searchSfxScored, SFX_SYNONYMS } from '@s47/assets';
import { librarySounds, type LibrarySound } from './manifest.ts';

export interface LibrarySearchOptions {
  /** 'sfx' (default), 'music' or 'all'. */
  kind?: 'sfx' | 'music' | 'all';
  /** Only these categories (e.g. ['transition', 'impact']). */
  categories?: string[];
  /** Include synth-only sounds. Default true. */
  synth?: boolean;
  /** Music: prefer beds near this tempo (also matches half/double time). */
  bpm?: number;
  /** Music: mood filter ('sad' | 'chill' | 'upbeat' or a tag such as 'masti'). */
  mood?: string;
  limit?: number;
}

export interface LibraryHit { sound: LibrarySound; score: number }

const tokenize = (q: string): string[] => q.toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

function scoreSound(s: LibrarySound, terms: { t: string; alts: string[] }[]): number {
  if (!terms.length) return 0.01; // empty query: list everything (filters still apply)
  const idTokens = s.id.split('-');
  let score = 0, matched = 0;
  for (const { alts } of terms) {
    let best = 0;
    alts.forEach((a, i) => {
      const w = i === 0 ? 1 : 0.9;
      let sc = 0;
      if (s.id === a) sc = 10;
      else if (idTokens.includes(a)) sc = 5;
      else if (s.tags.includes(a)) sc = 3;
      else if (s.category === a || s.mood === a) sc = 2;
      else if (i === 0 && a.length >= 4 && [...s.tags, ...idTokens].some((t) => t.startsWith(a) && a.length * 2 >= t.length)) sc = 1.5;
      best = Math.max(best, sc * w);
    });
    if (best > 0) matched++;
    score += best;
  }
  return matched ? (score * matched) / terms.length : 0;
}

/** Tempo closeness 0..1, octave-aware (a 60 BPM bed fits a 120 BPM cut). */
function bpmFit(bed: number, want: number): number {
  const r = Math.abs(Math.log2(bed / want));
  const oct = Math.min(r, Math.abs(r - 1));
  return Math.exp(-((oct / 0.08) ** 2));
}

/**
 * Search bundled SFX, synth SFX and music beds. Bundled SFX scores come from @s47/assets'
 * `searchSfxScored` so results match the asset bin exactly; synth-only sounds and music use the
 * same scoring rules. Deterministic order (score, then id).
 */
export function searchLibrary(query: string, opts: LibrarySearchOptions = {}): LibraryHit[] {
  const kind = opts.kind ?? 'sfx';
  const cats = opts.categories?.length ? new Set(opts.categories) : null;
  const raw = tokenize(query);
  const terms = raw.map((t) => ({ t, alts: [t, ...(SFX_SYNONYMS[t] ?? [])] }));
  const hits: LibraryHit[] = [];
  const bundledScores = new Map<string, number>();
  if (raw.length) for (const h of searchSfxScored(query)) bundledScores.set(h.sfx.id, h.score);
  for (const s of librarySounds()) {
    if (kind !== 'all' && s.kind !== kind) continue;
    if (cats && !cats.has(s.category)) continue;
    if (s.source === 'synth' && opts.synth === false) continue;
    if (s.kind === 'music' && opts.mood && s.mood !== opts.mood && !s.tags.includes(opts.mood)) continue;
    let score = s.kind === 'sfx' && s.source === 'bundled' && raw.length ? bundledScores.get(s.id) ?? 0 : scoreSound(s, terms);
    if (score <= 0) continue;
    if (s.kind === 'music' && opts.bpm && s.bpm) score += 5 * bpmFit(s.bpm, opts.bpm);
    hits.push({ sound: s, score: Math.round(score * 1000) / 1000 });
  }
  hits.sort((a, b) => b.score - a.score || (a.sound.ref < b.sound.ref ? -1 : a.sound.ref > b.sound.ref ? 1 : 0));
  return opts.limit != null ? hits.slice(0, Math.max(0, Math.floor(opts.limit))) : hits;
}

/** Sounds only (see {@link searchLibrary}). */
export function searchSounds(query: string, opts: LibrarySearchOptions = {}): LibrarySound[] {
  return searchLibrary(query, opts).map((h) => h.sound);
}

/** Best bundled music bed for a mood and/or tempo (falls back to any bed). */
export function pickMusicBed(opts: { mood?: string; bpm?: number } = {}): LibrarySound | undefined {
  const beds = librarySounds().filter((s) => s.kind === 'music');
  let best: LibrarySound | undefined, bestScore = -Infinity;
  for (const b of beds) {
    let sc = 0;
    if (opts.mood && (b.mood === opts.mood || b.tags.includes(opts.mood))) sc += 10;
    if (opts.bpm && b.bpm) sc += 5 * bpmFit(b.bpm, opts.bpm);
    if (sc > bestScore || (sc === bestScore && best && b.ref < best.ref)) { best = b; bestScore = sc; }
  }
  return best;
}
