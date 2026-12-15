/**
 * Post-export QC (BRIEF §1.11): black-frame runs, silence, clipping, loudness, and text/caption
 * layers outside the Instagram safe zones, plus a handle-presence check (house rule).
 *
 * The detectors are pure functions over per-frame stats / PCM (unit-tested in Node); `runQc` drives
 * them from an exported file using mediabunny decoders (64 px-wide luma probe, streaming audio).
 */
import { ALL_FORMATS, AudioSampleSink, CanvasSink, Input } from 'mediabunny';
import { resolveTransform, type Clip, type Id, type Project, type Rect, type Sec } from '@s47/core';
import { toSource, type MediaInput } from './source.ts';
import { LoudnessMeter, type LoudnessResult } from './loudness.ts';

export type QcKind = 'black' | 'silence' | 'clipping' | 'loudness' | 'safe-zone' | 'handle' | 'duration' | 'size' | 'no-audio';
export interface QcIssue {
  kind: QcKind;
  severity: 'error' | 'warn' | 'info';
  /** Hinglish message for the UI. */
  message: string;
  start?: Sec; end?: Sec;
  clipId?: Id;
}
export interface QcReport {
  ok: boolean;
  issues: QcIssue[];
  stats: {
    duration?: Sec; frames?: number; blackRuns: [Sec, Sec][]; silenceRuns: [Sec, Sec][];
    clippedSamples: number; clipRuns: number; loudness?: LoudnessResult; bytes?: number;
  };
}

// ------------------------------------------------------------------ video: black frames

/** Luma (BT.709, 0..255) black ratio of an RGBA buffer: fraction of pixels darker than `pixelThreshold`. */
export function blackRatio(rgba: Uint8ClampedArray | Uint8Array, pixelThreshold = 0.1): { ratio: number; meanLuma: number } {
  const th = pixelThreshold * 255;
  let dark = 0, sum = 0;
  const n = rgba.length >> 2;
  for (let i = 0; i < rgba.length; i += 4) {
    const y = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    sum += y;
    if (y <= th) dark++;
  }
  return { ratio: n ? dark / n : 0, meanLuma: n ? sum / n / 255 : 0 };
}

/**
 * Runs of black frames (like ffmpeg `blackdetect`: a frame is black when ≥ `pictureThreshold` of its
 * pixels are black). `times[i]` is frame i's timestamp, `frameDur` the nominal frame length.
 */
export function detectBlackRuns(ratios: ArrayLike<number>, times: ArrayLike<number>, frameDur: Sec, opts: { pictureThreshold?: number; minDuration?: Sec } = {}): [Sec, Sec][] {
  const pic = opts.pictureThreshold ?? 0.98, min = opts.minDuration ?? 0.5;
  const out: [Sec, Sec][] = [];
  let start = -1;
  for (let i = 0; i <= ratios.length; i++) {
    const black = i < ratios.length && ratios[i] >= pic;
    if (black && start < 0) start = i;
    if (!black && start >= 0) {
      const s = times[start], e = i < ratios.length ? times[i] : times[i - 1] + frameDur;
      if (e - s >= min - 1e-6) out.push([round3(s), round3(e)]);
      start = -1;
    }
  }
  return out;
}

// ------------------------------------------------------------------ audio: silence + clipping

/** Streaming silence detector on 50 ms RMS windows (mono mix of all channels). */
export class SilenceDetector {
  private readonly win: number; private acc = 0; private n = 0; private pos = 0;
  private runStart = -1; readonly runs: [Sec, Sec][] = [];
  private readonly thr: number;
  constructor(readonly sampleRate: number, readonly thresholdDb = -50, readonly minDuration: Sec = 1.0) {
    this.win = Math.max(1, Math.round(sampleRate * 0.05));
    this.thr = Math.pow(10, thresholdDb / 20);
  }
  push(planes: Float32Array[]): void {
    const len = planes[0]?.length ?? 0, nc = planes.length;
    for (let i = 0; i < len; i++) {
      let m = 0;
      for (let c = 0; c < nc; c++) m += planes[c][i];
      m /= nc;
      this.acc += m * m;
      if (++this.n === this.win) this.window();
    }
  }
  private window(): void {
    const rms = Math.sqrt(this.acc / this.n);
    const t = this.pos / this.sampleRate;
    if (rms < this.thr) { if (this.runStart < 0) this.runStart = t; }
    else this.close(t);
    this.pos += this.n; this.acc = 0; this.n = 0;
  }
  private close(t: Sec): void {
    if (this.runStart >= 0 && t - this.runStart >= this.minDuration - 1e-6) this.runs.push([round3(this.runStart), round3(t)]);
    this.runStart = -1;
  }
  finish(): [Sec, Sec][] {
    if (this.n > 0) this.window();
    this.close(this.pos / this.sampleRate);
    return this.runs;
  }
}

