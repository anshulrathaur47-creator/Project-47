// ReelBuilder: the shared machinery every template uses to turn inputs + analysis into core
// Commands. Pure: it reads `api.project` / `api.analysis` and only ever appends Command objects.
import type {
  Asset, Caption, CaptionClip, EffectInstance, Hex, Id, Keyframe, Line, MediaClip, Param, Rect, S47Command, Sec,
  TemplateApi, TemplateInput, TrackKind, Transform, TransitionInstance, Word, JSONSchema, Easing, Track,
} from '@s47/core';
import { cmd, hashString, mulberry32 } from '@s47/core';
import { sfxById, musicById } from '@s47/assets';
import {
  KNOWN_TRANSITIONS, TRANSITION_LENGTHS, HOUSE_TR_CYCLE, isKnown, type CaptionStyleId, type EffectId, type ElementId,
  type LookId, type TextStyleId, type TransitionId,
} from './ids.ts';
import {
  CAPTION_MAX_WORDS, CAPTION_Y, CUT_FADE, HANDLE_TRANSFORM, HOUSE_HANDLE, localSignFor, safeY, type SignHit,
} from './house.ts';

/** Optional extras an app may inject on top of the frozen {@link TemplateApi}. */
export interface PresetApi extends TemplateApi {
  /** Richer keyword→sign lookup (e.g. @s47/text `signFor`). Falls back to the local table. */
  signFor?(word: string): SignHit | undefined;
  /** Real lyric aligner (e.g. @s47/text fuzzy DP). Falls back to the proportional aligner here. */
  alignLyrics?(lyrics: string, words: Word[]): Line[];
}

// ------------------------------------------------------------------------------------------------
// value helpers
// ------------------------------------------------------------------------------------------------

export type Values = Record<string, unknown>;
export const vStr = (v: Values, k: string, d: string): string => (typeof v[k] === 'string' && (v[k] as string).trim() ? (v[k] as string) : d);
export const vNum = (v: Values, k: string, d: number): number => {
  const x = typeof v[k] === 'string' ? Number(v[k]) : v[k];
  return typeof x === 'number' && Number.isFinite(x) ? x : d;
};
export const vBool = (v: Values, k: string, d: boolean): boolean => (typeof v[k] === 'boolean' ? (v[k] as boolean) : d);
export const vColor = (v: Values, k: string, d: Hex): Hex => {
  const s = v[k];
  return typeof s === 'string' && /^#[0-9a-f]{3,8}$/i.test(s.trim()) ? (s.trim() as Hex) : d;
};
/** A list input: array of strings, or a newline / `|` separated string. */
export const vList = (v: Values, k: string, d: string[] = []): string[] => {
  const x = v[k];
  if (Array.isArray(x)) return x.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof x === 'string') return x.split(/\r?\n|\|/).map((s) => s.trim()).filter(Boolean);
  return d;
};
const r3 = (x: number) => Math.round(x * 1000) / 1000;

// ------------------------------------------------------------------------------------------------
// schema helpers (inspector forms)
// ------------------------------------------------------------------------------------------------

export const S = {
  text: (title: string, def = '', description?: string): JSONSchema => ({ type: 'string', title, default: def, ...(description ? { description } : {}) }),
  area: (title: string, def = '', description?: string): JSONSchema => ({ type: 'string', title, default: def, format: 'textarea', ...(description ? { description } : {}) }),
  num: (title: string, def: number, minimum: number, maximum: number, step = 1): JSONSchema => ({ type: 'number', title, default: def, minimum, maximum, step }),
  color: (title: string, def: string): JSONSchema => ({ type: 'string', title, default: def, format: 'color' }),
  bool: (title: string, def: boolean): JSONSchema => ({ type: 'boolean', title, default: def }),
  pick: (title: string, def: string, options: readonly string[]): JSONSchema => ({ type: 'string', title, default: def, enum: [...options] }),
  list: (title: string, def: string[] = []): JSONSchema => ({ type: 'array', title, default: def, items: { type: 'string' } }),
};

