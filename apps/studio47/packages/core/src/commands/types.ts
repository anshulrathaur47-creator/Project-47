// The complete Studio47 command set. Every mutation of a Project goes through one of these.
// Templates, the offline command palette and the Claude assistant generate these objects.
//
// Conventions shared by every command:
// - Times are timeline seconds (`Sec`) unless a field says "clip-local".
// - TextClip.words and CaptionClip.cues are CLIP-LOCAL (seconds / ms from the clip start), so a
//   clip keeps its words in sync when moved. Keyframe `t` is clip-local too.
// - Ids are optional on create commands; pass one (e.g. from TemplateApi.newId) to reference the
//   new entity in later commands of the same batch. Created ids are returned in `createdIds`.
// - Locked tracks reject edits that target them; range-wide edits skip them.
// - A command that fails leaves the project untouched (result.ok = false, result.error set).
import type {
  Asset, AssetAnalysis, BrandKit, Caption, Clip, EffectInstance, Easing, Id, Marker, Param, ProjectDefaults,
  Sec, Track, TrackKind, TransitionInstance, Word, CaptionClip, ElementClip, MediaClip, SceneClip, TextClip, Project,
} from '../model.ts';

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] };
type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Clip input for clip.add: any Clip type; `id`, `start`, `effects` are optional. */
export type ClipInput =
  | Optional<MediaClip, 'id' | 'start' | 'effects' | 'in' | 'speed' | 'duration'>
  | Optional<TextClip, 'id' | 'start' | 'effects'>
  | Optional<CaptionClip, 'id' | 'start' | 'effects' | 'mode'>
  | Optional<ElementClip, 'id' | 'start' | 'effects' | 'props'>
  | Optional<SceneClip, 'id' | 'start' | 'effects' | 'props'>;

/** How a clip lands on a track when its target region is already occupied. */
export type PlaceMode =
  /** Free region → place there; occupied → first compatible track where it fits, else a new track. */
  | 'auto'
  /** Cut away whatever is under the new clip on that track (split/trim/remove). */
  | 'overwrite'
  /** Split at the position and ripple everything after it on that track right by the clip duration. */
  | 'insert'
  /** Fail with an error if the region is occupied. */
  | 'strict';

export interface CommandPayloads {
  // ---------------------------------------------------------------- project
  /** Replace the whole project with a fresh one (house defaults). Use on an empty store or "New project". */
  'project.create': { name?: string; aspect?: Project['format']['aspect']; fps?: number; defaults?: Partial<ProjectDefaults>; withTracks?: boolean; id?: Id };
  /** Change canvas: `aspect` picks the 1080-based size; explicit width/height/fps override. Export size follows. */
  'project.setFormat': { aspect?: Project['format']['aspect']; width?: number; height?: number; fps?: number };
  /** Deep-merge project defaults (handle, captionStyle, transitionCycle, safeZone, loudnessLUFS, export). */
  'project.setDefaults': { patch: DeepPartial<ProjectDefaults> };
  /** Merge brand kit fields (handle, colors, logo asset id, font). */
  'project.setBrand': { patch: Partial<BrandKit> };
  /** Rename the project. */
  'project.setName': { name: string };
  /** Increase the export version counter (`_vN`) by one, or set it. */
  'project.bumpVersion': { set?: number };

  // ---------------------------------------------------------------- assets
  /** Register a media asset (id optional; fingerprint defaults to `name:duration`). */
  'asset.add': { asset: Optional<Asset, 'id' | 'fingerprint'> };
  /** Remove an asset, its analysis and (default) every clip that uses it. */
  'asset.remove': { id: Id; removeClips?: boolean };
  /** Patch asset fields (relink uri, duration after probe ...). */
  'asset.update': { id: Id; patch: Partial<Omit<Asset, 'id'>> };
  /** Merge analysis results (words, beats, silences, cuts, faceTrack ...) for an asset; `replace` drops old fields. */
  'analysis.set': { assetId: Id; analysis: Partial<AssetAnalysis>; replace?: boolean };

