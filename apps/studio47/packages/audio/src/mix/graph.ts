// WebAudio mix graph. The same plan → node graph builder serves
// - export: an OfflineAudioContext rendered once (`buildOfflineMix`, the core `AudioMixer`), and
// - preview: a live AudioContext with play / pause / seek / stop (`buildLiveMix`).
//
// Graph per voice: AudioBufferSourceNode (playbackRate = clip speed; reversed clips read a cached
// reversed buffer) → GainNode (envelope: clip gain keyframes × fades × crossfades × ducking)
// → [StereoPannerNode: clip pan + track pan] → track GainNode (track gain, mute / solo) → master
// GainNode → AnalyserNode (meter) → destination.
//
// Pitch: speed changes are varispeed (AudioBufferSourceNode.playbackRate), so pitch follows speed
// like tape (2× = one octave up). This matches the PCM reference mixer exactly; a pitch-preserving
// time-stretch is a later feature (see README "Known limits").
import { type AudioMixer, type AudioSourceResolver, type Id, type Project, type Sec, type SfxCue } from '@s47/core';
import { dbToGain } from '../dsp/util.ts';
import { scheduleEnvelope } from './envelope.ts';
import { audioEnd, planMix, voiceSourceTime, type MixPlan, type MixVoice, type PlanOptions, type TrackRole } from './plan.ts';
import { applyDucking, canDuck, classifyTracks, duckEnvelope, speechActivity, type DuckingOptions } from './ducking.ts';
import { AudioDecodeCache, audioBufferToPcm, sharedDecodeCache, type DecodeTarget } from './decode.ts';
import { defaultCues } from './cues.ts';
import { masterInPlace, type MasterOptions, type MasterReport } from './master.ts';

export interface MixOptions {
  sources: AudioSourceResolver;
  /** SFX cues. Default: {@link defaultCues} from the project's transitions. Pass [] for none. */
  cues?: SfxCue[];
  /** Ducking: 'auto' (default: on when a speech and a music track exist), options to force it, or false. */
  ducking?: DuckingOptions | 'auto' | false;
  /** Track role overrides (speech / music / sfx / other). */
  roles?: Record<Id, TrackRole>;
  /** Auto fade at cuts (s). Default 0.03. */
  autoFade?: Sec;
  /** Equal-power crossfades under transitions. Default true. */
  crossfades?: boolean;
  /** Decode cache (default: the shared one). */
  cache?: AudioDecodeCache;
  /** `fetch` used for SFX files (tests / Electron protocol handlers). */
  fetch?: typeof fetch;
}

export interface PreparedMix {
  plan: MixPlan;
  /** Decoded buffers by voice key (asset id, or `sfx:<id>`). */
  buffers: Map<string, AudioBuffer>;
  warnings: string[];
}

/**
 * Decode everything the project needs and build the (ducked) plan. `ctx` decodes at its own
 * sample rate. `planOpts.range` defaults to the end of the last audible clip or cue.
 */