/** Fields every template shares: handle (house default), length cap and accent. */
export function commonInputs(extra: Record<string, JSONSchema>, opts: { accent?: string; maxDuration?: number } = {}): JSONSchema {
  return {
    type: 'object',
    properties: {
      ...extra,
      handle: S.text('Handle', HOUSE_HANDLE, 'Har export pe watermark (house style)'),
      accent: S.color('Accent colour', opts.accent ?? '#FFD23F'),
      maxDuration: S.num('Max length (s)', opts.maxDuration ?? 60, 3, 180, 1),
    },
  };
}

// ------------------------------------------------------------------------------------------------
// timing helpers
// ------------------------------------------------------------------------------------------------

/** Split pasted lyrics into display lines (drops blank lines, `#` comments and `[Chorus]` tags). */
export function lyricLines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.replace(/\[[^\]]*\]/g, '').trim()).filter((l) => l && !l.startsWith('#'));
}

/** Tokens of a lyric line. `*word*` marks a key word (phone-wall / make.py convention). */
export function lineTokens(line: string): { w: string; key: boolean }[] {
  return line.split(/\s+/).filter(Boolean).map((raw) => {
    const key = /^\*.+\*[.,!?।]*$/.test(raw);
    return { w: key ? raw.replace(/\*/g, '') : raw, key };
  });
}

const tokenWeight = (w: string) => Math.max(1, [...w.replace(/[^\p{L}\p{N}]/gu, '')].length);

/** Spread tokens over [t0, t1] by letter count (a reasonable syllable proxy for Hindi and English). */
export function spreadWords(tokens: { w: string; key?: boolean }[], t0: Sec, t1: Sec): Word[] {
  const total = tokens.reduce((s, x) => s + tokenWeight(x.w), 0) || 1;
  let acc = t0;
  return tokens.map((x) => {
    const d = ((t1 - t0) * tokenWeight(x.w)) / total;
    const w: Word = { w: x.w, t: r3(acc), e: r3(acc + d) };
    if (x.key) w.key = true;
    acc += d;
    return w;
  });
}

/** Group ASR words into lines at pauses (> `gap`) or every `maxWords` words. */
export function linesFromWords(words: Word[], gap = 0.35, maxWords = 8): Line[] {
  const out: Line[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({ start: cur[0].t, end: cur[cur.length - 1].e, text: cur.map((w) => w.w).join(' '), words: cur });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (prev && (w.t - prev.e > gap || cur.length >= maxWords || /[.?!।]$/.test(prev.w))) flush();
    cur.push(w);
  }
  flush();
  return out;
}

/**
 * Fallback lyric aligner: the user's lines keep their own spelling, timed by the ASR words.
 * Each line consumes a share of ASR words proportional to its letter count (cumulative rounding,
 * so the split is monotone and covers every word); within a line, tokens map 1:1 onto ASR words
 * when the counts match, else spread by letter count over the line span. Without ASR words the
 * lines are spread evenly over [lead, duration].
 */
export function alignLyricsFallback(lines: string[], words: Word[], duration: Sec, lead = 0.3): Line[] {
  const toks = lines.map(lineTokens);
  if (!lines.length) return [];
  if (!words.length) {
    const span = Math.max(0.5, duration - lead);
    const weights = toks.map((t) => t.reduce((s, x) => s + tokenWeight(x.w), 0) + 4);
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = lead;
    return toks.map((t, i) => {
      const d = (span * weights[i]) / total;
      const s = acc, e = acc + d * 0.92;
      acc += d;
      return { start: r3(s), end: r3(e), text: lines[i], words: spreadWords(t, s, e) };
    });
  }
  const weights = toks.map((t) => t.reduce((s, x) => s + tokenWeight(x.w), 0));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const M = words.length;
  const out: Line[] = [];
  let cum = 0, from = 0;
  toks.forEach((t, i) => {
    cum += weights[i];
    let to = i === toks.length - 1 ? M : Math.round((cum / total) * M);
    to = Math.max(Math.min(to, M), Math.min(from + 1, M));
    const seg = words.slice(from, to);
    if (!seg.length) { // more lines than words: squeeze after the previous line
      const s = out.length ? out[out.length - 1].end : words[M - 1].e;
      out.push({ start: r3(s), end: r3(s + 0.8), text: lines[i], words: spreadWords(t, s, s + 0.8) });
      return;
    }
    const s = seg[0].t, e = seg[seg.length - 1].e;
    const lw = seg.length === t.length
      ? t.map((x, j) => { const w: Word = { w: x.w, t: seg[j].t, e: seg[j].e }; if (x.key) w.key = true; return w; })
      : spreadWords(t, s, e);
    out.push({ start: s, end: e, text: lines[i], words: lw });
    from = to;
  });
  return out;
}