  // ---------------------------------------------------------------- tracks
  /** Add a track. `index` 0 = bottom; default: on top (overlay/text) or top of its kind group. */
  'track.add': { kind: TrackKind; name?: string; index?: number; id?: Id; props?: Partial<Omit<Track, 'id' | 'kind' | 'clips'>> };
  /** Remove a track and all its clips. */
  'track.remove': { id: Id };
  /** Patch track flags: name, muted, solo, locked, hidden, gainDb, magnetic. */
  'track.update': { id: Id; patch: Partial<Omit<Track, 'id' | 'clips' | 'kind'>> };
  /** Move one track to `index` (0 = bottom) or give the full bottom→top `order` of track ids. */
  'track.reorder': { id?: Id; index?: number; order?: Id[] };

  // ---------------------------------------------------------------- clips
  /**
   * Add any clip. Track: `trackId`, else the first track compatible with the clip (media video/image →
   * video, audio → audio, text/captions → text, element → overlay, scene → video), created if missing.
   * `start` defaults to the end of that track. Media `duration` defaults to the rest of the asset
   * (`(asset.duration - in) / speed`), 5 s for images. See {@link PlaceMode}.
   */
  'clip.add': { clip: ClipInput; trackId?: Id; start?: Sec; mode?: PlaceMode };
  /** Remove clips (and their linked clips unless `withLinked: false`). `ripple`: close the gap on each clip's track (later clips shift left). */
  'clip.remove': { ids: Id[]; ripple?: boolean; withLinked?: boolean };
  /**
   * Move a clip to `start` and/or `trackId`. Linked clips (same `link`) move by the same time delta
   * unless `withLinked: false`. `ripple`: close the gap left behind and insert at the target
   * (magnetic ripple; later clips on the target track shift right). `mode` handles collisions
   * when not rippling (default 'auto').
   */
  'clip.move': { id: Id; start?: Sec; trackId?: Id; ripple?: boolean; mode?: PlaceMode; withLinked?: boolean };
  /**
   * Trim an edge. `edge: 'in'` moves the clip start, `'out'` the clip end. Give `to` (new edge time,
   * timeline seconds) or `delta` (seconds, + = later). Modes: 'normal' (neighbours untouched; clamped
   * at gaps), 'ripple' (later clips on the track follow; for 'in' the start stays put and the content
   * is trimmed), 'roll' (moves the cut between this clip and its touching neighbour). Media is
   * clamped to the source range; at least one frame remains.
   */
  'clip.trim': { id: Id; edge: 'in' | 'out'; to?: Sec; delta?: Sec; mode?: 'normal' | 'ripple' | 'roll' };
  /**
   * Blade at timeline time `at`. Splits `ids`, or every clip crossing `at` on unlocked tracks when
   * ids is omitted. Media in-points follow speed/reverse, text words and caption cues are divided,
   * keyframes are re-based with boundary keys, fades/transition stay on the outer halves.
   * `newIds` (optional) are used for the right halves in order.
   */
  'clip.split': { at: Sec; ids?: Id[]; newIds?: Id[] };
  /** Slip: shift the source content under a fixed clip by `delta` source seconds (media in += delta; text/captions timing shifts -delta). */
  'clip.slip': { id: Id; delta: Sec };
  /** Slide: move the clip by `delta` while the touching neighbours trim to keep the cut sequence (total length unchanged). */
  'clip.slide': { id: Id; delta: Sec };
  /**
   * Change speed (0.1–8) and/or reverse. `keep: 'source'` (default) keeps the same source range, so the
   * timeline duration becomes duration·old/new; `keep: 'duration'` keeps the timeline duration and uses
   * more or less source. `ripple` (default true on magnetic tracks) shifts later clips by the length change.
   * Keyframes are time-scaled with 'source'.
   */
  'clip.setSpeed': { id: Id; speed?: number; reverse?: boolean; keep?: 'source' | 'duration'; ripple?: boolean };
  /** Generic shallow patch of clip fields (not id/type/start/duration — use move/trim for those, unless `allowTiming`). */
  'clip.update': { id: Id; patch: Record<string, unknown>; allowTiming?: boolean };
  /** Duplicate a clip (default: right after the original on the same track, mode 'auto'). */
  'clip.duplicate': { id: Id; start?: Sec; trackId?: Id; newId?: Id; mode?: PlaceMode };
  /** Put clips in a selection group (`meta.group`); `groupId: null` ungroups. */
  'clip.group': { ids: Id[]; groupId?: Id | null };
  /** Link clips (A/V link: they move, split and delete together); `linkId: null` unlinks. */
  'clip.link': { ids: Id[]; linkId?: Id | null };