export async function prepareMix(ctx: DecodeTarget, project: Project, opts: MixOptions, planOpts: Pick<PlanOptions, 'range' | 'includeInaudible'> = {}): Promise<PreparedMix> {
  const cache = opts.cache ?? sharedDecodeCache();
  const cues = opts.cues ?? defaultCues(project);
  const roles = classifyTracks(project, opts.roles);
  const warnings: string[] = [];
  const buffers = new Map<string, AudioBuffer>();
  // assets referenced by audible (or all, for live) clips
  const probe = planMix(project, { includeInaudible: planOpts.includeInaudible, roles, autoFade: 0, crossfades: false, range: [-Infinity, Infinity] });
  const assetIds = [...new Set(probe.voices.filter((v) => v.assetId).map((v) => v.assetId!))];
  const sfxIds = [...new Set(cues.map((c) => c.sfxId).filter((id) => id && id !== 'none'))];
  await Promise.all([
    ...assetIds.map(async (id) => {
      try { buffers.set(id, await cache.asset(ctx, id, opts.sources)); }
      catch (e) { warnings.push(`audio for asset ${id} could not be decoded: ${(e as Error).message ?? e}`); }
    }),
    ...sfxIds.map(async (id) => {
      try {
        const r = await cache.sfx(ctx, id, opts.sources, opts.fetch);
        if (r) buffers.set(`sfx:${id}`, r.buffer); else warnings.push(`unknown SFX "${id}" skipped`);
      } catch (e) { warnings.push(`SFX "${id}" failed: ${(e as Error).message ?? e}`); }
    }),
  ]);
  const sourceDurations: Record<Id, Sec> = {};
  for (const id of assetIds) { const b = buffers.get(id); if (b) sourceDurations[id] = b.duration; }
  const sfxDurations: Record<string, Sec> = {};
  for (const id of sfxIds) { const b = buffers.get(`sfx:${id}`); if (b) sfxDurations[id] = b.duration; }
  const usableCues = cues.filter((c) => buffers.has(`sfx:${c.sfxId}`));
  const range = planOpts.range ?? [0, audioEnd(project, usableCues, sfxDurations)];
  let plan = planMix(project, { range, includeInaudible: planOpts.includeInaudible, roles, autoFade: opts.autoFade, crossfades: opts.crossfades, sourceDurations, cues: usableCues, sfxDurations });
  plan.warnings.push(...warnings);
  const duckOpts = opts.ducking ?? 'auto';
  if (duckOpts !== false && canDuck(plan)) {
    const speech = speechActivity(project, plan, (id) => { const b = buffers.get(id); return b ? audioBufferToPcm(b) : undefined; });
    plan = applyDucking(plan, duckEnvelope(speech, duckOpts === 'auto' ? {} : duckOpts), speech);
  }
  return { plan, buffers, warnings: plan.warnings };
}

/** Nodes created for one scheduling pass. */
export interface ScheduledMix {
  sources: AudioScheduledSourceNode[];
  stop(when?: number): void;
}

export interface TrackNodes { gain: GainNode; /** Track pan, folded into each voice panner. */ pan: number }

/**
 * Create a gain node per plan track feeding `dest`. Track pan is not a second panner on the bus
 * (two cascaded StereoPannerNodes would pan mono and stereo voices by different laws); it is
 * added to each voice's own pan, so the graph matches `renderPlanPcm` exactly.
 */
export function createTrackNodes(ctx: BaseAudioContext, plan: MixPlan, dest: AudioNode): Map<Id, TrackNodes> {
  const out = new Map<Id, TrackNodes>();
  for (const t of plan.tracks) {
    const gain = ctx.createGain();
    gain.gain.value = t.audible ? dbToGain(t.gainDb) : 0;
    gain.connect(dest);
    out.set(t.id, { gain, pan: t.pan });
  }
  return out;
}

/**
 * Schedule every voice that sounds at or after timeline time `fromT` so that `fromT` plays at
 * context time `ctxStart`. Voice envelopes become AudioParam automation (same breakpoints as the
 * PCM mixer). Returns the started source nodes.
 */
export function scheduleVoices(ctx: BaseAudioContext, plan: MixPlan, buffers: Map<string, AudioBuffer>, trackNodes: Map<Id, TrackNodes>, fromT: Sec, ctxStart: number, cache: AudioDecodeCache, untilT: Sec = plan.range[1]): ScheduledMix {
  const sources: AudioScheduledSourceNode[] = [];
  const chains: AudioNode[][] = [];
  for (const v of plan.voices) {
    const tn = trackNodes.get(v.trackId);
    const r = scheduleVoice(ctx, v, buffers.get(v.key), tn?.gain, fromT, ctxStart, cache, untilT, tn?.pan ?? 0);
    if (r) { sources.push(r.node); chains.push(r.chain); }
  }
  return {
    sources,
    stop(when?: number) {
      for (const s of sources) { try { s.stop(when ?? 0); } catch { /* already stopped */ } }
      // release every per-voice node (source, gain, panner) so a long preview session does not
      // accumulate nodes still wired into the track buses
      for (const chain of chains) for (const n of chain) { try { n.disconnect(); } catch { /* ignore */ } }
      sources.length = 0; chains.length = 0;
    },
  };
}

