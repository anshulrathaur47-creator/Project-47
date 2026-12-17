// TransitionPlanner: picks a transition for every cut so the same move never plays twice in a row,
// honours a per-template `maxKinds`, snaps cuts onto nearby beats and turns the plan into core commands.
import type { Clip, Id, Project, Sec, S47Command, TransitionInstance } from '@s47/core';
import { createRandom, hashCombine, hashString } from '@s47/core';
import { getTransition, TR_CYCLE } from './plugins.ts';

/** Fallback length for transition ids that are not built in. */
export const FALLBACK_DURATION: Sec = 0.45;
/** Shortest transition the planner will emit (one frame at 30 fps). */
export const MIN_DURATION: Sec = 1 / 30;

export interface SnapOptions {
  /** Max distance (s) a cut may move to reach a beat. Default 0.12. */
  tolerance?: Sec;
  /** Downbeats win over plain beats when both are within tolerance. Default true. */
  preferDownbeats?: boolean;
}

export interface PlanOptions {
  /** Transition ids to cycle through (default `TR_CYCLE`, i.e. the project's `defaults.transitionCycle`). Duplicates are ignored. */
  cycle?: readonly string[];
  /** Use at most this many distinct kinds (a template's "max 2 transition types"). Default: all of `cycle`. */
  maxKinds?: number;
  /**
   * Cuts closer than this (s) to the previous planned cut get no transition (hard cut). Snapping never
   * brings two cuts closer than this either. Default 0 (every cut gets one).
   */
  minGap?: Sec;
  /** Seed: picks which kinds are used (rotates the cycle) and drives 'shuffle' order and per-instance pattern seeds. */
  seed?: number | string;
  /** 'cycle' (default): strict cycle order, like the user's TR_CYCLE engines. 'shuffle': seeded, least-recently-used first. */
  order?: 'cycle' | 'shuffle';
  /** Snap cuts to the nearest beat within tolerance. `true` = defaults. Default: true when beats are given. */
  snapToBeats?: boolean | SnapOptions;
  /** Downbeats (subset of beats) for `preferDownbeats`. */
  downbeats?: readonly Sec[];
  /** Override lengths: one number for all, or per transition id. Default: each plugin's `defaultDuration`. */
  durations?: Sec | Readonly<Record<string, Sec>>;
  /** Multiply every length (e.g. 0.8 for a faster template). Default 1. */
  durationScale?: number;
  /** End of the timeline, so the last transition fits before it. */
  timelineEnd?: Sec;
  /** Extra params per transition id (merged over the planner's own direction/seed choices). */
  params?: Readonly<Record<string, Record<string, unknown>>>;
  /** SFX mode for every instance. Default 'auto'. */
  sfx?: TransitionInstance['sfx'];
}

/** What happened to one input cut. */
export interface PlannedCut {
  /** Index into the caller's `cutTimes` (items themselves are in time order). */
  index: number;
  /** Cut time after snapping. */
  t: Sec;
  /** Input cut time. */
  original: Sec;
  /** The beat it snapped to, if any. */
  beat?: Sec;
  /** The transition, or null for a hard cut (closer than `minGap`, a duplicate time, or at/after `timelineEnd`). */
  instance: TransitionInstance | null;
}

/**
 * The planned transitions (one per cut that got a transition; with the default `minGap: 0` that is one per
 * input cut, in input order) plus the adjusted cut times. It is a plain array of `TransitionInstance`, so it
 * fits `TemplateApi.planTransitions`; the extra fields are not serialised by JSON.stringify.
 */
export type TransitionPlan = TransitionInstance[] & {
  /** Adjusted times of the cuts that got a transition, aligned with the array elements. */
  cuts: Sec[];
  /** Adjusted times of all valid input cuts in time order, aligned with `items` (use `items[k].index` to map back). */
  allCuts: Sec[];
  /** One entry per input cut. */
  items: PlannedCut[];
  /** The distinct kinds this plan may use, in cycle order. */
  kinds: string[];
  warnings: string[];
};

