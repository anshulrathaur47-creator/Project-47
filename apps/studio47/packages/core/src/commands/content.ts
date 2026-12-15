// text.set, captions.setCues, effect.*, transition.*, keyframe.*, param.set handlers.
import type { Clip, EffectInstance, Easing, Project, TextClip, Word, Keyframe, Param, TransitionInstance } from '../model.ts';
import type { CommandPayloads } from './types.ts';
import { rt, clipEnd, DEFAULT_TRANSFORM, EPS } from '../project.ts';
import { addKeyframe, getAtPath, isKeyframed, KF_EPS, parsePath, removeKeyframe, setAtPath, sortKeyframes } from '../params.ts';
import { type Ctx, fail, locate, updateClipIn, prevNeighbour, sourceDuration } from './util.ts';
import { edgeLimits } from './clip.ts';

type H<K extends keyof CommandPayloads> = (p: Project, payload: CommandPayloads[K], ctx: Ctx) => Project;

// ---------------------------------------------------------------- text / captions

/** Re-time words for new text: same count → keep timings, else spread by character length over the old span. */
export function retimeWords(text: string, old: Word[] | undefined, duration: number): Word[] | undefined {
  if (!old || !old.length) return old;
  const tokens = text.split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  if (tokens.length === old.length) return old.map((w, i) => ({ ...w, w: tokens[i] }));
  const t0 = old[0].t, t1 = Math.min(duration, old[old.length - 1].e);
  const total = tokens.reduce((s, w) => s + [...w].length, 0);
  let cur = t0;
  return tokens.map((w) => {
    const d = (t1 - t0) * ([...w].length / total);
    const word: Word = { w, t: rt(cur), e: rt(cur + d) };
    cur += d;
    return word;
  });
}

export const textSet: H<'text.set'> = (p, pl, ctx) => updateClipIn(p, pl.id, (c) => {
  if (c.type !== 'text') fail(`text.set: clip ${pl.id} is ${c.type}, not text`);
  const n: TextClip = { ...c };
  if (pl.text !== undefined) {
    if (typeof pl.text !== 'string') fail('text.set: text must be a string');
    n.text = pl.text;
    if (pl.words === undefined) n.words = retimeWords(pl.text, c.words, c.duration);
  }
  if (pl.words !== undefined) {
    if (!Array.isArray(pl.words)) fail('text.set: words must be an array');
    n.words = [...pl.words].sort((a, b) => a.t - b.t);
    if (pl.text === undefined) n.text = n.words.map((w) => w.w).join(' ');
  }
  if (pl.keyWords !== undefined) n.keyWords = pl.keyWords;
  if (pl.lang !== undefined) n.lang = pl.lang;
  if (pl.styleId !== undefined) n.styleId = pl.styleId;
  if (pl.styleOverrides !== undefined) n.styleOverrides = { ...(c.styleOverrides ?? {}), ...pl.styleOverrides };
  if (n.words === undefined) delete n.words;
  return n;
}, ctx);

export const captionsSetCues: H<'captions.setCues'> = (p, pl, ctx) => updateClipIn(p, pl.id, (c) => {
  if (c.type !== 'captions') fail(`captions.setCues: clip ${pl.id} is ${c.type}, not captions`);
  if (!Array.isArray(pl.cues)) fail('captions.setCues: cues must be an array');
  for (const q of pl.cues) if (!(q.endMs >= q.startMs)) fail('captions.setCues: cue endMs < startMs');
  return { ...c, cues: [...pl.cues].sort((a, b) => a.startMs - b.startMs), ...(pl.mode ? { mode: pl.mode } : {}), ...(pl.styleId ? { styleId: pl.styleId } : {}) };
}, ctx);

// ---------------------------------------------------------------- effects