/** Streaming clipping detector: counts samples at/over `threshold` and runs of ≥ `minRun` consecutive ones. */
export class ClipDetector {
  clipped = 0; runs = 0; readonly runTimes: Sec[] = [];
  private run: number[] = []; private pos = 0;
  constructor(readonly sampleRate: number, readonly threshold = 0.999, readonly minRun = 3) {}
  push(planes: Float32Array[]): void {
    if (this.run.length !== planes.length) this.run = planes.map(() => 0);
    const len = planes[0]?.length ?? 0;
    for (let c = 0; c < planes.length; c++) {
      const p = planes[c];
      let r = this.run[c];
      for (let i = 0; i < len; i++) {
        const v = p[i] < 0 ? -p[i] : p[i];
        if (v >= this.threshold) {
          this.clipped++;
          if (++r === this.minRun) { this.runs++; if (this.runTimes.length < 50) this.runTimes.push(round3((this.pos + i) / this.sampleRate)); }
        } else r = 0;
      }
      this.run[c] = r;
    }
    this.pos += len;
  }
}

// ------------------------------------------------------------------ project: safe zones + handle

export interface SafeZoneOptions {
  /** Measured box of a draw layer at time t, normalised 0..1 (from the text/render package). */
  measure?(clip: Clip, t: Sec): Rect | undefined;
}

/** Times to sample a clip's (possibly keyframed) position: start, middle, end and every keyframe. */
function sampleTimes(c: Clip): Sec[] {
  const ts = new Set<number>([0, c.duration / 2, Math.max(0, c.duration - 1e-3)]);
  const tr = c.transform;
  if (tr) for (const p of [tr.x, tr.y, tr.scale]) if (p && typeof p === 'object' && 'kf' in p) for (const k of p.kf) ts.add(Math.min(Math.max(0, k.t), c.duration));
  return [...ts].sort((a, b) => a - b);
}

/**
 * Text, captions and element layers whose box (or anchor point when no measurer is given) leaves the
 * safe area: top `safeZone.top` px, bottom `safeZone.bottom` px (IG caption area), right
 * `safeZone.right` px (IG buttons). Pixel margins are defined for 1920 px height and scaled.
 */
export function checkSafeZones(project: Project, opts: SafeZoneOptions = {}): QcIssue[] {
  const { width: W, height: H } = project.format;
  const k = H / 1920;
  const z = project.defaults.safeZone;
  const top = (z.top * k) / H, bottom = 1 - (z.bottom * k) / H, right = 1 - (z.right * k) / W;
  const out: QcIssue[] = [];
  for (const tr of project.tracks) {
    if (tr.hidden || tr.kind === 'audio' || tr.kind === 'adjustment') continue;
    for (const c of tr.clips) {
      if (c.type !== 'text' && c.type !== 'captions' && c.type !== 'element') continue;
      if (c.type === 'element' && /handle|watermark|logo/i.test(c.elementId)) continue; // brand marks sit in margins on purpose
      for (const lt of sampleTimes(c)) {
        const box = opts.measure?.(c, lt);
        const p = resolveTransform(c, lt);
        const r: Rect = box ?? { x: p.x, y: p.y, w: 0, h: 0 };
        const where = r.y + r.h > bottom + 1e-6 ? 'neeche (IG caption area)' : r.y < top - 1e-6 ? 'upar (top bar)' : r.x + r.w > right + 1e-6 ? 'right side (IG buttons)' : null;
        if (where) {
          out.push({ kind: 'safe-zone', severity: 'warn', clipId: c.id, start: round3(c.start + lt), end: round3(c.start + lt),
            message: `${c.type === 'captions' ? 'Captions' : c.type === 'text' ? 'Text' : 'Element'} safe zone se bahar hai: ${where}.` });
          break;
        }
      }
    }
  }
  return out;
}