function durationFor(id: string, opts: PlanOptions): Sec {
  const d = opts.durations;
  let base = typeof d === 'number' ? d : d && typeof d[id] === 'number' ? d[id] : getTransition(id)?.defaultDuration ?? FALLBACK_DURATION;
  if (!(base > 0)) base = getTransition(id)?.defaultDuration ?? FALLBACK_DURATION;
  return base * (opts.durationScale && opts.durationScale > 0 ? opts.durationScale : 1);
}

/** Index of the value in sorted `xs` nearest to `t` (-1 for empty). */
function nearest(xs: readonly Sec[], t: Sec): number {
  if (!xs.length) return -1;
  let lo = 0, hi = xs.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid] < t) lo = mid + 1; else hi = mid; }
  if (lo > 0 && Math.abs(xs[lo - 1] - t) <= Math.abs(xs[lo] - t)) return lo - 1;
  return lo;
}

/**
 * Snap sorted cut times onto beats. A cut moves to the nearest beat (or downbeat, preferred) within
 * `tolerance`, but never past its neighbours and never closer than `minSpacing` to them.
 * Returns the adjusted times and the beat each cut landed on (undefined when it stayed).
 */
export function snapCuts(cuts: readonly Sec[], beats: readonly Sec[], opts: SnapOptions & { downbeats?: readonly Sec[]; minSpacing?: Sec } = {}): { cuts: Sec[]; beats: (Sec | undefined)[] } {
  const tol = opts.tolerance ?? 0.12;
  const spacing = Math.max(opts.minSpacing ?? 0, 1e-3);
  const bs = [...beats].filter(Number.isFinite).sort((a, b) => a - b);
  const ds = [...(opts.downbeats ?? [])].filter(Number.isFinite).sort((a, b) => a - b);
  const preferDown = opts.preferDownbeats ?? true;
  const out: Sec[] = [];
  const hit: (Sec | undefined)[] = [];
  for (let i = 0; i < cuts.length; i++) {
    const t = cuts[i];
    const lo = (i > 0 ? out[i - 1] : 0) + (i > 0 ? spacing : 0);
    const hi = i + 1 < cuts.length ? cuts[i + 1] - spacing : Infinity;
    const candidates: Sec[] = [];
    const pick = (xs: Sec[]) => { const k = nearest(xs, t); if (k >= 0 && Math.abs(xs[k] - t) <= tol + 1e-9 && xs[k] >= lo && xs[k] <= hi) candidates.push(xs[k]); };
    if (preferDown) pick(ds);
    if (!candidates.length) pick(bs);
    if (!preferDown) pick(ds);
    const best = candidates.sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
    out.push(best ?? t);
    hit.push(best);
  }
  return { cuts: out, beats: hit };
}

/** The distinct kinds a plan uses: the (seed-rotated) cycle cut to `maxKinds`. */
export function planKinds(opts: Pick<PlanOptions, 'cycle' | 'maxKinds' | 'seed'> = {}): string[] {
  let cycle = [...new Set((opts.cycle ?? TR_CYCLE).filter((s) => typeof s === 'string' && s.length > 0))];
  if (!cycle.length) cycle = [...TR_CYCLE];
  if (opts.seed !== undefined) {
    const r = hashString(String(opts.seed)) % cycle.length;
    cycle = [...cycle.slice(r), ...cycle.slice(0, r)];
  }
  const k = opts.maxKinds === undefined ? cycle.length : Math.max(1, Math.min(cycle.length, Math.floor(opts.maxKinds)));
  return cycle.slice(0, k);
}

/**
 * Plan transitions for `cutTimes` (timeline seconds; unsorted input is sorted, non-finite and negative
 * values are dropped). See {@link PlanOptions}. Guarantees, for ≥ 2 available kinds: no id repeats on
 * consecutive planned cuts, at most `maxKinds` distinct ids, durations that fit between neighbouring
 * cuts (windows never overlap), and identical output for identical input + seed.
 */
