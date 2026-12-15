// Mix planning: project → voices (one per audible clip / SFX cue) with exact source mapping and a
// timeline gain envelope (clip gain keyframes × fades × crossfades × ducking). The plan is pure
// data, shared by the OfflineAudioContext export, the live AudioContext preview and the pure PCM
// mixer used in tests, so all three render the same mix.
import { resolveParam, type Id, type MediaClip, type Project, type Sec, type SfxCue, type Track } from '@s47/core';
import { dbToGain } from '../dsp/util.ts';
import { multiplyEnvelopes, sampleEnvelope, simplifyEnvelope, type Envelope } from './envelope.ts';
import { AUTO_FADE, fadeEnvelope } from './fades.ts';

export type TrackRole = 'speech' | 'music' | 'sfx' | 'other';

/** Id of the virtual track that carries SFX cues. */
export const SFX_TRACK_ID = '__sfx__';

export interface MixVoice {
  /** Clip id, or `cue:<index>` for SFX cues. */
  id: string;
  kind: 'clip' | 'sfx';
  trackId: Id;
  /** Buffer key: the asset id for clips, `sfx:<sfxId>` for cues. */
  key: string;
  assetId?: Id;
  sfxId?: string;
  /** Timeline window the voice sounds in (includes crossfade extensions). */
  start: Sec; end: Sec;
  /** Source time (s) at `start`. Forward voices advance by `rate` per timeline second, reversed ones go back. */
  srcAt: Sec;
  /** Playback rate (clip speed). Pitch follows the rate (tape-style varispeed). */
  rate: number;
  reverse: boolean;
  /** Timeline-time gain envelope (linear): clip gain × fades × crossfades × ducking. Excludes track gain. */
  envelope: Envelope;
  /** Stereo position −1..1 (0 = centre, mono sources are copied to both channels). */
  pan: number;
}

export interface MixTrack {
  id: Id; name: string; gainDb: number; muted: boolean; solo: boolean;
  /** Not muted and (no solo anywhere or soloed). */
  audible: boolean;
  role: TrackRole; pan: number;
}

export interface MixPlan {
  /** Timeline range rendered: output sample 0 is `range[0]`. */
  range: [Sec, Sec];
  voices: MixVoice[];
  tracks: MixTrack[];
  /** Ducking envelope applied to music voices (empty when ducking is off). */
  duck: Envelope;
  /** Timeline speech activity used for ducking. */
  speech: [Sec, Sec][];
  warnings: string[];
}

export interface PlanOptions {
  /** Timeline range (default [0, project end incl. audio]). */
  range?: [Sec, Sec];
  /** Keep voices of muted / non-solo tracks (live preview toggles them through track gain). */
  includeInaudible?: boolean;
  /** Auto fade at cuts (s). Default 0.03; 0 disables. */
  autoFade?: Sec;
  /** Equal-power audio crossfades under video transitions. Default true. */
  crossfades?: boolean;
  /** Exact source durations (s) per asset id, e.g. from decoded buffers (falls back to `asset.duration`). */
  sourceDurations?: Record<Id, Sec>;
  /** SFX cues to add (on the virtual SFX track). */
  cues?: SfxCue[];
  /** Duration (s) per `sfxId`, needed to place cue voices (default 2 s). */
  sfxDurations?: Record<string, Sec>;
  /** Track roles (see `classifyTracks`); defaults to 'other'. */
  roles?: Record<Id, TrackRole>;
}

const EPS = 1e-6;
const trackPan = (t: Track): number => { const p = (t as Track & { pan?: number }).pan; return typeof p === 'number' && Number.isFinite(p) ? Math.max(-1, Math.min(1, p)) : 0; };
const clipPan = (c: MediaClip): number => { const p = (c.meta as { pan?: unknown } | undefined)?.pan; return typeof p === 'number' && Number.isFinite(p) ? Math.max(-1, Math.min(1, p)) : 0; };

function producesAudio(p: Project, c: MediaClip): boolean {
  const a = p.assets[c.assetId];
  return !!a && c.freezeAt === undefined && (a.kind === 'audio' || (a.kind === 'video' && a.hasAudio !== false));
}