/** Synthetic beat grid when no analysis exists (bpm, phase 0). */
export function beatGrid(bpm: number, duration: Sec, offset = 0): Sec[] {
  const step = 60 / Math.min(220, Math.max(40, bpm));
  const out: Sec[] = [];
  for (let t = offset; t < duration - 1e-6; t += step) out.push(r3(t));
  return out;
}

/** Nearest beat within `tol`, else `t`. */
export function snapToBeat(t: Sec, beats: readonly Sec[], tol = 0.15): Sec {
  let best = t, bd = tol + 1e-9;
  for (const b of beats) { const d = Math.abs(b - t); if (d < bd) { bd = d; best = b; } }
  return best;
}

/** Cut list for a montage: every `every(t)` beats, starting at 0 and ending at `end`. */
export function beatCuts(beats: readonly Sec[], end: Sec, every: (t: Sec, i: number) => number, minShot = 0.35): Sec[] {
  const cuts: Sec[] = [0];
  let i = 0;
  while (i < beats.length) {
    const step = Math.max(1, Math.round(every(beats[i], i)));
    i += step;
    if (i >= beats.length) break;
    const t = beats[i];
    if (t >= end - minShot) break;
    if (t - cuts[cuts.length - 1] >= minShot) cuts.push(t);
  }
  return cuts;
}

/** Split [0, end] into shots of length within [minLen, maxLen], snapping cut points to beats/word ends. */
export function aslCuts(end: Sec, minLen: Sec, maxLen: Sec, snapTo: readonly Sec[] = [], seed = 1): Sec[] {
  const rnd = mulberry32(seed);
  const cuts: Sec[] = [0];
  let t = 0;
  while (end - t > maxLen) {
    let next = t + minLen + rnd() * (maxLen - minLen);
    const cands = snapTo.filter((s) => s >= t + minLen && s <= t + maxLen);
    if (cands.length) next = cands.reduce((a, b) => (Math.abs(b - next) < Math.abs(a - next) ? b : a));
    if (end - next < minLen * 0.6) break;
    cuts.push(r3(next));
    t = next;
  }
  return cuts;
}

/** Shots [start, end) from sorted cut times. */
export const shotsFromCuts = (cuts: readonly Sec[], end: Sec): { start: Sec; end: Sec }[] =>
  cuts.map((c, i) => ({ start: c, end: i + 1 < cuts.length ? cuts[i + 1] : end })).filter((s) => s.end - s.start > 1e-3);

// ------------------------------------------------------------------------------------------------
// the builder
// ------------------------------------------------------------------------------------------------

export interface MediaOpts {
  in?: Sec; speed?: number; transform?: Transform; effects?: EffectSpec[]; crop?: Param<Rect>; matte?: MediaClip['matte'];
  gainDb?: Param<number>; fadeIn?: Sec; fadeOut?: Sec; opacity?: Param<number>; blend?: MediaClip['blend']; meta?: Record<string, unknown>;
  /** Mute this clip's own audio (b-roll over a talking head). */
  mute?: boolean;
}
export interface EffectSpec { effectId: EffectId; params?: Record<string, Param<unknown>> }
export interface TransitionPlanOpts { cycle?: readonly TransitionId[]; maxKinds?: number; durationScale?: number; beats?: readonly Sec[]; seed?: string }

/** Default effect params a look instance carries. */
export const look = (id: LookId, intensity = 1): EffectSpec => ({ effectId: 'look', params: { look: id, intensity, skinProtect: 1 } });

export class ReelBuilder {
  readonly cmds: S47Command[] = [];
  readonly values: Values;
  readonly seed: number;
  private sfxTracks: { id: Id; end: Sec }[] = [];
  private bundled = new Map<string, Id>();
  private tracks = new Map<Id, TrackKind>();

  constructor(readonly templateId: string, readonly input: TemplateInput, readonly api: PresetApi) {
    this.values = input.values ?? {};
    this.seed = hashString(`${templateId}:${input.media.join(',')}:${input.audio ?? ''}`);
  }