  // ---------------------------------------------------------------- text / captions
  /** Set text clip content. Words (clip-local) re-time to the new text when counts differ. */
  'text.set': { id: Id; text?: string; words?: Word[]; keyWords?: string[]; lang?: TextClip['lang']; styleId?: string; styleOverrides?: Record<string, unknown> };
  /** Replace caption cues (clip-local ms), optionally mode/style. */
  'captions.setCues': { id: Id; cues: Caption[]; mode?: CaptionClip['mode']; styleId?: string };

  // ---------------------------------------------------------------- effects
  /** Add an effect instance to a clip (at `index`, default last). */
  'effect.add': { clipId: Id; effect: Optional<EffectInstance, 'id' | 'enabled' | 'params'>; index?: number };
  /** Remove an effect instance by its id. */
  'effect.remove': { clipId: Id; id: Id };
  /** Merge params into an effect instance and/or toggle `enabled`. */
  'effect.update': { clipId: Id; id: Id; params?: Record<string, Param<unknown>>; enabled?: boolean };
  /** Move an effect instance to `index` in the clip's chain. */
  'effect.reorder': { clipId: Id; id: Id; index: number };

  // ---------------------------------------------------------------- transitions
  /**
   * Set the transition into `clipId` (owned by the INCOMING clip). Centred on the cut: it runs from
   * start - duration/2 to start + duration/2. Duration is clamped to the shorter of the clip and its
   * touching previous clip, so two transitions on one clip never overlap.
   */
  'transition.set': { clipId: Id; transition: Optional<TransitionInstance, 'duration' | 'params' | 'sfx'> };
  /** Remove the incoming transition of `clipId`. */
  'transition.clear': { clipId: Id };

  // ---------------------------------------------------------------- keyframes / params
  /**
   * Add (or replace at the same time) a keyframe at clip-local `t` on a param path, e.g.
   * `transform.scale`, `opacity`, `gainDb`, `crop`, `props.color`, `effects.<effectInstanceId>.params.amount`.
   * A static param becomes keyframed (its old value is kept as a key at t=0 unless `t` is 0).
   */
  'keyframe.add': { clipId: Id; path: string; t: Sec; v: unknown; ease?: Easing };
  /** Remove the keyframe at clip-local `t`. Removing the last key makes the param static again. */
  'keyframe.remove': { clipId: Id; path: string; t: Sec };
  /** Change the keyframe at clip-local `t`: new time, value and/or ease. */
  'keyframe.update': { clipId: Id; path: string; t: Sec; patch: { t?: Sec; v?: unknown; ease?: Easing } };
  /** Set a param path to a static value (drops keyframes). */
  'param.set': { clipId: Id; path: string; value: unknown };

  // ---------------------------------------------------------------- markers
  /** Add a timeline marker (beat, downbeat, cut, note, chapter). */
  'marker.add': { t: Sec; kind: Marker['kind']; label?: string; id?: Id };
  /** Add many markers at once (e.g. all beats). `replaceKind` first removes existing markers of that kind. */
  'marker.addMany': { markers: Optional<Marker, 'id'>[]; replaceKind?: Marker['kind'] };
  /** Remove markers by id. */
  'marker.remove': { ids: Id[] };
  /** Patch a marker. */
  'marker.update': { id: Id; patch: Partial<Omit<Marker, 'id'>> };