function effIndex(c: Clip, id: string): number {
  const i = c.effects.findIndex((e) => e.id === id);
  if (i < 0) fail(`effect instance not found on clip ${c.id}: ${id}`);
  return i;
}
export const effectAdd: H<'effect.add'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  if (!pl.effect?.effectId) fail('effect.add: effect.effectId required');
  const id = pl.effect.id ?? ctx.newId();
  if (c.effects.some((e) => e.id === id)) fail(`effect id exists: ${id}`);
  const inst: EffectInstance = { id, effectId: pl.effect.effectId, enabled: pl.effect.enabled ?? true, params: { ...(pl.effect.params ?? {}) } };
  const effects = c.effects.slice();
  const idx = pl.index === undefined ? effects.length : Math.max(0, Math.min(effects.length, pl.index));
  effects.splice(idx, 0, inst);
  ctx.created.push(id);
  return { ...c, effects };
}, ctx);
export const effectRemove: H<'effect.remove'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  effIndex(c, pl.id);
  return { ...c, effects: c.effects.filter((e) => e.id !== pl.id) };
}, ctx);
export const effectUpdate: H<'effect.update'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  const i = effIndex(c, pl.id);
  const effects = c.effects.slice();
  effects[i] = { ...effects[i], ...(pl.enabled !== undefined ? { enabled: pl.enabled } : {}), params: { ...effects[i].params, ...(pl.params ?? {}) } };
  return { ...c, effects };
}, ctx);
export const effectReorder: H<'effect.reorder'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  const i = effIndex(c, pl.id);
  if (!(pl.index >= 0 && pl.index < c.effects.length)) fail('effect.reorder: index out of range');
  const effects = c.effects.slice();
  const [e] = effects.splice(i, 1);
  effects.splice(pl.index, 0, e);
  return { ...c, effects };
}, ctx);

// ---------------------------------------------------------------- transitions

/** Default transition length when none is given (whip-style cut). */
export const DEFAULT_TRANSITION_DURATION = 0.4;

export const transitionSet: H<'transition.set'> = (p, pl, ctx) => {
  const { clip, track } = locate(p, pl.clipId);
  if (!pl.transition?.transitionId) fail('transition.set: transition.transitionId required');
  const prev = prevNeighbour(track, clip);
  let d = pl.transition.duration ?? DEFAULT_TRANSITION_DURATION;
  if (!(d > 0)) fail('transition.set: duration must be > 0');
  // Centred on the cut, the window takes d/2 from each side. Capping d at the shorter clip keeps
  // back-to-back transition windows on the same clip from overlapping (d_in/2 + d_out/2 <= duration).
  const maxD = Math.min(clip.duration, prev ? prev.duration : Infinity);
  if (d > maxD + EPS) { d = rt(maxD); ctx.warnings.push(`transition shortened to ${d.toFixed(2)}s to fit the clips`); }
  // Media handles: the incoming clip shows d/2 of source before its in-point, the outgoing d/2 after its out.
  if (clip.type === 'media' && clip.freezeAt === undefined && edgeLimits(p, clip).minStart > clip.start - d / 2 + EPS) ctx.warnings.push('incoming clip has no source handle before its in-point: first frame is held during the transition');
  if (prev?.type === 'media' && prev.freezeAt === undefined && Number.isFinite(sourceDuration(p, prev)) && edgeLimits(p, prev).maxEnd < clipEnd(prev) + d / 2 - EPS) ctx.warnings.push('outgoing clip has no source handle after its out-point: last frame is held during the transition');
  if (!prev) ctx.warnings.push('no touching clip before: transition plays from empty (black/lower tracks)');
  const tr: TransitionInstance = { transitionId: pl.transition.transitionId, duration: rt(d), params: { ...(pl.transition.params ?? {}) }, sfx: pl.transition.sfx ?? 'auto' };
  return updateClipIn(p, pl.clipId, (c) => ({ ...c, transitionIn: tr }), ctx);
};
export const transitionClear: H<'transition.clear'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  if (!c.transitionIn) { ctx.warnings.push('clip had no transition'); return c; }
  const n = { ...c }; delete n.transitionIn; return n;
}, ctx);

// ---------------------------------------------------------------- keyframes / params