  // ------------------------------------------------------------------ basics
  id(): Id { return this.api.newId(); }
  get handle(): string { return vStr(this.values, 'handle', this.api.defaults?.handle || HOUSE_HANDLE); }
  get accent(): Hex { return vColor(this.values, 'accent', '#FFD23F'); }
  asset(id: Id | undefined): Asset | undefined { return id ? this.api.project.assets[id] : undefined; }
  /** Picked media that exist in the project (unknown ids are skipped). */
  media(kind?: Asset['kind'] | 'visual'): Asset[] {
    return this.input.media.map((m) => this.asset(m)).filter((a): a is Asset => !!a && (!kind || (kind === 'visual' ? a.kind === 'video' || a.kind === 'image' : a.kind === kind)));
  }
  words(assetId: Id | undefined): Word[] { return (assetId && this.api.analysis(assetId)?.words) || []; }

  push(c: S47Command): void { this.cmds.push(c); }

  track(kind: TrackKind, name: string, props?: Partial<Omit<Track, 'id' | 'kind' | 'clips'>>): Id {
    const id = this.id();
    this.push(cmd('track.add', { kind, name, id, ...(props ? { props } : {}) }, `Track: ${name}`));
    this.tracks.set(id, kind);
    return id;
  }

  /** Project-level setup most templates share: name, house caption style, handle on brand + defaults. */
  setup(opts: { name?: string; captionStyle?: CaptionStyleId; cycle?: readonly TransitionId[] } = {}): void {
    if (opts.name) this.push(cmd('project.setName', { name: opts.name }, 'Template naam'));
    const patch: Record<string, unknown> = { handle: this.handle };
    if (opts.captionStyle) patch.captionStyle = opts.captionStyle;
    if (opts.cycle) patch.transitionCycle = [...opts.cycle];
    this.push(cmd('project.setDefaults', { patch }, 'Template defaults'));
    this.push(cmd('project.setBrand', { patch: { handle: this.handle } }, 'Brand handle'));
  }

  effects(specs: EffectSpec[] = []): EffectInstance[] {
    return specs.map((s) => ({ id: this.id(), effectId: s.effectId, enabled: true, params: { ...(s.params ?? {}) } }));
  }

  /**
   * Add a media clip of exactly `dur` seconds at `start`. Source fit: the in-point slides back when
   * the asset is too short; if the whole asset is shorter than `dur` the clip slows down (≥ 0.1x),
   * and below that it freezes, so the timeline never desyncs from the beat/lyric plan.
   */
  addMedia(trackId: Id, assetId: Id, start: Sec, dur: Sec, o: MediaOpts = {}): Id {
    const a = this.asset(assetId);
    const id = this.id();
    let inP = Math.max(0, o.in ?? 0), speed = o.speed ?? 1, freezeAt: Sec | undefined;
    if (a && a.kind !== 'image' && a.duration && a.duration > 0) {
      const D = a.duration;
      if (dur * speed > D - 1e-3) {
        const s = Math.floor(((D - 1e-3) / dur) * 1000) / 1000;
        if (s >= 0.1) { speed = Math.min(speed, s); inP = 0; } else { speed = 1; inP = 0; freezeAt = Math.min(D / 2, D - 0.05); }
      } else if (inP + dur * speed > D - 1e-3) inP = Math.max(0, r3(D - 1e-3 - dur * speed));
    }
    const clip: Record<string, unknown> = { id, type: 'media', assetId, in: r3(inP), speed: r3(speed), duration: r3(dur), effects: this.effects(o.effects) };
    if (freezeAt !== undefined) clip.freezeAt = r3(freezeAt);
    if (o.transform) clip.transform = o.transform;
    if (o.crop) clip.crop = o.crop;
    if (o.matte) clip.matte = o.matte;
    if (o.opacity !== undefined) clip.opacity = o.opacity;
    if (o.blend) clip.blend = o.blend;
    if (o.mute) clip.gainDb = -96; else if (o.gainDb !== undefined) clip.gainDb = o.gainDb;
    if (o.fadeIn) clip.fadeIn = o.fadeIn;
    if (o.fadeOut) clip.fadeOut = o.fadeOut;
    if (o.meta) clip.meta = o.meta;
    this.push(cmd('clip.add', { trackId, start: r3(start), mode: 'strict', clip: clip as MediaClip }, `Clip: ${a?.name ?? assetId}`));
    return id;
  }