  // ---------------------------------------------------------------- ranges
  /**
   * Delete the time range [start, end) across tracks (default: every unlocked track). Clips are split
   * at the edges. `ripple` (default true) shifts everything after `end` left by the range length, so
   * the timeline closes up; markers inside are removed and later ones shift. Used by silence cut and
   * transcript editing.
   */
  'deleteRange': { start: Sec; end: Sec; trackIds?: Id[]; ripple?: boolean };
  /** Delete several ranges at once (processed last-to-first so earlier times stay valid). */
  'deleteRanges': { ranges: [Sec, Sec][]; trackIds?: Id[]; ripple?: boolean };
  /** Insert empty time at `at` (clips crossing it are split), shifting later clips and markers right. Magnetic tracks are left unchanged (they never hold gaps). */
  'insertGap': { at: Sec; duration: Sec; trackIds?: Id[] };
}

export type CommandType = keyof CommandPayloads;
/** Typed command union. Assignable to the model's `Command`. */
export type S47Command = { [K in CommandType]: { type: K; payload: CommandPayloads[K]; label: string } }[CommandType];
export type CommandOf<K extends CommandType> = { type: K; payload: CommandPayloads[K]; label: string };

export interface CommandTypeInfo {
  /** Group for UI menus and docs. */
  group: 'project' | 'asset' | 'track' | 'clip' | 'text' | 'effect' | 'transition' | 'keyframe' | 'marker' | 'range';
  /** One-line description (shown to the assistant). */
  doc: string;
  /** Payload fields → short description. `?` marks optional fields. */
  payload: Record<string, string>;
  /** Whether the command can change the timeline length / clip timing (ripple-aware). */
  timing: boolean;
}

