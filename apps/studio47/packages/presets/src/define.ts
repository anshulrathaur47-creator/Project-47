// Template definition helpers and the shared scaffolds (song setup, shot tracks, talking-head edit).
import type { Hex, Id, JSONSchema, Line, S47Command, Sec, Template, TemplateApi, TemplateInput, Transform, Word } from '@s47/core';
import {
  ReelBuilder, kenBurns, beatGrid, snapToBeat, shotsFromCuts, vNum, vStr, aslCuts, look, r3,
  type EffectSpec, type PresetApi, type TransitionPlanOpts,
} from './builder.ts';
import { CAMERA_CYCLE, cameraMove, moveToKeyframedTransform, type CameraAngle } from './house.ts';
import type { CaptionStyleId, LookId, TransitionId } from './ids.ts';

export type TemplateCategory = 'song' | 'talking-head' | 'music-beat' | 'generator' | 'special';

/** Gallery metadata for one template (UI thumbnails, search, "came from skill X"). */
export interface TemplateMeta {
  id: string;
  /** English name. */
  name: string;
  /** Hinglish subtitle shown under the name. */
  hinglish: string;
  /** One-line Hinglish pitch for the gallery card. */
  oneLiner: string;
  category: TemplateCategory;
  tags: string[];
  aspect: Template['aspect'];
  requires: Template['requires'];
  /** Gallery thumb: emoji + two colours (background, accent). */
  emoji: string;
  thumb: [Hex, Hex];
  /** Skill names (from the @s47/assets skills index) this template realises. */
  skills: string[];
  /** Caption style / transitions / looks the template uses by default (for the gallery chips). */
  captionStyle?: CaptionStyleId;
  transitions?: TransitionId[];
  look?: LookId;
  /** Needs footage? false = generator that works from text alone. */
  needsMedia: boolean;
  /** Optional / experimental template (hidden behind a toggle). */
  optional?: boolean;
}

export interface PresetTemplate extends Template { meta: TemplateMeta }

/** Build a registry Template from metadata + a build function on a {@link ReelBuilder}. */
export function defineTemplate(meta: TemplateMeta, inputs: JSONSchema, build: (b: ReelBuilder) => void): PresetTemplate {
  return {
    id: meta.id,
    name: `${meta.name} · ${meta.hinglish}`,
    tags: meta.tags,
    aspect: meta.aspect,
    inputs,
    requires: meta.requires,
    meta,
    build(input: TemplateInput, api: TemplateApi): S47Command[] {
      const b = new ReelBuilder(meta.id, { media: input?.media ?? [], audio: input?.audio, values: input?.values ?? {} }, api as PresetApi);
      build(b);
      return b.done();
    },
  };
}

// ------------------------------------------------------------------------------------------------
// shots on a visual track
// ------------------------------------------------------------------------------------------------

export interface Shot { start: Sec; end: Sec; angle?: CameraAngle; transform?: Transform; effects?: EffectSpec[]; assetIndex?: number; in?: Sec }

/** Palette for element-only shots (no footage): deep night gradients. */
const BG_PALETTES: [Hex, Hex][] = [['#1A0B2E', '#FF3D7F'], ['#0B132B', '#3D6BFF'], ['#14110F', '#FFB800'], ['#06231D', '#2EE59D'], ['#2B0F1E', '#FF7AD9']];

/**
 * Fill a visual track with shots. With footage: media cycled through the picked assets, in-points
 * spread so repeats show new moments, camera move per shot (angle cycle or Ken Burns). Without
 * footage: gradient `titlecard` backgrounds, so transitions and the layout still work.
 */
export function addShots(b: ReelBuilder, trackId: Id, shots: Shot[], o: {
  effects?: EffectSpec[]; camera?: 'cycle' | 'ken-burns' | 'static'; drift?: number; title?: string; mute?: boolean;
} = {}): Id[] {
  const visuals = b.media('visual');
  const used = new Map<Id, Sec>();
  return shots.map((s, i) => {
    const dur = r3(s.end - s.start);
    if (!visuals.length) {
      const [bg, accent] = BG_PALETTES[(i + b.pick(BG_PALETTES.length, 3)) % BG_PALETTES.length];
      return b.addElement(trackId, 'titlecard', s.start, dur, { variant: 'gradient', background: bg, accent, grid: true, text: '' }, {
        transform: kenBurns(dur, i, 0.06), effects: [...(o.effects ?? []), ...(s.effects ?? [])],
      });
    }
    const a = visuals[(s.assetIndex ?? i) % visuals.length];
    let inP = s.in ?? 0;
    if (s.in === undefined && a.kind === 'video' && a.duration) {
      const room = Math.max(0, a.duration - dur);
      const last = used.get(a.id) ?? -1;
      inP = room > 0 ? r3(((last + 1.37 + (i * 0.618) % 1) % (room + 1e-6))) : 0;
      inP = Math.min(room, inP);
      used.set(a.id, inP);
    }
    let transform = s.transform;
    if (!transform) {
      if (o.camera === 'cycle') {
        const angle = s.angle ?? CAMERA_CYCLE[i % CAMERA_CYCLE.length];
        transform = moveToKeyframedTransform(cameraMove(angle, dur, b.faceAt(a.id, inP + dur / 2), o.drift ?? 1));
      } else if (o.camera === 'static') transform = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };
      else transform = kenBurns(dur, i, a.kind === 'image' ? 0.14 : 0.08);
    }
    return b.addMedia(trackId, a.id, s.start, dur, {
      in: inP, transform, effects: [...(o.effects ?? []), ...(s.effects ?? [])], mute: o.mute ?? true,
      meta: s.angle || o.camera === 'cycle' ? { camera: s.angle ?? CAMERA_CYCLE[i % CAMERA_CYCLE.length] } : undefined,
    });
  });
}