/** House rule: the handle must appear on every export (any text/element clip mentioning it). */
export function checkHandle(project: Project): QcIssue[] {
  const handle = (project.defaults.handle || project.brand.handle || '').trim();
  if (!handle) return [];
  for (const tr of project.tracks) {
    if (tr.hidden) continue;
    for (const c of tr.clips) {
      if (c.type === 'element' && /handle|watermark/i.test(c.elementId)) return [];
      if ((c.type === 'text' || c.type === 'element') && JSON.stringify(c.type === 'text' ? c.text : c.props).includes(handle)) return [];
    }
  }
  return [{ kind: 'handle', severity: 'warn', message: `Handle ${handle} video mein nahi dikha. Watermark add karein.` }];
}

// ------------------------------------------------------------------ driver

export interface QcOptions {
  project?: Project;
  /** Target integrated loudness (default project.defaults.loudnessLUFS or −14). Tolerance ±2 LU. */
  targetLufs?: number;
  /** Minimum black run to flag (default 0.5 s). */
  minBlack?: Sec;
  /** Silence threshold and minimum length (default −50 dBFS, 1 s). */
  silenceDb?: number; minSilence?: Sec;
  /** Size cap (e.g. preset.maxBytes) and duration cap. */
  maxBytes?: number; maxDuration?: Sec;
  /** Width of the luma probe frames (default 64). */
  probeWidth?: number;
  safeZone?: SafeZoneOptions;
  signal?: AbortSignal;
}

/** Per-frame luma statistics of a video file (small probe frames). */
export async function analyzeVideoLuma(src: MediaInput, opts: { width?: number; signal?: AbortSignal } = {}): Promise<{ times: number[]; ratios: number[]; meanLuma: number[]; frameDur: Sec; duration: Sec } | null> {
  const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const stats = await track.computePacketStats(120);
    const frameDur = stats.averagePacketRate > 0 && Number.isFinite(stats.averagePacketRate) ? 1 / stats.averagePacketRate : 1 / 30;
    const w = opts.width ?? 64;
    const sink = new CanvasSink(track, { width: w, poolSize: 2 });
    let scratch: OffscreenCanvasRenderingContext2D | null = null;
    const times: number[] = [], ratios: number[] = [], meanLuma: number[] = [];
    for await (const wc of sink.canvases()) {
      if (opts.signal?.aborted) throw opts.signal.reason;
      const cw = wc.canvas.width, ch = wc.canvas.height;
      if (!scratch || scratch.canvas.width !== cw || scratch.canvas.height !== ch) scratch = new OffscreenCanvas(cw, ch).getContext('2d', { willReadFrequently: true })!;
      scratch.drawImage(wc.canvas, 0, 0);
      const r = blackRatio(scratch.getImageData(0, 0, cw, ch).data);
      times.push(wc.timestamp); ratios.push(r.ratio); meanLuma.push(r.meanLuma);
    }
    return { times, ratios, meanLuma, frameDur, duration: await track.computeDuration() };
  } finally { input.dispose(); }
}

/** Streaming audio QC of a file: silence, clipping, loudness. Null when there is no audio track. */
export async function analyzeAudioQc(src: MediaInput, opts: { silenceDb?: number; minSilence?: Sec; signal?: AbortSignal } = {}): Promise<{ silence: [Sec, Sec][]; clip: ClipDetector; loudness: LoudnessResult } | null> {
  const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    const sr = await track.getSampleRate(), nc = await track.getNumberOfChannels();
    const meter = new LoudnessMeter(sr, nc), sil = new SilenceDetector(sr, opts.silenceDb, opts.minSilence), clip = new ClipDetector(sr);
    for await (const s of new AudioSampleSink(track).samples()) {
      try {
        if (opts.signal?.aborted) throw opts.signal.reason;
        const planes = Array.from({ length: s.numberOfChannels }, (_, c) => { const p = new Float32Array(s.numberOfFrames); s.copyTo(p, { planeIndex: c, format: 'f32-planar' }); return p; });
        meter.push(planes); sil.push(planes); clip.push(planes);
      } finally { s.close(); }
    }
    return { silence: sil.finish(), clip, loudness: meter.result() };
  } finally { input.dispose(); }
}