/** Runtime catalogue of every command, with payload docs. Keep in sync with {@link CommandPayloads}. */
export const COMMAND_TYPES: { readonly [K in CommandType]: CommandTypeInfo } = {
  'project.create': { group: 'project', timing: true, doc: 'Start a fresh project with house defaults.', payload: { 'name?': 'project name', 'aspect?': "'9:16'|'16:9'|'1:1'|'4:5'", 'fps?': 'frames per second (30)', 'defaults?': 'partial ProjectDefaults', 'withTracks?': 'create the 4 standard tracks (true)', 'id?': 'project id' } },
  'project.setFormat': { group: 'project', timing: false, doc: 'Change canvas aspect/size/fps.', payload: { 'aspect?': 'aspect preset', 'width?': 'px', 'height?': 'px', 'fps?': 'fps' } },
  'project.setDefaults': { group: 'project', timing: false, doc: 'Deep-merge project defaults.', payload: { patch: 'partial ProjectDefaults (safeZone/export merge per key)' } },
  'project.setBrand': { group: 'project', timing: false, doc: 'Merge brand kit fields.', payload: { patch: 'partial BrandKit' } },
  'project.setName': { group: 'project', timing: false, doc: 'Rename the project.', payload: { name: 'new name' } },
  'project.bumpVersion': { group: 'project', timing: false, doc: 'Increment (or set) the export version counter.', payload: { 'set?': 'explicit version' } },
  'asset.add': { group: 'asset', timing: false, doc: 'Register a media asset.', payload: { asset: 'Asset without id (kind, name, uri, duration, width, height, fps, hasAudio)' } },
  'asset.remove': { group: 'asset', timing: true, doc: 'Remove an asset (and its clips by default).', payload: { id: 'asset id', 'removeClips?': 'also remove clips (true)' } },
  'asset.update': { group: 'asset', timing: false, doc: 'Patch asset fields.', payload: { id: 'asset id', patch: 'partial Asset' } },
  'analysis.set': { group: 'asset', timing: false, doc: 'Merge analysis (words, beats, silences, cuts, faces...) for an asset.', payload: { assetId: 'asset id', analysis: 'partial AssetAnalysis', 'replace?': 'replace instead of merge' } },
  'track.add': { group: 'track', timing: false, doc: 'Add a track.', payload: { kind: "'video'|'audio'|'text'|'overlay'|'adjustment'", 'name?': 'name', 'index?': '0 = bottom', 'id?': 'track id', 'props?': 'muted/solo/locked/hidden/gainDb/magnetic' } },
  'track.remove': { group: 'track', timing: true, doc: 'Remove a track and its clips.', payload: { id: 'track id' } },
  'track.update': { group: 'track', timing: false, doc: 'Patch track flags.', payload: { id: 'track id', patch: 'name/muted/solo/locked/hidden/gainDb/magnetic' } },
  'track.reorder': { group: 'track', timing: false, doc: 'Reorder tracks.', payload: { 'id?': 'track to move', 'index?': 'target index (0 = bottom)', 'order?': 'all track ids bottom→top' } },
  'clip.add': { group: 'clip', timing: true, doc: 'Add any clip (media/text/captions/element/scene), auto-placed.', payload: { clip: 'clip fields incl. type', 'trackId?': 'target track', 'start?': 'timeline s (default: end of track)', 'mode?': "'auto'|'overwrite'|'insert'|'strict'" } },
  'clip.remove': { group: 'clip', timing: true, doc: 'Remove clips, optionally rippling.', payload: { ids: 'clip ids', 'ripple?': 'close gaps', 'withLinked?': 'also remove linked clips (true)' } },
  'clip.move': { group: 'clip', timing: true, doc: 'Move a clip in time and/or to another track.', payload: { id: 'clip id', 'start?': 'new start s', 'trackId?': 'target track', 'ripple?': 'magnetic ripple move', 'mode?': 'collision mode', 'withLinked?': 'move linked clips (true)' } },
  'clip.trim': { group: 'clip', timing: true, doc: 'Trim the in or out edge (normal/ripple/roll).', payload: { id: 'clip id', edge: "'in'|'out'", 'to?': 'new edge time s', 'delta?': 'edge shift s', 'mode?': "'normal'|'ripple'|'roll'" } },
  'clip.split': { group: 'clip', timing: true, doc: 'Blade clips at a time.', payload: { at: 'timeline s', 'ids?': 'clips (default all crossing)', 'newIds?': 'ids for right halves' } },
  'clip.slip': { group: 'clip', timing: false, doc: 'Shift source content inside a fixed clip.', payload: { id: 'clip id', delta: 'source seconds' } },
  'clip.slide': { group: 'clip', timing: true, doc: 'Move a clip between its neighbours, trimming them.', payload: { id: 'clip id', delta: 'seconds' } },
  'clip.setSpeed': { group: 'clip', timing: true, doc: 'Change speed / reverse.', payload: { id: 'clip id', 'speed?': '0.1-8', 'reverse?': 'play backwards', "keep?": "'source' (default) | 'duration'", 'ripple?': 'shift later clips' } },
  'clip.update': { group: 'clip', timing: false, doc: 'Generic shallow patch of clip fields.', payload: { id: 'clip id', patch: 'fields', 'allowTiming?': 'allow start/duration' } },
  'clip.duplicate': { group: 'clip', timing: true, doc: 'Duplicate a clip.', payload: { id: 'clip id', 'start?': 'start s', 'trackId?': 'track', 'newId?': 'id', 'mode?': 'collision mode' } },
  'clip.group': { group: 'clip', timing: false, doc: 'Group clips for selection (meta.group).', payload: { ids: 'clip ids', 'groupId?': 'group id or null to ungroup' } },
  'clip.link': { group: 'clip', timing: false, doc: 'Link clips A/V (move/split/delete together).', payload: { ids: 'clip ids', 'linkId?': 'link id or null to unlink' } },
  'text.set': { group: 'text', timing: false, doc: 'Set text clip text/words/style.', payload: { id: 'text clip id', 'text?': 'text', 'words?': 'clip-local words', 'keyWords?': 'highlighted words', 'lang?': "'hi'|'en'|'hinglish'", 'styleId?': 'caption/text style', 'styleOverrides?': 'style props' } },
  'captions.setCues': { group: 'text', timing: false, doc: 'Replace caption cues.', payload: { id: 'captions clip id', cues: 'Caption[] (clip-local ms)', 'mode?': "'word'|'line'|'karaoke'", 'styleId?': 'style' } },
  'effect.add': { group: 'effect', timing: false, doc: 'Add an effect to a clip.', payload: { clipId: 'clip id', effect: '{effectId, params?, enabled?, id?}', 'index?': 'position' } },
  'effect.remove': { group: 'effect', timing: false, doc: 'Remove an effect instance.', payload: { clipId: 'clip id', id: 'effect instance id' } },
  'effect.update': { group: 'effect', timing: false, doc: 'Change effect params / enabled.', payload: { clipId: 'clip id', id: 'effect instance id', 'params?': 'merged params', 'enabled?': 'on/off' } },
  'effect.reorder': { group: 'effect', timing: false, doc: 'Reorder an effect in the chain.', payload: { clipId: 'clip id', id: 'effect instance id', index: 'new index' } },
  'transition.set': { group: 'transition', timing: false, doc: 'Set the incoming transition of a clip (centred on its start).', payload: { clipId: 'incoming clip id', transition: '{transitionId, duration?, params?, sfx?}' } },
  'transition.clear': { group: 'transition', timing: false, doc: 'Remove the incoming transition.', payload: { clipId: 'clip id' } },
  'keyframe.add': { group: 'keyframe', timing: false, doc: 'Add/replace a keyframe on a param path.', payload: { clipId: 'clip id', path: "e.g. 'transform.scale', 'effects.<id>.params.amount'", t: 'clip-local s', v: 'value', 'ease?': 'Easing (linear)' } },
  'keyframe.remove': { group: 'keyframe', timing: false, doc: 'Remove a keyframe.', payload: { clipId: 'clip id', path: 'param path', t: 'clip-local s' } },
  'keyframe.update': { group: 'keyframe', timing: false, doc: 'Change a keyframe time/value/ease.', payload: { clipId: 'clip id', path: 'param path', t: 'current clip-local s', patch: '{t?, v?, ease?}' } },
  'param.set': { group: 'keyframe', timing: false, doc: 'Set a param to a static value (drops keyframes).', payload: { clipId: 'clip id', path: 'param path', value: 'value' } },
  'marker.add': { group: 'marker', timing: false, doc: 'Add a marker.', payload: { t: 'timeline s', kind: "'beat'|'downbeat'|'cut'|'note'|'chapter'", 'label?': 'label', 'id?': 'id' } },
  'marker.addMany': { group: 'marker', timing: false, doc: 'Add many markers (e.g. beats).', payload: { markers: 'Marker[] without ids', 'replaceKind?': 'remove this kind first' } },
  'marker.remove': { group: 'marker', timing: false, doc: 'Remove markers.', payload: { ids: 'marker ids' } },
  'marker.update': { group: 'marker', timing: false, doc: 'Patch a marker.', payload: { id: 'marker id', patch: '{t?, kind?, label?}' } },
  'deleteRange': { group: 'range', timing: true, doc: 'Ripple-delete a time range across tracks.', payload: { start: 's', end: 's', 'trackIds?': 'tracks (all unlocked)', 'ripple?': 'close up (true)' } },
  'deleteRanges': { group: 'range', timing: true, doc: 'Delete many ranges (silence cut, transcript edit).', payload: { ranges: '[start,end][]', 'trackIds?': 'tracks', 'ripple?': 'close up (true)' } },
  'insertGap': { group: 'range', timing: true, doc: 'Insert empty time, shifting later clips right.', payload: { at: 's', duration: 's', 'trackIds?': 'tracks (all unlocked)' } },
};

/** Build a typed command with a default label (the command type) — handy for templates. */
export function cmd<K extends CommandType>(type: K, payload: CommandPayloads[K], label?: string): CommandOf<K> {
  return { type, payload, label: label ?? defaultLabel(type) };
}
/** Hinglish-friendly default undo labels. */
export function defaultLabel(type: CommandType | string): string {
  const map: Record<string, string> = {
    'clip.add': 'Clip add kiya', 'clip.remove': 'Clip delete kiya', 'clip.move': 'Clip move kiya', 'clip.trim': 'Trim',
    'clip.split': 'Split', 'clip.setSpeed': 'Speed change', 'deleteRange': 'Range delete', 'deleteRanges': 'Silence cut',
    'transition.set': 'Transition lagaya', 'effect.add': 'Effect lagaya', 'text.set': 'Text badla', 'keyframe.add': 'Keyframe add',
  };
  return map[type] ?? type;
}
export function isCommandType(t: string): t is CommandType { return Object.prototype.hasOwnProperty.call(COMMAND_TYPES, t); }

// re-export for consumers that only import the commands module
export type { Clip };
