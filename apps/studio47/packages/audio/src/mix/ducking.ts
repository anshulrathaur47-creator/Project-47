// Ducking (BRIEF §1.7): music −12 dB under speech, attack 80 ms, release 300 ms.
// The sidechain is computed offline (ASR word spans, or a hysteresis RMS VAD of the speech
// sources) and turned into gain automation. The same envelope is scheduled on the live preview
// graph and on the OfflineAudioContext export, so what you hear while editing is what you export.
import type { Id, Project, Sec, Track, Word } from '@s47/core';
import { dbToGain, mixdown } from '../dsp/util.ts';
import { activityRanges, mergeClose } from '../analysis/silence.ts';
import type { PcmAudio } from '../types.ts';
import { envelopeAt, multiplyEnvelopes, type Envelope } from './envelope.ts';
import type { MixPlan, MixVoice, TrackRole } from './plan.ts';

export interface DuckingOptions {
  /** Gain applied to music during speech (dB). Default −12. */
  depthDb?: number;
  /** Ramp down time (s); the ramp ends when speech starts (look-ahead). Default 0.08. */
  attack?: Sec;
  /** Ramp up time after speech ends (s). Default 0.3. */
  release?: Sec;
  /** Speech gaps shorter than this stay ducked (s). Default and minimum: attack + release. */
  hold?: Sec;
  /** Ignore speech bursts shorter than this (s). Default 0.12. */
  minSpeech?: Sec;
  /** Ramp resolution for the automation (s). Default 0.01. */
  step?: Sec;
}

const SPEECH_NAME = /(^|[^a-z])(vo|v\.o\.|voice|voiceover|narrat\w*|speech|dialog\w*|awaaz|aawaz|interview|podcast|talk\w*)([^a-z]|$)/i;
const MUSIC_NAME = /(^|[^a-z])(music|song|bgm|bed|beds|gaana|gana|beat|beats|score|instrumental)([^a-z]|$)/i;
const SFX_NAME = /(^|[^a-z])(sfx|fx|effects?|foley)([^a-z]|$)/i;

/**
 * Role of each audio-producing track: explicit `overrides` first, then the track name
 * ("VO", "Voice", "Music", "Song", "SFX" …), then its assets: bundled music beds or assets with a
 * beat grid are music (a song with lyrics is still music), assets with ASR words are speech, video
 * footage with sound (talking heads) is speech, audio clips under 3 s are SFX.
 */
export function classifyTracks(project: Project, overrides: Record<Id, TrackRole> = {}): Record<Id, TrackRole> {
  const out: Record<Id, TrackRole> = {};
  for (const tr of project.tracks) {
    if (tr.kind !== 'audio' && tr.kind !== 'video') continue;
    out[tr.id] = overrides[tr.id] ?? roleOf(project, tr);
  }
  return out;
}