function scheduleVoice(ctx: BaseAudioContext, v: MixVoice, buf: AudioBuffer | undefined, dest: AudioNode | undefined, fromT: Sec, ctxStart: number, cache: AudioDecodeCache, untilT: Sec, trackPan = 0): { node: AudioBufferSourceNode; chain: AudioNode[] } | null {
  if (!buf || !dest) return null;
  const playFrom = Math.max(v.start, fromT), playTo = Math.min(v.end, untilT);
  if (playTo <= playFrom + 1e-6) return null;
  const D = buf.duration;
  const srcT = voiceSourceTime(v, playFrom);
  // reversed buffer index j holds source sample n−1−j, so source time s sits at (n−1)/sr − s
  let offset = v.reverse ? (buf.length - 1) / buf.sampleRate - srcT : srcT;
  let when = ctxStart + (playFrom - fromT);
  if (offset < 0) { when += -offset / v.rate; offset = 0; }
  if (offset >= D) return null;
  const node = ctx.createBufferSource();
  node.buffer = v.reverse ? cache.reversed(ctx, buf) : buf;
  node.playbackRate.value = v.rate;
  const g = ctx.createGain();
  scheduleEnvelope(g.gain, v.envelope, fromT, ctxStart, playFrom, playTo);
  node.connect(g);
  const chain: AudioNode[] = [node, g];
  const pan = Math.max(-1, Math.min(1, v.pan + trackPan));
  if (pan !== 0) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(dest); chain.push(p); }
  else g.connect(dest);
  // a voice that finishes on its own unhooks its chain from the track bus
  node.onended = () => { for (const n of chain) { try { n.disconnect(); } catch { /* ignore */ } } };
  node.start(Math.max(0, when), offset);
  node.stop(ctxStart + (playTo - fromT));
  return { node, chain };
}

// ------------------------------------------------------------------------------------------
// Offline (export)
// ------------------------------------------------------------------------------------------

export interface OfflineMixOptions extends MixOptions {
  /** Output sample rate. Default 48000. */
  sampleRate?: number;
  /** Timeline range; output sample 0 = range[0]. Default [0, end of audio]. */
  range?: [Sec, Sec];
  /** Output channels. Default 2. */
  channels?: number;
  /** Master processing. Default: normalise to `project.defaults.loudnessLUFS`, limit at −1 dBTP. False = raw sum. */
  master?: MasterOptions | false;
  signal?: AbortSignal;
}

export interface OfflineMixResult {
  buffer: AudioBuffer;
  plan: MixPlan;
  master?: MasterReport;
  warnings: string[];
}

/** Render the project mix offline and report what was done (plan, loudness, warnings). */
export async function renderOfflineMix(project: Project, opts: OfflineMixOptions): Promise<OfflineMixResult> {
  const G = globalThis as { OfflineAudioContext?: typeof OfflineAudioContext };
  if (!G.OfflineAudioContext) throw new Error('renderOfflineMix needs OfflineAudioContext (browser); use renderPlanPcm elsewhere');
  const sr = opts.sampleRate ?? 48000, nch = opts.channels ?? 2;
  const cache = opts.cache ?? sharedDecodeCache();
  const decodeCtx = new G.OfflineAudioContext(1, 1, sr);
  const prep = await prepareMix(decodeCtx, project, { ...opts, cache }, { range: opts.range });
  if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const [r0, r1] = prep.plan.range;
  const length = Math.max(1, Math.round(Math.max(0, r1 - r0) * sr));
  const ctx = new G.OfflineAudioContext({ numberOfChannels: nch, length, sampleRate: sr });
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const tracks = createTrackNodes(ctx, prep.plan, master);
  scheduleVoices(ctx, prep.plan, prep.buffers, tracks, r0, 0, cache);
  const onAbort = () => { void ctx.suspend(0).catch(() => {}); };
  opts.signal?.addEventListener('abort', onAbort, { once: true });
  const buffer = await ctx.startRendering();
  opts.signal?.removeEventListener('abort', onAbort);
  if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  let report: MasterReport | undefined;
  if (opts.master !== false) {
    const target = opts.master?.targetLufs ?? project.defaults?.loudnessLUFS ?? -14;
    report = masterInPlace(audioBufferToPcm(buffer), { ...opts.master, targetLufs: target });
  }
  return { buffer, plan: prep.plan, master: report, warnings: prep.warnings };
}