const PARAM_ROOTS = new Set(['transform', 'opacity', 'gainDb', 'crop', 'effects', 'props', 'styleOverrides']);
function checkPath(c: Clip, path: string): string[] {
  const parts = parsePath(path);
  if (!PARAM_ROOTS.has(parts[0])) fail(`param path must start with ${[...PARAM_ROOTS].join('|')}: ${path}`);
  if (parts[0] === 'effects') {
    if (parts.length < 4 || parts[2] !== 'params') fail(`effect param path must be effects.<id>.params.<name>: ${path}`);
    if (!c.effects.some((e) => e.id === parts[1]) && !/^\d+$/.test(parts[1])) fail(`effect instance not found: ${parts[1]}`);
  }
  if (parts[0] === 'gainDb' && c.type !== 'media') fail('gainDb only exists on media clips');
  if (parts[0] === 'crop' && c.type !== 'media') fail('crop only exists on media clips');
  if (parts[0] === 'props' && c.type !== 'element' && c.type !== 'scene') fail('props only exist on element/scene clips');
  return parts;
}
function ensureTransform(c: Clip, parts: string[]): Clip {
  if (parts[0] === 'transform' && !c.transform) {
    const { x, y, scale, rotation } = DEFAULT_TRANSFORM;
    return { ...c, transform: { x, y, scale, rotation } };
  }
  return c;
}
const DEFAULTS: Record<string, unknown> = { 'transform.x': 0.5, 'transform.y': 0.5, 'transform.scale': 1, 'transform.rotation': 0, 'transform.rotX': 0, 'transform.rotY': 0, opacity: 1, gainDb: 0, crop: { x: 0, y: 0, w: 1, h: 1 } };

export const keyframeAdd: H<'keyframe.add'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c0) => {
  const parts = checkPath(c0, pl.path);
  if (!(pl.t >= 0) || !Number.isFinite(pl.t)) fail('keyframe.add: t must be >= 0 (clip-local seconds)');
  if (pl.t > c0.duration + EPS) ctx.warnings.push('keyframe is after the clip end');
  if (pl.v === undefined) fail('keyframe.add: v required');
  const c = ensureTransform(c0, parts);
  const cur = getAtPath(c, parts) as Param<unknown> | undefined;
  const ease: Easing = pl.ease ?? 'linear';
  let next: Param<unknown>;
  if (isKeyframed(cur)) next = addKeyframe(cur, { t: rt(pl.t), v: pl.v, ease });
  else {
    const stat = cur ?? DEFAULTS[pl.path];
    const kf: Keyframe<unknown>[] = [];
    if (stat !== undefined && pl.t > KF_EPS) kf.push({ t: 0, v: stat, ease });
    next = addKeyframe({ kf }, { t: rt(pl.t), v: pl.v, ease });
  }
  return setAtPath(c, parts, next);
}, ctx);

function kfAt(cur: unknown, t: number, path: string) {
  if (!isKeyframed(cur)) fail(`no keyframes on ${path}`);
  const k = cur.kf.find((x) => Math.abs(x.t - t) <= KF_EPS);
  if (!k) fail(`no keyframe at ${t} on ${path}`);
  return { kf: cur, k };
}
export const keyframeRemove: H<'keyframe.remove'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  const parts = checkPath(c, pl.path);
  const { kf, k } = kfAt(getAtPath(c, parts), pl.t, pl.path);
  const rest = removeKeyframe(kf, pl.t) as { kf: Keyframe<unknown>[] };
  return setAtPath(c, parts, rest.kf.length ? rest : k.v);
}, ctx);
export const keyframeUpdate: H<'keyframe.update'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c) => {
  const parts = checkPath(c, pl.path);
  const { kf, k } = kfAt(getAtPath(c, parts), pl.t, pl.path);
  const nk = { ...k, ...pl.patch };
  if (!(nk.t >= 0)) fail('keyframe.update: t must be >= 0');
  nk.t = rt(nk.t);
  const others = kf.kf.filter((x) => x !== k && Math.abs(x.t - nk.t) > KF_EPS);
  return setAtPath(c, parts, { kf: sortKeyframes([...others, nk]) });
}, ctx);
export const paramSet: H<'param.set'> = (p, pl, ctx) => updateClipIn(p, pl.clipId, (c0) => {
  const parts = checkPath(c0, pl.path);
  if (pl.value === undefined) fail('param.set: value required');
  return setAtPath(ensureTransform(c0, parts), parts, pl.value);
}, ctx);