/** Full QC of an exported file (and optionally its project). */
export async function runQc(file: MediaInput, opts: QcOptions = {}): Promise<QcReport> {
  const issues: QcIssue[] = [];
  const stats: QcReport['stats'] = { blackRuns: [], silenceRuns: [], clippedSamples: 0, clipRuns: 0 };
  if (typeof Blob !== 'undefined' && file instanceof Blob) stats.bytes = file.size;
  const [video, audio] = await Promise.all([
    analyzeVideoLuma(file, { width: opts.probeWidth, signal: opts.signal }),
    analyzeAudioQc(file, { silenceDb: opts.silenceDb, minSilence: opts.minSilence, signal: opts.signal }),
  ]);
  if (video) {
    stats.duration = video.duration; stats.frames = video.times.length;
    stats.blackRuns = detectBlackRuns(video.ratios, video.times, video.frameDur, { minDuration: opts.minBlack ?? 0.5 });
    for (const [s, e] of stats.blackRuns) issues.push({ kind: 'black', severity: e - s >= 1 ? 'error' : 'warn', start: s, end: e, message: `Kaala screen ${s.toFixed(2)}–${e.toFixed(2)} s (${(e - s).toFixed(2)} s).` });
    if (video.ratios[0] >= 0.98 && !stats.blackRuns.some(([s]) => s <= video.times[0] + 1e-3)) issues.push({ kind: 'black', severity: 'info', start: 0, end: video.frameDur, message: 'Pehla frame kaala hai (cover/thumbnail pe asar).' });
  }
  if (audio) {
    stats.silenceRuns = audio.silence; stats.clippedSamples = audio.clip.clipped; stats.clipRuns = audio.clip.runs; stats.loudness = audio.loudness;
    for (const [s, e] of audio.silence) issues.push({ kind: 'silence', severity: 'warn', start: s, end: e, message: `Awaaz nahi hai ${s.toFixed(2)}–${e.toFixed(2)} s.` });
    if (audio.clip.runs > 0) issues.push({ kind: 'clipping', severity: audio.clip.runs > 10 ? 'error' : 'warn', start: audio.clip.runTimes[0], message: `Audio clip ho raha hai (${audio.clip.runs} jagah). Volume thoda kam karein.` });
    const target = opts.targetLufs ?? opts.project?.defaults.loudnessLUFS ?? -14;
    const L = audio.loudness.integrated;
    if (Number.isFinite(L) && Math.abs(L - target) > 2) issues.push({ kind: 'loudness', severity: Math.abs(L - target) > 6 ? 'warn' : 'info', message: `Loudness ${L.toFixed(1)} LUFS hai; target ${target} LUFS (${L > target ? 'zyada tez' : 'dheema'}).` });
  } else if (video) {
    issues.push({ kind: 'no-audio', severity: 'warn', message: 'Video mein audio track nahi hai.' });
  }
  if (opts.maxBytes && stats.bytes && stats.bytes > opts.maxBytes) issues.push({ kind: 'size', severity: 'error', message: `File ${(stats.bytes / 1048576).toFixed(1)} MB hai; limit ${(opts.maxBytes / 1048576).toFixed(0)} MB.` });
  if (opts.maxDuration && stats.duration && stats.duration > opts.maxDuration + 0.05) issues.push({ kind: 'duration', severity: 'warn', message: `Video ${stats.duration.toFixed(1)} s ka hai; limit ${opts.maxDuration} s.` });
  if (opts.project) issues.push(...checkSafeZones(opts.project, opts.safeZone), ...checkHandle(opts.project));
  return { ok: !issues.some((i) => i.severity === 'error'), issues, stats };
}

function round3(x: number): number { return Math.round(x * 1000) / 1000; }
