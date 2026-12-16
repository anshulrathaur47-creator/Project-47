import { describe, expect, it } from 'vitest';
import { applyCommands, createEditorStore, createProject, sequentialIds, evaluate, type Command, type Project, type MediaClip } from '@s47/core';
import { planTransitions, planKinds, snapCuts, applyTransitionPlan, applyTransitionPlanDetailed, trackCuts, TR_CYCLE, TRANSITION_IDS, MIN_DURATION } from '../src/index.ts';

/** 50 cuts with uneven spacing (0.6..1.6 s), deterministic. */
function cuts50(): number[] {
  const out: number[] = []; let t = 0.8;
  for (let i = 0; i < 50; i++) { out.push(Math.round(t * 1000) / 1000); t += 0.6 + ((i * 37) % 11) / 10; }
  return out;
}
const beatsAt = (bpm: number, until: number) => { const out: number[] = []; for (let t = 0; t < until; t += 60 / bpm) out.push(Math.round(t * 1e4) / 1e4); return out; };

function noConsecutiveRepeat(ids: string[]) { for (let i = 1; i < ids.length; i++) expect(ids[i], `cut ${i}`).not.toBe(ids[i - 1]); }

describe('planTransitions', () => {
  const cuts = cuts50();

  it('never repeats an id on consecutive cuts over 50 cuts (cycle + shuffle, many seeds)', () => {
    for (const order of ['cycle', 'shuffle'] as const) for (let seed = 0; seed < 20; seed++) {
      const plan = planTransitions(cuts, [], { order, seed });
      expect(plan).toHaveLength(50);
      noConsecutiveRepeat(plan.map((p) => p.transitionId));
    }
  });

  it('honours maxKinds = 2 (exactly 2 kinds, alternating)', () => {
    for (const order of ['cycle', 'shuffle'] as const) for (let seed = 0; seed < 20; seed++) {
      const plan = planTransitions(cuts, [], { order, seed, maxKinds: 2 });
      const kinds = new Set(plan.map((p) => p.transitionId));
      expect(kinds.size).toBe(2);
      noConsecutiveRepeat(plan.map((p) => p.transitionId));
    }
  });

  it('honours every maxKinds from 1 to the cycle length', () => {
    for (let k = 1; k <= TR_CYCLE.length; k++) {
      const plan = planTransitions(cuts, [], { maxKinds: k, seed: 'x' });
      expect(new Set(plan.map((p) => p.transitionId)).size).toBe(k);
      if (k === 1) expect(plan.warnings.join()).toMatch(/only one/);
    }
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const a = planTransitions(cuts, beatsAt(120, 80), { order: 'shuffle', seed: 'reel-7' });
    const b = planTransitions(cuts, beatsAt(120, 80), { order: 'shuffle', seed: 'reel-7' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.allCuts).toEqual(b.allCuts);
    const seqs = new Set(Array.from({ length: 8 }, (_, s) => planTransitions(cuts, [], { order: 'shuffle', seed: s }).map((p) => p.transitionId).join()));
    expect(seqs.size).toBeGreaterThan(1);
  });

  it('cycle order follows the cycle (TR_CYCLE by default) and the seed rotates it', () => {
    const plan = planTransitions(cuts.slice(0, 8), []);
    expect(plan.map((p) => p.transitionId)).toEqual([...TR_CYCLE]);
    expect(planKinds({ seed: 3 })).toHaveLength(TR_CYCLE.length);
    const custom = planTransitions([1, 2, 3, 4], [], { cycle: ['crossfade', 'dip-black', 'crossfade'] });
    expect(custom.map((p) => p.transitionId)).toEqual(['crossfade', 'dip-black', 'crossfade', 'dip-black']);
  });

  it('every cycle id is a built-in transition', () => { for (const id of TR_CYCLE) expect(TRANSITION_IDS).toContain(id); });

  it('alternates direction params so repeats still differ', () => {
    const plan = planTransitions([1, 2, 3, 4, 5, 6], [], { cycle: ['whip', 'flash-white'] });
    const whips = plan.filter((p) => p.transitionId === 'whip').map((p) => p.params.direction);
    expect(whips).toEqual(['left', 'right', 'left']);
  });

  it('gives seeded transitions a per-instance seed and merges user params', () => {
    const plan = planTransitions([1, 2, 3, 4], [], { cycle: ['glitch', 'crossfade'], seed: 9, params: { glitch: { intensity: 1.5 } } });
    const g = plan.filter((p) => p.transitionId === 'glitch');
    expect(g[0].params.intensity).toBe(1.5);
    expect(typeof g[0].params.seed).toBe('number');
    expect(g[0].params.seed).not.toBe(g[1].params.seed);
  });

  it('uses default durations, overrides and scale', () => {
    const plan = planTransitions([2, 4], [], { cycle: ['whip', 'zoom-through'] });
    expect(plan.map((p) => p.duration)).toEqual([0.42, 0.55]);
    expect(planTransitions([2, 4], [], { cycle: ['whip', 'zoom-through'], durations: 0.3 }).map((p) => p.duration)).toEqual([0.3, 0.3]);
    expect(planTransitions([2, 4], [], { cycle: ['whip', 'zoom-through'], durations: { whip: 0.2 } }).map((p) => p.duration)).toEqual([0.2, 0.55]);
    expect(planTransitions([2], [], { cycle: ['whip'], durationScale: 0.5 })[0].duration).toBeCloseTo(0.21, 6);
  });

  it('shortens transitions so windows never overlap', () => {
    const tight = [1, 1.2, 1.35, 3];
    const plan = planTransitions(tight, [], { cycle: ['zoom-through', 'cube-flip'], timelineEnd: 3.1 });
    const c = plan.cuts;
    for (let i = 0; i < plan.length; i++) {
      expect(plan[i].duration).toBeGreaterThanOrEqual(MIN_DURATION);
      if (i > 0) expect(c[i] - plan[i].duration / 2).toBeGreaterThanOrEqual(c[i - 1] + plan[i - 1].duration / 2 - 1e-9);
    }
    expect(plan[3].duration).toBeLessThanOrEqual(0.2);
    expect(plan.warnings.length).toBeGreaterThan(0);
  });

  it('minGap turns too-close cuts into hard cuts and keeps the no-repeat rule over planned cuts', () => {
    const plan = planTransitions([1, 1.1, 1.2, 2, 2.05, 3], [], { minGap: 0.3 });
    expect(plan.items.filter((i) => i.instance === null).map((i) => i.index)).toEqual([1, 2, 4]);
    expect(plan.cuts).toEqual([1, 2, 3]);
    noConsecutiveRepeat(plan.map((p) => p.transitionId));
  });

  it('drops invalid cuts, sorts unsorted input, handles empty input', () => {
    expect(planTransitions([], [])).toHaveLength(0);
    const p = planTransitions([3, NaN, 1, -2, 2], []);
    expect(p.cuts).toEqual([1, 2, 3]);
    expect(p.warnings.join()).toMatch(/ignored/);
  });

  it('items[].index points into the ORIGINAL cutTimes; allCuts is aligned with items (sorted)', () => {
    const input = [3, NaN, 1, -2, 2];
    const p = planTransitions(input, []);
    expect(p.items.map((it) => it.index)).toEqual([2, 4, 0]);
    for (const it of p.items) expect(input[it.index]).toBe(it.original);
    expect(p.allCuts).toEqual(p.items.map((it) => it.t));
  });

  it('duplicate cut times give one transition, not two stacked 1-frame ones', () => {
    const p = planTransitions([1, 2, 2, 3], []);
    expect(p).toHaveLength(3);
    expect(p.cuts).toEqual([1, 2, 3]);
    for (const tr of p) expect(tr.duration).toBeGreaterThan(0.3);
    expect(p.warnings.join()).toMatch(/duplicate/);
    noConsecutiveRepeat(p.map((x) => x.transitionId));
  });

  it('a cut at or past timelineEnd gets no transition window past the end', () => {
    const p = planTransitions([1, 2], [], { timelineEnd: 2 });
    expect(p.items[1].instance).toBeNull();
    expect(p).toHaveLength(1);
    expect(p.warnings.join()).toMatch(/timeline end/);
  });

  it('JSON of a plan is a plain TransitionInstance[]', () => {
    const plan = planTransitions([1, 2], []);
    const j = JSON.parse(JSON.stringify(plan));
    expect(Object.keys(j[0]).sort()).toEqual(['duration', 'params', 'sfx', 'transitionId']);
  });
});

describe('beat snapping', () => {
  const beats = beatsAt(120, 30); // every 0.5 s

  it('snaps cuts to the nearest beat within tolerance and returns adjusted cut times', () => {
    const plan = planTransitions([1.06, 2.2, 3.49, 4.9], beats);
    expect(plan.allCuts).toEqual([1, 2.2, 3.5, 5]);
    expect(plan.items.map((i) => i.beat)).toEqual([1, undefined, 3.5, 5]);
    expect(plan.items.map((i) => i.original)).toEqual([1.06, 2.2, 3.49, 4.9]);
  });

  it('respects tolerance and snapToBeats: false', () => {
    expect(planTransitions([1.06], beats, { snapToBeats: { tolerance: 0.05 } }).allCuts).toEqual([1.06]);
    expect(planTransitions([1.06], beats, { snapToBeats: false }).allCuts).toEqual([1.06]);
  });

  it('prefers downbeats when both are in tolerance', () => {
    const r = snapCuts([2.2], [2.25, 2.0], { tolerance: 0.25, downbeats: [2.0] });
    expect(r.cuts).toEqual([2.0]);
    const r2 = snapCuts([2.2], [2.25, 2.0], { tolerance: 0.25, downbeats: [2.0], preferDownbeats: false });
    expect(r2.cuts).toEqual([2.25]);
  });

  it('never makes two cuts collapse onto the same beat or cross', () => {
    const r = snapCuts([1.02, 1.06, 1.2], [1.0], { tolerance: 0.12 });
    for (let i = 1; i < r.cuts.length; i++) expect(r.cuts[i]).toBeGreaterThan(r.cuts[i - 1]);
    expect(r.cuts[0]).toBe(1.0);
  });

  it('snapped plans over 50 cuts keep all invariants', () => {
    const plan = planTransitions(cuts50(), beatsAt(97, 120), { maxKinds: 2, seed: 4, order: 'shuffle' });
    expect(new Set(plan.map((p) => p.transitionId)).size).toBe(2);
    noConsecutiveRepeat(plan.map((p) => p.transitionId));
    for (let i = 1; i < plan.allCuts.length; i++) expect(plan.allCuts[i]).toBeGreaterThan(plan.allCuts[i - 1]);
    for (const it of plan.items) expect(Math.abs(it.t - it.original)).toBeLessThanOrEqual(0.12 + 1e-9);
  });
});

/** A project with 6 touching 1 s clips on the magnetic main track (cuts at 1..5 s). */
function sixClipProject(): Project {
  const ids = sequentialIds('t');
  const p0 = createProject({ now: 0, id: 'P', newId: ids });
  const main = p0.tracks.find((t) => t.kind === 'video')!;
  const cmds: Command[] = [{ type: 'asset.add', label: '', payload: { asset: { id: 'vid', kind: 'video', name: 'v.mp4', uri: { scheme: 'file', path: '/v.mp4' }, duration: 60, fps: 30 } } }];
  for (let i = 0; i < 6; i++) cmds.push({ type: 'clip.add', label: '', payload: { trackId: main.id, clip: { id: `c${i}`, type: 'media', assetId: 'vid', start: i, duration: 1, in: i * 2, speed: 1, effects: [] } } });
  const r = applyCommands(p0, cmds, { now: 0, newId: ids });
  if (!r.result.ok) throw new Error(r.result.error);
  return r.project;
}

describe('applyTransitionPlan', () => {
  it('finds the cuts of a track', () => { expect(trackCuts(sixClipProject())).toEqual([1, 2, 3, 4, 5]); });

  it('emits transition.set on the incoming clips (valid core commands) and evaluate picks them up', () => {
    const p = sixClipProject();
    const plan = planTransitions(trackCuts(p), []);
    const cmds = applyTransitionPlan(p, plan);
    expect(cmds.every((c) => c.type === 'transition.set')).toBe(true);
    const store = createEditorStore(p);
    const res = store.dispatch(cmds);
    expect(res.ok, res.error).toBe(true);
    const q = store.get();
    const clips = q.tracks.find((t) => t.kind === 'video')!.clips;
    expect(clips.slice(1).map((c) => c.transitionIn?.transitionId)).toEqual(plan.map((x) => x.transitionId));
    // mid-window of the first cut is a transition layer of the planned kind
    const g = evaluate(q, 1);
    const tr = g.layers.find((l) => l.kind === 'transition');
    expect(tr && tr.kind === 'transition' && tr.transitionId).toBe(plan[0].transitionId);
    expect(tr && tr.kind === 'transition' && tr.progress).toBeCloseTo(0.5, 3);
  });

  it('rolls snapped cuts onto the beat before setting the transition', () => {
    const p = sixClipProject();
    const beats = [1.08, 2.5, 2.95, 4.1];
    const plan = planTransitions(trackCuts(p), beats);
    expect(plan.allCuts).toEqual([1.08, 2, 2.95, 4.1, 5]);
    const { commands, warnings } = applyTransitionPlanDetailed(p, plan);
    expect(warnings).toEqual([]);
    expect(commands.filter((c) => c.type === 'clip.trim')).toHaveLength(3);
    const store = createEditorStore(p);
    const res = store.dispatch(commands);
    expect(res.ok, res.error).toBe(true);
    const clips = store.get().tracks.find((t) => t.kind === 'video')!.clips as MediaClip[];
    expect(clips.map((c) => Math.round(c.start * 1000) / 1000)).toEqual([0, 1.08, 2, 2.95, 4.1, 5]);
    for (let i = 1; i < clips.length; i++) expect(clips[i - 1].start + clips[i - 1].duration).toBeCloseTo(clips[i].start, 6);
    expect(clips.slice(1).every((c) => !!c.transitionIn)).toBe(true);
  });

  it('warns for cuts without a clip and never mutates the project', () => {
    const p = sixClipProject();
    const before = JSON.stringify(p);
    const plan = planTransitions([1, 7.5], []);
    const r = applyTransitionPlanDetailed(p, plan);
    expect(r.commands).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/no clip starts at 7.500/);
    expect(JSON.stringify(p)).toBe(before);
  });

  it('returns a warning when there is no video track', () => {
    const p = createProject({ withTracks: false, now: 0 });
    expect(applyTransitionPlanDetailed(p, planTransitions([1], [])).warnings[0]).toMatch(/no video track/);
  });
});