/** The core `AudioMixer.buildOfflineMix`: the mastered mix of `range` as an AudioBuffer. */
export async function buildOfflineMix(project: Project, opts: OfflineMixOptions): Promise<AudioBuffer> {
  return (await renderOfflineMix(project, opts)).buffer;
}

/** An `AudioMixer` (core runtime contract) with fixed extra options (ducking, master, cache …). */
export function createAudioMixer(defaults: Partial<OfflineMixOptions> = {}): AudioMixer {
  return { buildOfflineMix: (project, o) => buildOfflineMix(project, { ...defaults, ...o, sources: o.sources }) };
}

// ------------------------------------------------------------------------------------------
// Live (preview)
// ------------------------------------------------------------------------------------------

export interface LiveMixOptions extends MixOptions {
  /** Node to play into. Default `ctx.destination`. */
  destination?: AudioNode;
  /** Scheduling look-ahead (s) between play()/seek() and the first sample. Default 0.04. */
  lookahead?: Sec;
  /** Called when playback reaches the end of the mix. */
  onEnded?: () => void;
}

export interface LiveMeter { peakDb: number; rmsDb: number }

/** Live preview mix: same plan and automation as the export, scheduled on a running AudioContext. */
export interface LiveMix {
  readonly context: BaseAudioContext;
  /** Master gain node (after track mix, before the analyser). */
  readonly output: GainNode;
  readonly analyser: AnalyserNode;
  readonly plan: MixPlan;
  readonly playing: boolean;
  /** End of the mix (s). */
  readonly duration: Sec;
  /** Current timeline position (s). */
  position(): Sec;
  play(from?: Sec): void;
  /** Pause and return the position. */
  pause(): Sec;
  stop(): void;
  seek(t: Sec): void;
  setTrackGain(trackId: Id, db: number): void;
  setTrackMute(trackId: Id, muted: boolean): void;
  setTrackSolo(trackId: Id, solo: boolean): void;
  setMasterGain(db: number): void;
  /** Re-plan from an edited project (decodes new media); keeps playing from the same position. */
  update(project: Project): Promise<void>;
  /** Peak / RMS level of the last analyser block (dBFS). */
  meter(): LiveMeter;
  dispose(): void;
}

class LiveMixImpl implements LiveMix {
  readonly output: GainNode;
  readonly analyser: AnalyserNode;
  plan!: MixPlan;
  private buffers = new Map<string, AudioBuffer>();
  private trackNodes = new Map<Id, TrackNodes>();
  private scheduled: ScheduledMix | null = null;
  private endNode: ConstantSourceNode | null = null;
  private generation = 0;
  private startCtx = 0;
  private startT = 0;
  private pausedAt = 0;
  private isPlaying = false;
  private readonly cache: AudioDecodeCache;
  private meterBuf: Float32Array<ArrayBuffer>;

  constructor(readonly context: BaseAudioContext, private opts: LiveMixOptions) {
    this.cache = opts.cache ?? sharedDecodeCache();
    this.output = context.createGain();
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 2048;
    this.meterBuf = new Float32Array(this.analyser.fftSize);
    this.output.connect(this.analyser).connect(opts.destination ?? context.destination);
  }

  get playing(): boolean { return this.isPlaying; }
  get duration(): Sec { return this.plan?.range[1] ?? 0; }

  async load(project: Project): Promise<void> {
    const prep = await prepareMix(this.context, project, { ...this.opts, cache: this.cache }, { includeInaudible: true });
    for (const n of this.trackNodes.values()) n.gain.disconnect();
    this.plan = prep.plan;
    this.buffers = prep.buffers;
    this.trackNodes = createTrackNodes(this.context, this.plan, this.output);
  }

  position(): Sec {
    if (!this.isPlaying) return this.pausedAt;
    return Math.min(this.duration, this.startT + Math.max(0, this.context.currentTime - this.startCtx));
  }

