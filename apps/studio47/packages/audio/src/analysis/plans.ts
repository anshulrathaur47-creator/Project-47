// Edit plans from analysis: silence cut, filler cut, beat-synced cut points, beat markers.
// Plans are pure data ([start, end] timeline ranges / cut times) plus helpers that wrap them in
// core commands, so templates, the command palette and the assistant share one code path.
import { cmd, mergeRanges, type AssetAnalysis, type Command, type Id, type MediaClip, type Sec, type Word } from '@s47/core';
import { median } from '../dsp/util.ts';
import type { AudioAnalysis } from './analyze.ts';
import { detectFillers, fillerRanges, type FillerOptions } from './fillers.ts';

/** Where an asset sits on the timeline, to map asset time → timeline time. */
export type ClipMapping = Pick<MediaClip, 'start' | 'in' | 'speed' | 'duration'> & { reverse?: boolean };

/** Map an asset-time range through a clip to timeline ranges (clipped to the clip; may be empty). */
export function mapRangeToTimeline([a, b]: [Sec, Sec], clip?: ClipMapping): [Sec, Sec] | null {
  if (!clip) return b > a ? [a, b] : null;
  const sp = clip.speed || 1;
  const end = clip.start + clip.duration;
  let ta: number, tb: number;
  if (clip.reverse) {
    const srcEnd = clip.in + clip.duration * sp;
    ta = clip.start + (srcEnd - b) / sp; tb = clip.start + (srcEnd - a) / sp;
  } else {
    ta = clip.start + (a - clip.in) / sp; tb = clip.start + (b - clip.in) / sp;
  }
  ta = Math.max(ta, clip.start); tb = Math.min(tb, end);
  return tb > ta + 1e-6 ? [ta, tb] : null;
}

export interface CutSilencesOptions {
  /** Map from asset time through this clip (default: asset time = timeline time). */
  clip?: ClipMapping;
  /** Drop cut ranges shorter than this after padding (s). Default 0.1. */
  minCut?: Sec;
  /** Also cut leading/trailing silence of the file. Default true. */
  edges?: boolean;
  /** Keep this much extra pause (s) in each cut range, split evenly (for a less "jumpy" feel). Default 0. */
  keep?: Sec;
}

type SilenceSource = Pick<AudioAnalysis, 'silences'> | Pick<AssetAnalysis, 'silences'> | [Sec, Sec][];

/**
 * Timeline ranges to delete for a silence cut. Accepts an {@link AudioAnalysis} (uses the padded,
 * zero-crossing-snapped `cutStart/cutEnd`), an `AssetAnalysis` (its `silences` are already cut
 * ranges) or raw ranges. Output is sorted, merged and non-overlapping.
 */
export function cutSilencesPlan(analysis: SilenceSource, opts: CutSilencesOptions = {}): [Sec, Sec][] {
  const list = Array.isArray(analysis) ? analysis : analysis.silences ?? [];
  const minCut = opts.minCut ?? 0.1, keep = Math.max(0, opts.keep ?? 0);
  const out: [Sec, Sec][] = [];
  for (const s of list) {
    let a: Sec, b: Sec;
    if (Array.isArray(s)) [a, b] = s;
    else {
      if (s.edge && opts.edges === false) continue;
      a = s.cutStart; b = s.cutEnd;
    }
    if (keep > 0) { a += keep / 2; b -= keep / 2; }
    if (b - a < minCut) continue;
    const m = mapRangeToTimeline([a, b], opts.clip);
    if (m && m[1] - m[0] >= minCut * (opts.clip ? 1 / (opts.clip.speed || 1) : 1) - 1e-9) out.push(m);
  }
  return mergeRanges(out);
}

/** The ripple `deleteRanges` command for a silence cut (empty array when nothing to cut). */
export function cutSilencesCommands(analysis: SilenceSource, opts: CutSilencesOptions & { trackIds?: Id[]; ripple?: boolean } = {}): Command[] {
  const ranges = cutSilencesPlan(analysis, opts);
  if (!ranges.length) return [];
  return [cmd('deleteRanges', { ranges: ranges.map(([a, b]) => [round6(a), round6(b)] as [Sec, Sec]), trackIds: opts.trackIds, ripple: opts.ripple ?? true }, 'Silence cut')];
}

/** Timeline ranges for cutting filler words (ASR words in asset time). */
export function cutFillersPlan(words: Word[], opts: FillerOptions & { clip?: ClipMapping; bridge?: Sec } = {}): [Sec, Sec][] {
  const hits = detectFillers(words, opts);
  const ranges = fillerRanges(words, hits, opts.bridge);
  return mergeRanges(ranges.map((r) => mapRangeToTimeline(r, opts.clip)).filter((r): r is [Sec, Sec] => !!r));
}