export function planTransitions(cutTimes: readonly Sec[], beats: readonly Sec[] = [], opts: PlanOptions = {}): TransitionPlan {
  const warnings: string[] = [];
  const minGap = Math.max(0, opts.minGap ?? 0);
  // keep each cut's index in the caller's array (items[].index), then sort by time (stable)
  const valid = cutTimes.map((t, index) => ({ t, index })).filter((c) => Number.isFinite(c.t) && c.t >= 0);
  if (valid.length !== cutTimes.length) warnings.push('negative or invalid cut times were ignored');
  valid.sort((a, b) => a.t - b.t || a.index - b.index);
  const sorted = valid.map((c) => c.t);

  const snapOpt = opts.snapToBeats ?? beats.length > 0;
  const snapped = snapOpt && beats.length
    ? snapCuts(sorted, beats, { ...(typeof snapOpt === 'object' ? snapOpt : {}), downbeats: opts.downbeats, minSpacing: minGap })
    : { cuts: [...sorted], beats: sorted.map(() => undefined) };
  const cuts = snapped.cuts;
  const end = opts.timelineEnd !== undefined && Number.isFinite(opts.timelineEnd) ? opts.timelineEnd : Infinity;
  const SAME = 1e-6;
  // distinct neighbour cut times (duplicates collapse), used to fit lengths so windows never overlap
  const prevDistinct = (i: number): Sec => { for (let j = i - 1; j >= 0; j--) if (cuts[i] - cuts[j] > SAME) return cuts[j]; return 0; };
  const nextDistinct = (i: number): Sec => { for (let j = i + 1; j < cuts.length; j++) if (cuts[j] - cuts[i] > SAME) return cuts[j]; return end; };

  const kinds = planKinds(opts);
  if (kinds.length < 2) warnings.push(`only one transition kind (${kinds[0]}): it repeats on every cut`);
  const rnd = createRandom(opts.seed ?? 0);
  const lastUsed = new Map<string, number>(kinds.map((k, i) => [k, -kinds.length + i]));
  const useCount = new Map<string, number>();

  const items: PlannedCut[] = [];
  let prevId: string | undefined;
  let prevT = -Infinity;
  let n = 0;
  for (let i = 0; i < cuts.length; i++) {
    const t = cuts[i];
    const item: PlannedCut = { index: valid[i].index, t, original: sorted[i], instance: null, ...(snapped.beats[i] !== undefined ? { beat: snapped.beats[i] } : {}) };
    items.push(item);
    if (i > 0 && t - cuts[i - 1] <= SAME) { warnings.push(`cut ${valid[i].index} at ${t.toFixed(3)}s: duplicate cut time, ignored`); continue; }
    if (t >= end - MIN_DURATION / 2) { warnings.push(`cut ${valid[i].index} at ${t.toFixed(3)}s: at or past the timeline end, no transition`); continue; }
    if (minGap > 0 && t - prevT < minGap - 1e-9) continue;

    // choose the kind
    let id: string;
    if ((opts.order ?? 'cycle') === 'cycle' || kinds.length < 2) {
      id = kinds[n % kinds.length];
      if (id === prevId && kinds.length > 1) id = kinds[(n + 1) % kinds.length];
    } else {
      const pool = kinds.filter((k) => k !== prevId).sort((a, b) => (lastUsed.get(a)! - lastUsed.get(b)!));
      const half = pool.slice(0, Math.max(1, Math.ceil(pool.length / 2)));
      id = half[Math.floor(rnd() * half.length) % half.length];
    }
    lastUsed.set(id, n);

    // length: fit between neighbours so windows (cut ± d/2) never overlap
    const room = Math.min(t - prevDistinct(i), nextDistinct(i) - t);
    let d = durationFor(id, opts);
    if (d > room) {
      d = Math.max(MIN_DURATION, Math.floor(room * 0.98 * 1000) / 1000);
      warnings.push(`cut ${valid[i].index} at ${t.toFixed(3)}s: ${id} shortened to ${d.toFixed(3)}s to fit`);
    }

    // params: alternate direction-like params, per-instance pattern seed, user overrides
    const def = getTransition(id);
    const params: Record<string, unknown> = {};
    const c = useCount.get(id) ?? 0;
    useCount.set(id, c + 1);
    if (def?.alternate) params[def.alternate.param] = def.alternate.values[c % def.alternate.values.length];
    if (def?.seeded && opts.seed !== undefined) params.seed = hashCombine(String(opts.seed), i) % 1000;
    Object.assign(params, opts.params?.[id] ?? {});

    item.instance = { transitionId: id, duration: Math.round(d * 1000) / 1000, params, sfx: opts.sfx ?? 'auto' };
    prevId = id;
    prevT = t;
    n++;
  }

  const planned = items.filter((it) => it.instance);
  const plan = planned.map((it) => it.instance!) as TransitionPlan;
  Object.defineProperties(plan, {
    cuts: { value: planned.map((it) => it.t), enumerable: false },
    allCuts: { value: cuts, enumerable: false },
    items: { value: items, enumerable: false },
    kinds: { value: kinds, enumerable: false },
    warnings: { value: warnings, enumerable: false },
  });
  return plan;
}