/** End of the last audio-producing clip or cue. */
export function audioEnd(p: Project, cues: SfxCue[] = [], sfxDurations: Record<string, Sec> = {}): Sec {
  let end = 0;
  for (const tr of p.tracks) for (const c of tr.clips) if (c.type === 'media' && producesAudio(p, c)) end = Math.max(end, c.start + c.duration);
  for (const q of cues) end = Math.max(end, q.t + (sfxDurations[q.sfxId] ?? 0));
  return end;
}

interface Seg { clip: MediaClip; track: Track; start: Sec; end: Sec; srcIn: Sec; srcEnd: Sec; speed: number; reverse: boolean; dur: Sec | undefined }

/**
 * Build the mix plan. Mirrors core `evaluateAudio` semantics (muted tracks skipped, solo wins,
 * freeze frames silent, video clips with `hasAudio !== false` sound) and adds the mixing details:
 * - auto fades of `autoFade` at every cut: where a clip is trimmed (source in > 0 or out before
 *   the source end) or butts against another clip on its track; explicit `fadeIn/fadeOut` win when longer;
 * - equal-power crossfades centred on each video transition, using source handles on both sides
 *   (shrunk to what the handles allow; plain cut fades when there are none);
 * - speed as playback rate (pitch follows) and reverse as reversed source reading;
 * - clip gain keyframes sampled every 10 ms (exact for constant gain).
 */