  /** Add a TextClip (title, label, sticker, handle). `words` are clip-local. */
  addText(trackId: Id, start: Sec, dur: Sec, text: string, styleId: TextStyleId | CaptionStyleId, o: {
    transform?: Transform; words?: Word[]; keyWords?: string[]; lang?: 'hi' | 'en' | 'hinglish'; styleOverrides?: Record<string, unknown>;
    opacity?: Param<number>; effects?: EffectSpec[]; meta?: Record<string, unknown>; mode?: 'strict' | 'auto';
  } = {}): Id {
    const id = this.id();
    const clip: Record<string, unknown> = { id, type: 'text', text, styleId, duration: r3(dur), effects: this.effects(o.effects) };
    if (o.transform) clip.transform = o.transform;
    if (o.words) clip.words = o.words;
    if (o.keyWords?.length) clip.keyWords = o.keyWords;
    clip.lang = o.lang ?? (/[ऀ-ॿ]/u.test(text) ? 'hi' : 'hinglish');
    if (o.styleOverrides) clip.styleOverrides = o.styleOverrides;
    if (o.opacity !== undefined) clip.opacity = o.opacity;
    if (o.meta) clip.meta = o.meta;
    this.push(cmd('clip.add', { trackId, start: r3(start), mode: o.mode ?? 'strict', clip: clip as never }, `Text: ${text.slice(0, 24)}`));
    return id;
  }

  /** Add a captions clip (cues clip-local ms). */
  addCaptions(trackId: Id, start: Sec, dur: Sec, cues: Caption[], styleId: CaptionStyleId, o: {
    mode?: CaptionClip['mode']; sourceAssetId?: Id; y?: number; overrides?: Record<string, unknown>;
  } = {}): Id {
    const id = this.id();
    const clip: Record<string, unknown> = {
      id, type: 'captions', styleId, cues, mode: o.mode ?? 'word', duration: r3(dur), effects: [],
      transform: { x: 0.5, y: safeY(o.y ?? CAPTION_Y[styleId]), scale: 1, rotation: 0 },
    };
    if (o.sourceAssetId) clip.sourceAssetId = o.sourceAssetId;
    if (o.overrides) clip.meta = { styleOverrides: o.overrides };
    this.push(cmd('clip.add', { trackId, start: r3(start), mode: 'strict', clip: clip as never }, `Captions: ${styleId}`));
    return id;
  }

  /** Add an overlay element clip. */
  addElement(trackId: Id, elementId: ElementId, start: Sec, dur: Sec, props: Record<string, Param<unknown>> = {}, o: {
    transform?: Transform; opacity?: Param<number>; effects?: EffectSpec[]; blend?: MediaClip['blend']; mode?: 'strict' | 'auto';
  } = {}): Id {
    const id = this.id();
    const clip: Record<string, unknown> = { id, type: 'element', elementId, props, duration: r3(dur), effects: this.effects(o.effects) };
    if (o.transform) clip.transform = o.transform;
    if (o.opacity !== undefined) clip.opacity = o.opacity;
    if (o.blend) clip.blend = o.blend;
    this.push(cmd('clip.add', { trackId, start: r3(start), mode: o.mode ?? 'strict', clip: clip as never }, `Element: ${elementId}`));
    return id;
  }

  /** Keyframe a param path on a clip (clip-local times). */
  keyframes(clipId: Id, path: string, keys: Keyframe<unknown>[]): void {
    for (const k of keys) this.push(cmd('keyframe.add', { clipId, path, t: r3(k.t), v: k.v, ease: k.ease }, 'Keyframe'));
  }

  transition(clipId: Id, inst: TransitionInstance): void {
    this.push(cmd('transition.set', { clipId, transition: inst }, `Transition: ${inst.transitionId}`));
  }