function roleOf(p: Project, tr: Track): TrackRole {
  if (SFX_NAME.test(tr.name)) return 'sfx';
  if (SPEECH_NAME.test(tr.name)) return 'speech';
  if (MUSIC_NAME.test(tr.name)) return 'music';
  let music = 0, speech = 0, sfx = 0;
  for (const c of tr.clips) {
    if (c.type !== 'media') continue;
    const a = p.assets[c.assetId];
    if (!a || (a.kind === 'video' && a.hasAudio === false) || (a.kind !== 'audio' && a.kind !== 'video')) continue;
    const an = p.analysis[c.assetId];
    if ((a.uri.scheme === 'bundled' && /(^|\/)music\//.test(a.uri.path)) || an?.bpm || an?.beats?.length) music++;
    else if (an?.words?.length) speech++;
    else if (a.kind === 'video') speech++;
    else if (a.kind === 'audio' && (a.duration ?? c.duration) < 3) sfx++;
  }
  if (!music && !speech && !sfx) return 'other';
  return music >= speech && music >= sfx ? 'music' : speech >= sfx ? 'speech' : 'sfx';
}

/** Speech ranges in source time from ASR words (gaps < `bridge` merged). */
export function speechFromWords(words: Word[], bridge: Sec = 0.3): [Sec, Sec][] {
  return mergeClose(words.filter((w) => w.e > w.t).map((w) => [w.t, w.e] as [Sec, Sec]), bridge);
}

/** Speech ranges in source time from audio (hysteresis RMS VAD with noise-floor adaptation). */
export function speechFromAudio(pcm: PcmAudio, bridge: Sec = 0.25): [Sec, Sec][] {
  return activityRanges(mixdown(pcm), pcm.sampleRate, { bridge });
}

/** Map a source-time range through a voice to timeline ranges (clipped to the voice window). */
export function sourceRangeToTimeline(v: MixVoice, [a, b]: [Sec, Sec]): [Sec, Sec] | null {
  let ta: Sec, tb: Sec;
  if (v.reverse) { ta = v.start + (v.srcAt - b) / v.rate; tb = v.start + (v.srcAt - a) / v.rate; }
  else { ta = v.start + (a - v.srcAt) / v.rate; tb = v.start + (b - v.srcAt) / v.rate; }
  ta = Math.max(ta, v.start); tb = Math.min(tb, v.end);
  return tb > ta + 1e-6 ? [ta, tb] : null;
}

/**
 * Timeline speech activity: for every voice on an audible speech track, its asset's ASR words
 * (preferred) or a VAD of its decoded audio (`pcmFor`), mapped through the clip timing.
 */
export function speechActivity(project: Project, plan: MixPlan, pcmFor: (assetId: Id) => PcmAudio | undefined, opts: { bridge?: Sec } = {}): [Sec, Sec][] {
  const speechTracks = new Set(plan.tracks.filter((t) => t.role === 'speech' && t.audible).map((t) => t.id));
  const cache = new Map<Id, [Sec, Sec][]>();
  const out: [Sec, Sec][] = [];
  for (const v of plan.voices) {
    if (v.kind !== 'clip' || !speechTracks.has(v.trackId) || !v.assetId) continue;
    let src = cache.get(v.assetId);
    if (!src) {
      const words = project.analysis[v.assetId]?.words;
      if (words?.length) src = speechFromWords(words);
      else { const pcm = pcmFor(v.assetId); src = pcm ? speechFromAudio(pcm) : []; }
      cache.set(v.assetId, src);
    }
    for (const r of src) { const m = sourceRangeToTimeline(v, r); if (m) out.push(m); }
  }
  return mergeClose(out, opts.bridge ?? 0.05);
}

/**
 * Gain envelope that ducks by `depthDb` during `speech`. The attack ramp ends exactly when speech
 * starts (offline look-ahead, so the first syllable is already clear), the release ramp starts
 * when it ends. Ramps are linear in dB (sampled every `step`), the natural shape for gain riding.
 */
export function duckEnvelope(speech: [Sec, Sec][], opts: DuckingOptions = {}): Envelope {
  const depth = opts.depthDb ?? -12, attack = Math.max(0.001, opts.attack ?? 0.08), release = Math.max(0.001, opts.release ?? 0.3);
  const step = opts.step ?? 0.01, minSpeech = opts.minSpeech ?? 0.12;
  // Gaps shorter than release + attack cannot fit a full release and the next attack, so they are
  // always bridged (a shorter `hold` would make the ramps overlap and the envelope non-monotonic).
  const ranges = mergeClose(speech.filter(([a, b]) => b - a >= minSpeech), Math.max(opts.hold ?? 0, attack + release + 1e-6));
  if (!ranges.length || depth >= 0) return [];
  const env: Envelope = [];
  const ramp = (t0: Sec, t1: Sec, db0: number, db1: number) => {
    const n = Math.max(1, Math.ceil((t1 - t0) / step));
    for (let i = 0; i <= n; i++) env.push([t0 + ((t1 - t0) * i) / n, dbToGain(db0 + ((db1 - db0) * i) / n)]);
  };
  for (const [a, b] of ranges) {
    ramp(a - attack, a, 0, depth);
    ramp(b, b + release, depth, 0);
  }
  return env;
}

/** Apply a duck envelope to the music voices of a plan (returns a new plan). */
export function applyDucking(plan: MixPlan, duck: Envelope, speech: [Sec, Sec][] = []): MixPlan {
  if (!duck.length) return { ...plan, duck, speech };
  const music = new Set(plan.tracks.filter((t) => t.role === 'music').map((t) => t.id));
  const voices = plan.voices.map((v) => (v.kind === 'clip' && music.has(v.trackId) ? { ...v, envelope: multiplyEnvelopes([v.envelope, duck], v.start, v.end) } : v));
  return { ...plan, voices, duck, speech };
}

/** Whether a plan has both an audible speech track and a music track (auto ducking condition). */
export function canDuck(plan: MixPlan): boolean {
  return plan.tracks.some((t) => t.role === 'speech' && t.audible) && plan.tracks.some((t) => t.role === 'music');
}

/** Gain change (dB, ≤ 0) of the duck envelope at t. */
export function duckDbAt(duck: Envelope, t: Sec): number {
  return 20 * Math.log10(Math.max(1e-6, envelopeAt(duck, t)));
}