export interface ApplyOptions {
  /** Track whose cuts get the transitions. Default: the first magnetic video track, else the first video track. */
  trackId?: Id;
  /** Move snapped cuts with a roll edit (clip.trim mode 'roll') before setting the transition. Default true. */
  roll?: boolean;
  /** Max distance (s) between a planned cut and a clip start to count as the same cut. Default half a frame. */
  tolerance?: Sec;
}

/** Commands plus anything that could not be applied. */
export interface ApplyResult { commands: S47Command[]; warnings: string[] }

/**
 * Turn a plan into core commands (never mutates `project`): for each planned cut, find the clip on the
 * target track that starts there (the INCOMING clip), roll the cut onto its beat when it was snapped, then
 * `transition.set` on that clip. Cuts with no clip starting there are reported in `warnings`.
 */
export function applyTransitionPlanDetailed(project: Project, plan: TransitionPlan | readonly PlannedCut[], opts: ApplyOptions = {}): ApplyResult {
  const warnings: string[] = [];
  const commands: S47Command[] = [];
  const track = opts.trackId
    ? project.tracks.find((t) => t.id === opts.trackId)
    : project.tracks.find((t) => t.kind === 'video' && t.magnetic) ?? project.tracks.find((t) => t.kind === 'video');
  if (!track) return { commands, warnings: ['no video track to put transitions on'] };
  const tol = opts.tolerance ?? 0.5 / (project.format.fps || 30);
  const items: readonly PlannedCut[] = Array.isArray((plan as TransitionPlan).items) ? (plan as TransitionPlan).items : (plan as readonly PlannedCut[]);
  const clips = [...track.clips].sort((a, b) => a.start - b.start);
  const at = (t: Sec): Clip | undefined => clips.find((c) => Math.abs(c.start - t) <= tol);
  for (const it of items) {
    if (!it.instance) continue;
    const clip = at(it.original) ?? at(it.t);
    if (!clip) { warnings.push(`no clip starts at ${it.original.toFixed(3)}s on track ${track.name}`); continue; }
    if ((opts.roll ?? true) && Math.abs(clip.start - it.t) > tol) {
      const touching = clips.some((c) => c.id !== clip.id && Math.abs(c.start + c.duration - clip.start) < 1e-4);
      if (touching) commands.push({ type: 'clip.trim', label: 'Cut beat pe shift', payload: { id: clip.id, edge: 'in', to: it.t, mode: 'roll' } });
      else warnings.push(`cut at ${clip.start.toFixed(3)}s has no touching clip before it: not moved to the beat`);
    }
    commands.push({ type: 'transition.set', label: 'Transition lagaya', payload: { clipId: clip.id, transition: { ...it.instance, params: { ...it.instance.params } } } });
  }
  return { commands, warnings };
}

/** {@link applyTransitionPlanDetailed} returning only the commands (dispatch them as one batch). */
export function applyTransitionPlan(project: Project, plan: TransitionPlan | readonly PlannedCut[], opts: ApplyOptions = {}): S47Command[] {
  return applyTransitionPlanDetailed(project, plan, opts).commands;
}

/** Cut times of a track (starts of every clip that touches the clip before it), for planning an existing edit. */
export function trackCuts(project: Project, trackId?: Id): Sec[] {
  const track = trackId ? project.tracks.find((t) => t.id === trackId) : project.tracks.find((t) => t.kind === 'video' && t.magnetic) ?? project.tracks.find((t) => t.kind === 'video');
  if (!track) return [];
  const clips = [...track.clips].sort((a, b) => a.start - b.start);
  const out: Sec[] = [];
  for (let i = 1; i < clips.length; i++) if (Math.abs(clips[i - 1].start + clips[i - 1].duration - clips[i].start) < 1e-4) out.push(clips[i].start);
  return out;
}