  /**
   * Plan one transition per cut. Uses the injected planner (@s47/transitions) when present, else
   * the house rule: cycle through the first `maxKinds` ids of the cycle, so the same move never
   * plays twice in a row, alternating direction for directional moves.
   */
  planTransitions(cuts: readonly Sec[], o: TransitionPlanOpts = {}): TransitionInstance[] {
    const cycle = (o.cycle?.length ? o.cycle : HOUSE_TR_CYCLE).filter((x, i, a) => a.indexOf(x) === i);
    const maxKinds = Math.max(1, Math.min(o.maxKinds ?? cycle.length, cycle.length));
    if (this.api.planTransitions && cuts.length) {
      try {
        const got = this.api.planTransitions([...cuts], [...(o.beats ?? [])], { maxKinds, cycle: [...cycle] });
        if (Array.isArray(got) && got.length === cuts.length && got.every((g) => g && isKnown(KNOWN_TRANSITIONS, g.transitionId))) {
          return o.durationScale ? got.map((g) => ({ ...g, duration: r3(g.duration * o.durationScale!) })) : got;
        }
      } catch { /* fall back to the internal planner */ }
    }
    const kinds = cycle.slice(0, maxKinds);
    // rotate the start by the seed so two reels from the same template don't open with the same move
    const rot = kinds.length > 1 ? hashString(o.seed ?? String(this.seed)) % kinds.length : 0;
    const scale = o.durationScale ?? 1;
    return cuts.map((_, i) => {
      const id = kinds[(i + rot) % kinds.length];
      const params: Record<string, unknown> = {};
      if (id === 'whip' || id === 'push') params.direction = i % 2 ? 'right' : 'left';
      if (id === 'swipe-up') params.direction = 'up';
      if (id === 'glitch' || id === 'luma-wipe') params.seed = (this.seed + i * 7919) % 100000;
      return { transitionId: id, duration: r3(TRANSITION_LENGTHS[id] * scale), params, sfx: 'auto' as const };
    });
  }

  /** Apply a plan to consecutive clips (clipIds[i+1] receives transition i). */
  applyTransitions(clipIds: readonly Id[], cutTimes: readonly Sec[], o: TransitionPlanOpts = {}): TransitionInstance[] {
    const cuts = cutTimes.slice(1, clipIds.length);
    const plan = this.planTransitions(cuts, o);
    plan.forEach((inst, i) => this.transition(clipIds[i + 1], inst));
    return plan;
  }

  // ------------------------------------------------------------------ audio
  /** Ensure a bundled library asset exists (SFX or music bed) and return its id. */
  bundledAsset(kind: 'sfx' | 'music', libId: string): Id | undefined {
    const key = `${kind}:${libId}`;
    const known = this.bundled.get(key);
    if (known) return known;
    const entry = kind === 'sfx' ? sfxById(libId) : musicById(libId);
    if (!entry) return undefined;
    const existing = Object.values(this.api.project.assets).find((a) => a.uri.scheme === 'bundled' && a.uri.path === entry.file);
    if (existing) { this.bundled.set(key, existing.id); return existing.id; }
    const id = this.id();
    this.push(cmd('asset.add', { asset: { id, kind: 'audio', name: libId, uri: { scheme: 'bundled', path: entry.file }, duration: entry.duration, hasAudio: true, bundled: true, fingerprint: `bundled:${entry.file}` } }, `Library: ${libId}`));
    this.bundled.set(key, id);
    return id;
  }

  /** Cue a library SFX at timeline `t` on an SFX lane (new lane when the previous one is busy). */
  sfx(t: Sec, sfxId: string, gainDb = -6): Id | undefined {
    const entry = sfxById(sfxId);
    const assetId = this.bundledAsset('sfx', sfxId);
    if (!entry || !assetId) return undefined;
    const start = Math.max(0, r3(t));
    let lane = this.sfxTracks.find((l) => l.end <= start + 1e-6);
    if (!lane) { lane = { id: this.track('audio', `SFX ${this.sfxTracks.length + 1}`), end: 0 }; this.sfxTracks.push(lane); }
    const id = this.addMedia(lane.id, assetId, start, r3(entry.duration), { gainDb, meta: { sfx: sfxId } });
    lane.end = start + entry.duration;
    return id;
  }

  /** Main audio (song / VO) from `songStart` for `dur`, with house 30 ms fades. */
  addMainAudio(trackId: Id, assetId: Id, dur: Sec, songStart = 0, o: { fadeOut?: Sec; gainDb?: number } = {}): Id {
    return this.addMedia(trackId, assetId, 0, dur, { in: songStart, fadeIn: CUT_FADE, fadeOut: o.fadeOut ?? Math.min(0.6, dur / 6), gainDb: o.gainDb });
  }