  play(from?: Sec): void {
    const t = Math.max(0, Math.min(from ?? this.pausedAt, this.duration));
    this.halt();
    const gen = ++this.generation;
    const ctxStart = this.context.currentTime + (this.opts.lookahead ?? 0.04);
    this.scheduled = scheduleVoices(this.context, this.plan, this.buffers, this.trackNodes, t, ctxStart, this.cache);
    // A silent constant source marks the end of the mix (no timers needed).
    const end = this.context.createConstantSource();
    end.offset.value = 0;
    end.connect(this.output);
    end.onended = () => {
      if (gen !== this.generation || !this.isPlaying) return;
      this.isPlaying = false; this.pausedAt = this.duration;
      this.opts.onEnded?.();
    };
    end.start(ctxStart);
    end.stop(ctxStart + Math.max(0, this.duration - t));
    this.endNode = end;
    this.startCtx = ctxStart; this.startT = t; this.isPlaying = true;
  }

  private halt(): void {
    this.generation++;
    this.scheduled?.stop();
    this.scheduled = null;
    if (this.endNode) { this.endNode.onended = null; try { this.endNode.stop(); } catch { /* not started */ } this.endNode.disconnect(); this.endNode = null; }
  }

  pause(): Sec {
    const p = this.position();
    this.halt();
    this.isPlaying = false; this.pausedAt = p;
    return p;
  }
  stop(): void { this.pause(); this.pausedAt = 0; }
  seek(t: Sec): void {
    if (this.isPlaying) this.play(t);
    else this.pausedAt = Math.max(0, Math.min(t, this.duration));
  }

  private refreshTrackGains(): void {
    const anySolo = this.plan.tracks.some((t) => t.solo);
    const now = this.context.currentTime;
    for (const t of this.plan.tracks) {
      t.audible = !t.muted && (!anySolo || t.solo);
      const n = this.trackNodes.get(t.id);
      if (n) n.gain.gain.setTargetAtTime(t.audible ? dbToGain(t.gainDb) : 0, now, 0.01); // 10 ms de-click
    }
  }
  private track(id: Id) { const t = this.plan.tracks.find((x) => x.id === id); if (!t) throw new Error(`no audio track ${id}`); return t; }
  setTrackGain(id: Id, db: number): void { this.track(id).gainDb = db; this.refreshTrackGains(); }
  setTrackMute(id: Id, m: boolean): void { this.track(id).muted = m; this.refreshTrackGains(); }
  setTrackSolo(id: Id, s: boolean): void { this.track(id).solo = s; this.refreshTrackGains(); }
  setMasterGain(db: number): void { this.output.gain.setTargetAtTime(dbToGain(db), this.context.currentTime, 0.01); }

  async update(project: Project): Promise<void> {
    const pos = this.position(), was = this.isPlaying;
    await this.load(project);
    if (was) this.play(pos); else this.pausedAt = Math.min(pos, this.duration);
  }

  meter(): LiveMeter {
    this.analyser.getFloatTimeDomainData(this.meterBuf);
    let peak = 0, sum = 0;
    for (const x of this.meterBuf) { const a = Math.abs(x); if (a > peak) peak = a; sum += x * x; }
    const rms = Math.sqrt(sum / this.meterBuf.length);
    return { peakDb: peak > 0 ? 20 * Math.log10(peak) : -Infinity, rmsDb: rms > 0 ? 20 * Math.log10(rms) : -Infinity };
  }

  dispose(): void {
    this.halt(); this.isPlaying = false;
    for (const n of this.trackNodes.values()) n.gain.disconnect();
    this.output.disconnect(); this.analyser.disconnect();
  }
}

/**
 * Build a live preview mix on `ctx` (decodes everything first). Mute / solo / gain changes are
 * applied instantly through track nodes; edits go through {@link LiveMix.update}.
 */
export async function buildLiveMix(ctx: BaseAudioContext, project: Project, opts: LiveMixOptions): Promise<LiveMix> {
  const m = new LiveMixImpl(ctx, opts);
  await m.load(project);
  return m;
}