export function planMix(project: Project, opts: PlanOptions = {}): MixPlan {
  const autoFade = Math.max(0, opts.autoFade ?? AUTO_FADE);
  const roles = opts.roles ?? {};
  const warnings: string[] = [];
  const anySolo = project.tracks.some((t) => t.solo && t.kind !== 'text' && t.kind !== 'adjustment');
  const tracks: MixTrack[] = project.tracks.filter((t) => t.kind === 'audio' || t.kind === 'video').map((t) => ({
    id: t.id, name: t.name, gainDb: t.gainDb ?? 0, muted: !!t.muted, solo: !!t.solo,
    audible: !t.muted && (!anySolo || !!t.solo), role: roles[t.id] ?? 'other', pan: trackPan(t),
  }));
  if (opts.cues?.length) tracks.push({ id: SFX_TRACK_ID, name: 'SFX', gainDb: 0, muted: false, solo: false, audible: !anySolo, role: 'sfx', pan: 0 });
  const audible = new Set(tracks.filter((t) => t.audible).map((t) => t.id));
  const range: [Sec, Sec] = opts.range ?? [0, audioEnd(project, opts.cues, opts.sfxDurations)];

  // 1. segments per track (sorted by start)
  const byTrack = new Map<Id, Seg[]>();
  for (const tr of project.tracks) {
    if (tr.kind !== 'audio' && tr.kind !== 'video') continue;
    if (!opts.includeInaudible && !audible.has(tr.id)) continue;
    const segs: Seg[] = [];
    for (const c of tr.clips) {
      if (c.type !== 'media' || !producesAudio(project, c) || !(c.duration > 0)) continue;
      const speed = c.speed > 0 ? c.speed : 1;
      const dur = opts.sourceDurations?.[c.assetId] ?? project.assets[c.assetId]?.duration;
      segs.push({ clip: c, track: tr, start: c.start, end: c.start + c.duration, srcIn: c.in, srcEnd: c.in + c.duration * speed, speed, reverse: !!c.reverse, dur });
    }
    segs.sort((a, b) => a.start - b.start);
    byTrack.set(tr.id, segs);
  }

  // 2. voices
  const voices: MixVoice[] = [];
  for (const [trackId, segs] of byTrack) {
    // crossfade extents per boundary (index of the incoming segment)
    const ext = segs.map(() => ({ before: 0, after: 0, xIn: 0, xOut: 0 }));
    for (let i = 1; i < segs.length; i++) {
      const A = segs[i - 1], B = segs[i];
      const d = B.clip.transitionIn?.duration ?? 0;
      if (opts.crossfades === false || !(d > 0) || Math.abs(A.end - B.start) > 1e-4) continue;
      const h = d / 2;
      // handle before B's in-point and past A's out-point (in timeline seconds)
      const hb = Math.max(0, Math.min(h, B.reverse ? (B.dur !== undefined ? (B.dur - B.srcEnd) / B.speed : 0) : B.srcIn / B.speed));
      const ha = Math.max(0, Math.min(h, A.reverse ? A.srcIn / A.speed : A.dur !== undefined ? (A.dur - A.srcEnd) / A.speed : 0));
      const span = ha + hb;
      if (span < 2 * autoFade || span < 0.01) continue; // no usable handles: plain cut fades
      ext[i].before = hb; ext[i].xIn = span;
      ext[i - 1].after = ha; ext[i - 1].xOut = span;
    }
    segs.forEach((s, i) => {
      const c = s.clip;
      const start = s.start - ext[i].before, end = s.end + ext[i].after;
      const srcAt = s.reverse ? s.srcEnd + ext[i].before * s.speed : s.srcIn - ext[i].before * s.speed;
      // a cut is where the source was trimmed or another clip butts against this one
      const prev = segs[i - 1], next = segs[i + 1];
      const headTrim = s.reverse ? (s.dur === undefined || s.srcEnd < s.dur - 1e-3) : s.srcIn > 1e-3;
      const tailTrim = s.reverse ? s.srcIn > 1e-3 : (s.dur === undefined || s.srcEnd < s.dur - 1e-3);
      const headCut = headTrim || (!!prev && Math.abs(prev.end - s.start) < 1e-4);
      const tailCut = tailTrim || (!!next && Math.abs(next.start - s.end) < 1e-4);
      const fadeIn = Math.max(c.fadeIn ?? 0, headCut ? autoFade : 0);
      const fadeOut = Math.max(c.fadeOut ?? 0, tailCut ? autoFade : 0);
      const fades = fadeEnvelope({
        start, end,
        ...(ext[i].xIn > 0 ? { xfadeIn: Math.max(ext[i].xIn, c.fadeIn ?? 0) } : { fadeIn }),
        ...(ext[i].xOut > 0 ? { xfadeOut: Math.max(ext[i].xOut, c.fadeOut ?? 0) } : { fadeOut }),
      });
      const gp = c.gainDb ?? 0;
      const gainEnv: Envelope = typeof gp === 'number'
        ? [[start, dbToGain(gp)]]
        : simplifyEnvelope(sampleEnvelope((t) => dbToGain(resolveParam(gp, t - c.start, 0)), start, end, 0.01));
      const envelope = multiplyEnvelopes([gainEnv, fades], start, end);
      if (end <= range[0] + EPS || start >= range[1] - EPS) return;
      if (s.dur !== undefined && !s.reverse && s.srcIn >= s.dur) { warnings.push(`clip ${c.id} starts past the end of its source`); return; }
      voices.push({ id: c.id, kind: 'clip', trackId, key: c.assetId, assetId: c.assetId, start, end, srcAt, rate: s.speed, reverse: s.reverse, envelope, pan: clipPan(c) });
    });
  }
  // 3. SFX cues
  (opts.cues ?? []).forEach((q, i) => {
    if (!(q.gain > 0) || !q.sfxId || q.sfxId === 'none') return;
    const len = opts.sfxDurations?.[q.sfxId] ?? 2;
    const start = q.t, end = q.t + len;
    if (end <= range[0] + EPS || start >= range[1] - EPS) return;
    voices.push({ id: `cue:${i}`, kind: 'sfx', trackId: SFX_TRACK_ID, key: `sfx:${q.sfxId}`, sfxId: q.sfxId, start, end, srcAt: 0, rate: 1, reverse: false, envelope: [[start, q.gain]], pan: 0 });
  });
  voices.sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1));
  return { range, voices, tracks, duck: [], speech: [], warnings };
}

/** Source time (s) a voice reads at timeline time t. */
export function voiceSourceTime(v: MixVoice, t: Sec): Sec {
  return v.reverse ? v.srcAt - (t - v.start) * v.rate : v.srcAt + (t - v.start) * v.rate;
}

/** Linear track gain for a voice's track (0 when the track is inaudible). */
export function trackGainOf(plan: MixPlan, trackId: Id): number {
  const t = plan.tracks.find((x) => x.id === trackId);
  if (!t) return 1;
  return t.audible ? dbToGain(t.gainDb) : 0;
}