  // ------------------------------------------------------------------ captions / words
  /** Keyword→sign lookup (injected first, local table second). */
  signFor(word: string): SignHit | undefined {
    try { return this.api.signFor?.(word) ?? localSignFor(word); } catch { return localSignFor(word); }
  }

  /** Lines for a song: pasted lyrics aligned to ASR words, else ASR lines; times relative to `songStart`. */
  songLines(audioId: Id | undefined, songStart: Sec, dur: Sec): Line[] {
    const all = this.words(audioId).filter((w) => w.e > songStart + 0.02 && w.t < songStart + dur - 0.05)
      .map((w) => ({ ...w, t: r3(Math.max(0, w.t - songStart)), e: r3(Math.min(dur, w.e - songStart)) }));
    const lyr = vStr(this.values, 'lyrics', '');
    let lines: Line[];
    if (lyr.trim()) {
      let aligned: Line[] | undefined;
      if (this.api.alignLyrics) { try { aligned = this.api.alignLyrics(lyr, all); } catch { aligned = undefined; } }
      lines = aligned?.length ? aligned : alignLyricsFallback(lyricLines(lyr), all, dur);
    } else lines = linesFromWords(all);
    return lines.filter((l) => l.end > 0 && l.start < dur).map((l) => ({ ...l, start: Math.max(0, l.start), end: Math.min(dur, l.end) }));
  }

  /** Mark key words (user list + sign hits) and attach sign ids. Returns new word objects. */
  markWords(words: Word[], keyWords: string[] = []): Word[] {
    const keys = new Set(keyWords.map((k) => k.toLowerCase()));
    return words.map((w) => {
      const sign = this.signFor(w.w);
      const plain = w.w.replace(/[.,!?।]/g, '').toLowerCase();
      const out: Word = { ...w };
      if (sign) { out.sign = sign.id; out.key = true; }
      if (keys.has(plain)) out.key = true;
      return out;
    });
  }

  /**
   * Caption pages for a style: the injected paginator when present, else the house rules — at most
   * the style's words/page, never across a line break or a pause > 0.5 s, ≤ 24 chars for big type.
   */
  paginate(styleId: CaptionStyleId, words: Word[], lineBreaks: ReadonlySet<number> = new Set()): Caption[] {
    if (this.api.paginate && !lineBreaks.size) {
      try { const p = this.api.paginate(styleId, words); if (Array.isArray(p) && p.length) return p; } catch { /* fallback */ }
    }
    const maxW = CAPTION_MAX_WORDS[styleId] ?? 4;
    const maxChars = maxW <= 3 ? 18 : maxW <= 4 ? 26 : 42;
    const pages: Word[][] = [];
    let cur: Word[] = [];
    words.forEach((w, i) => {
      const prev = cur[cur.length - 1];
      const chars = cur.reduce((s, x) => s + x.w.length + 1, 0) + w.w.length;
      if (prev && (cur.length >= maxW || chars > maxChars || w.t - prev.e > 0.5 || lineBreaks.has(i))) { pages.push(cur); cur = []; }
      cur.push(w);
    });
    if (cur.length) pages.push(cur);
    return pages.map((p, i) => {
      const next = pages[i + 1];
      const holdEnd = p[p.length - 1].e + 0.6;
      const end = next ? Math.min(next[0].t, holdEnd) : holdEnd;
      return { text: p.map((w) => w.w).join(' '), startMs: Math.round(p[0].t * 1000), endMs: Math.round(Math.max(end, p[p.length - 1].e) * 1000), words: p };
    });
  }

  /** Words of lines flattened with the indices where a new line begins. */
  static flattenLines(lines: Line[]): { words: Word[]; breaks: Set<number> } {
    const words: Word[] = [], breaks = new Set<number>();
    for (const l of lines) { if (words.length) breaks.add(words.length); words.push(...l.words); }
    return { words, breaks };
  }