// ------------------------------------------------------------------------------------------------
// song scaffold
// ------------------------------------------------------------------------------------------------

export interface SongCtx {
  audioId?: Id; dur: Sec; songStart: Sec; lines: Line[]; words: Word[]; breaks: Set<number>;
  beats: Sec[]; downbeats: Sec[]; bpm: number;
}

/** Shared song setup: length, lyric lines (aligned), marked words, beats (analysis or bpm grid). */
export function songContext(b: ReelBuilder, fallbackDur = 15): SongCtx {
  const audioId = b.input.audio && b.asset(b.input.audio) ? b.input.audio : undefined;
  const songStart = Math.max(0, vNum(b.values, 'songStart', 0));
  const maxD = vNum(b.values, 'maxDuration', 60);
  const aDur = audioId ? (b.asset(audioId)?.duration ?? fallbackDur) - songStart : vNum(b.values, 'duration', fallbackDur);
  const dur = r3(Math.max(2, Math.min(maxD, aDur)));
  const lines = b.songLines(audioId, songStart, dur);
  const flat = ReelBuilder.flattenLines(lines);
  const keyWords = (vStr(b.values, 'keyWords', '')).split(/[,\s]+/).filter(Boolean);
  const words = b.markWords(flat.words, keyWords);
  const an = audioId ? b.api.analysis(audioId) : undefined;
  const bpm = an?.bpm ?? vNum(b.values, 'bpm', 100);
  const shift = (xs: readonly Sec[]) => xs.map((t) => r3(t - songStart)).filter((t) => t >= 0 && t < dur);
  const beats = an?.beats?.length ? shift(an.beats) : beatGrid(bpm, dur);
  const downbeats = an?.downbeats?.length ? shift(an.downbeats) : beats.filter((_, i) => i % 4 === 0);
  return { audioId, dur, songStart, lines, words, breaks: flat.breaks, beats, downbeats, bpm };
}

/** Story-beat cuts for a song: one per lyric line (snapped to the beat), long lines split once on a beat. */
export function lineCuts(s: SongCtx, o: { splitOver?: Sec; minShot?: Sec } = {}): Sec[] {
  const minShot = o.minShot ?? 0.6;
  const cuts: Sec[] = [0];
  const add = (t: Sec) => { if (t - cuts[cuts.length - 1] >= minShot && s.dur - t >= minShot) cuts.push(r3(t)); };
  s.lines.forEach((l, i) => {
    add(snapToBeat(l.start, s.beats, 0.15));
    const nextStart = s.lines[i + 1]?.start ?? s.dur;
    const span = nextStart - l.start;
    if (span > (o.splitOver ?? 3.2)) add(snapToBeat(l.start + span / 2, s.beats, 0.35));
  });
  // a long instrumental tail gets a cut every ~3 s on the beat
  let last = cuts[cuts.length - 1];
  while (s.dur - last > 4) { add(snapToBeat(last + 3, s.beats, 0.3)); if (cuts[cuts.length - 1] === last) break; last = cuts[cuts.length - 1]; }
  return cuts;
}

/** Cuts for a talking head / VO: average shot length in [min, max], snapped to word ends. */
export function speechCuts(words: Word[], end: Sec, min: Sec, max: Sec, seed: number): Sec[] {
  return aslCuts(end, min, max, words.map((w) => w.e), seed);
}

export { shotsFromCuts, look };

/** Transition options in one place so templates read as data. */
export const TR = (cycle: TransitionId[], maxKinds?: number, extra: Partial<TransitionPlanOpts> = {}): TransitionPlanOpts => ({ cycle, maxKinds: maxKinds ?? cycle.length, ...extra });