/** `deleteRanges` command for a filler cut. */
export function cutFillersCommands(words: Word[], opts: FillerOptions & { clip?: ClipMapping; bridge?: Sec; trackIds?: Id[] } = {}): Command[] {
  const ranges = cutFillersPlan(words, opts);
  if (!ranges.length) return [];
  return [cmd('deleteRanges', { ranges: ranges.map(([a, b]) => [round6(a), round6(b)] as [Sec, Sec]), trackIds: opts.trackIds, ripple: true }, 'Filler cut')];
}

const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

export interface BeatSyncClip {
  /** Longest the clip can play (its source length / speed). */
  maxDuration?: Sec;
  /** Shortest acceptable length. Default 0.25 s. */
  minDuration?: Sec;
}

export interface BeatSyncOptions {
  /** Time the first clip starts. Default 0. */
  start?: Sec;
  /** Align the `every`-beat grid so cuts land on downbeats (when given). */
  downbeats?: Sec[];
}

/**
 * Beat-synced segments: clip i plays [segments[i][0], segments[i][1]). Cuts land every `every`
 * beats; a clip that is too short for a full step ends on the latest beat it can reach. The beat
 * grid is extrapolated with the median beat interval past the last detected beat.
 */
export function beatSyncSegments(beats: Sec[], clips: number | BeatSyncClip[], every = 1, opts: BeatSyncOptions = {}): [Sec, Sec][] {
  const list: BeatSyncClip[] = typeof clips === 'number' ? Array.from({ length: Math.max(0, Math.floor(clips)) }, () => ({})) : clips;
  if (!list.length) return [];
  const sorted = [...beats].filter((b) => Number.isFinite(b)).sort((a, b) => a - b);
  if (sorted.length < 2) throw new Error('beatSyncPlan: need at least 2 beats');
  const period = median(sorted.slice(1).map((t, i) => t - sorted[i])) || 0.5;
  const start = opts.start ?? 0;
  every = Math.max(1, Math.floor(every));
  // beat at index k, extrapolated on both sides
  const beatAt = (k: number) => (k < 0 ? sorted[0] + k * period : k < sorted.length ? sorted[k] : sorted[sorted.length - 1] + (k - sorted.length + 1) * period);
  const firstIdx = (t: number) => { let k = Math.floor((t - sorted[0]) / period) - 2; while (beatAt(k) < t - 1e-6) k++; return k; };
  // phase: grid indices ≡ phase (mod every); align to the first downbeat at/after start when given
  let phase = 0;
  if (opts.downbeats?.length) {
    const d = opts.downbeats.find((x) => x >= start - 1e-6) ?? opts.downbeats[0];
    let best = 0, bd = Infinity;
    for (let k = 0; k < sorted.length; k++) { const dd = Math.abs(sorted[k] - d); if (dd < bd) { bd = dd; best = k; } }
    phase = ((best % every) + every) % every;
  }
  const segs: [Sec, Sec][] = [];
  let cur = start;
  for (let i = 0; i < list.length; i++) {
    const minD = list[i].minDuration ?? 0.25, maxD = list[i].maxDuration ?? Infinity;
    let k = firstIdx(cur + minD);
    while (((k - phase) % every + every) % every !== 0) k++;
    let end = beatAt(k);
    if (end - cur > maxD + 1e-6) {
      // too long: latest plain beat that fits, else the clip's own end
      let j = firstIdx(cur + minD);
      let fit: number | null = null;
      while (beatAt(j) - cur <= maxD + 1e-6) { fit = beatAt(j); j++; }
      end = fit ?? cur + maxD;
    }
    segs.push([cur, end]);
    cur = end;
  }
  return segs;
}

/** Cut times between consecutive clips (length = clips − 1). See {@link beatSyncSegments}. */
export function beatSyncPlan(beats: Sec[], clips: number | BeatSyncClip[], every = 1, opts: BeatSyncOptions = {}): Sec[] {
  return beatSyncSegments(beats, clips, every, opts).slice(0, -1).map(([, e]) => round6(e));
}

/** A `marker.addMany` command placing beat and downbeat markers (replacing old beat markers). */
export function beatMarkersCommands(beats: Sec[], downbeats: Sec[] = [], offset: Sec = 0): Command[] {
  const down = new Set(downbeats.map((d) => Math.round(d * 1000)));
  const markers = beats.map((b) => ({ t: round6(b + offset), kind: down.has(Math.round(b * 1000)) ? 'downbeat' as const : 'beat' as const }));
  return [
    cmd('marker.addMany', { markers: markers.filter((m) => m.kind === 'beat'), replaceKind: 'beat' }, 'Beat markers'),
    cmd('marker.addMany', { markers: markers.filter((m) => m.kind === 'downbeat'), replaceKind: 'downbeat' }, 'Downbeat markers'),
  ];
}