  /**
   * Sign stickers: one `sticker-emoji` text clip per dictionary hit, on its own track, held ~1.2 s,
   * never overlapping the previous sticker, alternating sides above the lyric block.
   */
  signStickers(trackId: Id, words: Word[], end: Sec, o: { maxCount?: number; y?: number; hold?: Sec } = {}): Id[] {
    const ids: Id[] = [];
    let busyUntil = 0, side = 0;
    for (const w of words) {
      if (!w.sign || ids.length >= (o.maxCount ?? 24)) continue;
      const s = Math.max(w.t - 0.05, busyUntil + 0.05);
      if (s >= end - 0.3 || s - w.t > 0.4) continue;
      const d = Math.min(o.hold ?? 1.2, end - s);
      if (d < 0.3) continue;
      const x = side++ % 2 ? 70 : 30;
      ids.push(this.addText(trackId, s, d, w.w, 'sticker-emoji', {
        styleOverrides: { sticker: w.sign, x, y: (o.y ?? 0.52) * 100, size: 240, rotate: x > 50 ? 7 : -7, wobble: true },
        transform: { x: x / 100, y: o.y ?? 0.52, scale: 1, rotation: 0 },
        meta: { sign: w.sign, word: w.w },
      }));
      busyUntil = s + d;
    }
    return ids;
  }

  // ------------------------------------------------------------------ house
  /** Handle watermark (house rule: on every export) over the whole timeline, on the top track. */
  addHandle(dur: Sec): Id {
    const t = this.track('text', 'Handle');
    return this.addText(t, 0, Math.max(0.1, dur), this.handle, 'handle-watermark', {
      transform: { ...HANDLE_TRANSFORM }, lang: 'en', meta: { house: 'handle' },
    });
  }

  /** Face centre (source-normalised) near source time `t`, from the face track if analysed. */
  faceAt(assetId: Id, t: Sec): { x: number; y: number } | undefined {
    const ft = this.api.analysis(assetId)?.faceTrack;
    if (!ft?.length) return undefined;
    let best = ft[0];
    for (const f of ft) if (Math.abs(f.t - t) < Math.abs(best.t - t)) best = f;
    return { x: best.box.x + best.box.w / 2, y: best.box.y + best.box.h / 2 };
  }

  /** Simple deterministic pick in [0, n). */
  pick(n: number, salt: number): number { return n <= 0 ? 0 : (hashString(`${this.seed}:${salt}`) % n); }

  done(): S47Command[] { return this.cmds; }
}

/** Ken Burns as keyframed transform (images / b-roll): slow push in or out with a drift. */
export function kenBurns(dur: Sec, i: number, strength = 0.12): Transform {
  const zoomIn = i % 2 === 0;
  const s0 = zoomIn ? 1.04 : 1.04 + strength, s1 = zoomIn ? 1.04 + strength : 1.04;
  const dx = (i % 3 - 1) * 0.015;
  const ease: Easing = 'easeInOut';
  return {
    x: { kf: [{ t: 0, v: 0.5 - dx, ease }, { t: dur, v: 0.5 + dx, ease: 'linear' }] },
    y: 0.5,
    scale: { kf: [{ t: 0, v: s0, ease }, { t: dur, v: s1, ease: 'linear' }] },
    rotation: 0,
  };
}

/** Snap zoom punch: scale `from` → 1 at clip-local `t0` in `dur` (pop ease), e.g. hook-lab 30%. */
export function punchScale(from: number, t0: Sec, dur: Sec, settle = 1): Param<number> {
  return { kf: [{ t: 0, v: t0 > 0 ? settle : from, ease: 'hold' }, ...(t0 > 0 ? [{ t: t0, v: from, ease: 'pop' as Easing }] : []), { t: t0 + dur, v: settle, ease: 'linear' }] };
}

/** Rect crop of the source with aspect `aspect` (w/h in output px) centred on `c` (source-normalised), for a source of size sw×sh. */
export function aspectCrop(sw: number, sh: number, aspect: number, c: { x: number; y: number } = { x: 0.5, y: 0.5 }): Rect {
  const srcAspect = sw / sh;
  let w = 1, h = 1;
  if (srcAspect > aspect) w = aspect / srcAspect; else h = srcAspect / aspect;
  const clamp = (v: number, size: number) => Math.min(1 - size, Math.max(0, v - size / 2));
  return { x: r3(clamp(c.x, w)), y: r3(clamp(c.y, h)), w: r3(w), h: r3(h) };
}

export { r3 };
