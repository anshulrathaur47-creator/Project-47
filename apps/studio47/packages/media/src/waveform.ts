/**
 * Waveform peaks: min/max/RMS per bucket, computed streaming (no full-file PCM in memory) from
 * mediabunny `AudioSampleSink`, so it runs in a worker (AudioContext is not available there).
 */
import { ALL_FORMATS, AudioSampleSink, Input } from 'mediabunny';
import type { Sec } from '@s47/core';
import { toSource, type MediaInput } from './source.ts';

export interface Peaks {
  /** Source sample rate. */
  sampleRate: number;
  /** Samples per bucket (at `sampleRate`). */
  samplesPerBucket: number;
  /** Buckets per second (= sampleRate / samplesPerBucket). */
  bucketsPerSecond: number;
  /** Audio duration in seconds. */
  duration: Sec;
  /** Channel count of the source (peaks are the union envelope across channels). */
  channels: number;
  /** Per-bucket minimum sample value (−1..1) across all channels. */
  min: Float32Array;
  /** Per-bucket maximum sample value (−1..1) across all channels. */
  max: Float32Array;
  /** Per-bucket RMS of the channel mean (0..1). */
  rms: Float32Array;
}

/**
 * Streaming peak builder: push planar channel blocks of any length, get buckets of exactly
 * `samplesPerBucket` samples (the last one may be partial).
 */
export class PeakBuilder {
  private min: number[] = []; private max: number[] = []; private rms: number[] = [];
  private cMin = Infinity; private cMax = -Infinity; private cSq = 0; private cN = 0;
  private total = 0;
  constructor(readonly sampleRate: number, readonly samplesPerBucket: number, private channels = 1) {
    if (!(samplesPerBucket >= 1)) throw new RangeError('samplesPerBucket must be >= 1');
  }
  /** Add one block of planar channel data (all channels the same length). */
  push(planes: Float32Array[]): void {
    const n = planes[0]?.length ?? 0;
    const nc = planes.length;
    this.channels = Math.max(this.channels, nc);
    const spb = this.samplesPerBucket;
    for (let i = 0; i < n; i++) {
      let lo = Infinity, hi = -Infinity, sum = 0;
      for (let c = 0; c < nc; c++) { const v = planes[c][i]; if (v < lo) lo = v; if (v > hi) hi = v; sum += v; }
      if (lo < this.cMin) this.cMin = lo;
      if (hi > this.cMax) this.cMax = hi;
      const m = sum / nc;
      this.cSq += m * m;
      if (++this.cN === spb) this.flush();
    }
    this.total += n;
  }
  private flush(): void {
    if (this.cN === 0) return;
    this.min.push(this.cMin); this.max.push(this.cMax); this.rms.push(Math.sqrt(this.cSq / this.cN));
    this.cMin = Infinity; this.cMax = -Infinity; this.cSq = 0; this.cN = 0;
  }
  finish(): Peaks {
    this.flush();
    return {
      sampleRate: this.sampleRate, samplesPerBucket: this.samplesPerBucket, bucketsPerSecond: this.sampleRate / this.samplesPerBucket,
      duration: this.total / this.sampleRate, channels: this.channels,
      min: Float32Array.from(this.min), max: Float32Array.from(this.max), rms: Float32Array.from(this.rms),
    };
  }
}

export interface PeaksOptions {
  /** Bucket resolution (default 100 per second = 10 ms, enough to zoom to single frames at 30 fps). */
  bucketsPerSecond?: number;
}

function spbFor(sampleRate: number, opts: PeaksOptions): number {
  return Math.max(1, Math.round(sampleRate / (opts.bucketsPerSecond ?? 100)));
}

/** Peaks of in-memory planar PCM. */
export function computePeaks(channels: Float32Array[], sampleRate: number, opts: PeaksOptions = {}): Peaks {
  const b = new PeakBuilder(sampleRate, spbFor(sampleRate, opts), channels.length);
  b.push(channels);
  return b.finish();
}

/** Merge buckets by an integer factor (for zoomed-out timeline views). */
export function downsamplePeaks(p: Peaks, factor: number): Peaks {
  const f = Math.max(1, Math.floor(factor));
  if (f === 1) return p;
  const n = Math.ceil(p.min.length / f);
  const min = new Float32Array(n), max = new Float32Array(n), rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let lo = Infinity, hi = -Infinity, sq = 0, k = 0;
    for (let j = i * f; j < Math.min(p.min.length, (i + 1) * f); j++, k++) {
      if (p.min[j] < lo) lo = p.min[j];
      if (p.max[j] > hi) hi = p.max[j];
      sq += p.rms[j] * p.rms[j];
    }
    min[i] = lo; max[i] = hi; rms[i] = Math.sqrt(sq / Math.max(1, k));
  }
  return { ...p, samplesPerBucket: p.samplesPerBucket * f, bucketsPerSecond: p.bucketsPerSecond / f, min, max, rms };
}

/** Bucket index for a time. */
export function peakIndexAt(p: Peaks, t: Sec): number { return Math.floor(t * p.bucketsPerSecond); }

export interface DecodeWaveformOptions extends PeaksOptions {
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
}

/**
 * Decode the primary audio track of a file and compute its peaks. Works in window and worker scopes.
 * Throws if the file has no audio track or it cannot be decoded.
 */
export async function decodeWaveform(src: MediaInput, opts: DecodeWaveformOptions = {}): Promise<Peaks> {
  const input = new Input({ source: toSource(src), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('No audio track');
    if (!(await track.canDecode())) {
      if (typeof OfflineAudioContext !== 'undefined') return await decodeWaveformWebAudio(src, opts);
      throw new Error(`Cannot decode audio codec ${track.codec ?? 'unknown'}`);
    }
    const sampleRate = await track.getSampleRate();
    const channels = await track.getNumberOfChannels();
    const duration = await track.computeDuration();
    const first = await track.getFirstTimestamp();
    const b = new PeakBuilder(sampleRate, spbFor(sampleRate, opts), channels);
    // Leading silence when the track starts late (keeps bucket times aligned to t = 0).
    if (first > 0) b.push(Array.from({ length: channels }, () => new Float32Array(Math.round(first * sampleRate))));
    const sink = new AudioSampleSink(track);
    // Encoder priming (AAC) gives a slightly negative first timestamp: drop those samples so bucket 0 = t 0.
    let skip = first < 0 ? Math.round(-first * sampleRate) : 0;
    let planes: Float32Array[] = [];
    for await (const s of sink.samples()) {
      try {
        if (opts.signal?.aborted) throw opts.signal.reason ?? new DOMException('Aborted', 'AbortError');
        const n = s.numberOfFrames;
        if (planes.length !== s.numberOfChannels || planes[0].length < n) planes = Array.from({ length: s.numberOfChannels }, () => new Float32Array(n));
        const view = planes.map((p) => (p.length === n ? p : p.subarray(0, n)));
        for (let c = 0; c < s.numberOfChannels; c++) s.copyTo(view[c], { planeIndex: c, format: 'f32-planar' });
        if (skip > 0) {
          const k = Math.min(skip, n); skip -= k;
          if (k < n) b.push(view.map((p) => p.subarray(k)));
        } else b.push(view);
        if (opts.onProgress && duration > 0) opts.onProgress(Math.min(1, (s.timestamp + s.duration) / duration));
      } finally { s.close(); }
    }
    return b.finish();
  } finally {
    input.dispose();
  }
}

/**
 * Fallback for codecs WebCodecs cannot decode here: whole-file `decodeAudioData` (window scope only,
 * reads the file into memory, resampled to the context rate). Used automatically by {@link decodeWaveform}.
 */
export async function decodeWaveformWebAudio(src: MediaInput, opts: DecodeWaveformOptions = {}): Promise<Peaks> {
  let bytes: ArrayBuffer;
  if (typeof Blob !== 'undefined' && src instanceof Blob) bytes = await src.arrayBuffer();
  else if (typeof src === 'string' || src instanceof URL) bytes = await (await fetch(String(src))).arrayBuffer();
  else if (src instanceof ArrayBuffer) bytes = src.slice(0);
  else bytes = (src as Uint8Array).slice().buffer as ArrayBuffer;
  const ctx = new OfflineAudioContext(1, 1, 48000);
  const buf = await ctx.decodeAudioData(bytes);
  if (opts.signal?.aborted) throw opts.signal.reason ?? new DOMException('Aborted', 'AbortError');
  const p = computePeaks(Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)), buf.sampleRate, opts);
  opts.onProgress?.(1);
  return p;
}

// ---------------------------------------------------------------- cache

/** Minimal async key-value store (the platform `cache: KV`). */
export interface KvLike { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> }

const MAGIC = 0x53344b50; // 'S4KP'
/** Serialise peaks to a compact ArrayBuffer (header + 3 Float32 planes). */
export function peaksToBuffer(p: Peaks): ArrayBuffer {
  const n = p.min.length;
  const buf = new ArrayBuffer(32 + n * 12);
  const dv = new DataView(buf);
  dv.setUint32(0, MAGIC, true); dv.setUint32(4, n, true); dv.setFloat64(8, p.sampleRate, true);
  dv.setUint32(16, p.samplesPerBucket, true); dv.setUint32(20, p.channels, true); dv.setFloat64(24, p.duration, true);
  new Float32Array(buf, 32, n).set(p.min); new Float32Array(buf, 32 + n * 4, n).set(p.max); new Float32Array(buf, 32 + n * 8, n).set(p.rms);
  return buf;
}
/** Inverse of {@link peaksToBuffer}; returns undefined for foreign data. */
export function peaksFromBuffer(buf: ArrayBuffer): Peaks | undefined {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength < 32) return undefined;
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== MAGIC) return undefined;
  const n = dv.getUint32(4, true);
  if (buf.byteLength !== 32 + n * 12) return undefined;
  const sampleRate = dv.getFloat64(8, true), samplesPerBucket = dv.getUint32(16, true);
  return {
    sampleRate, samplesPerBucket, bucketsPerSecond: sampleRate / samplesPerBucket, channels: dv.getUint32(20, true), duration: dv.getFloat64(24, true),
    min: new Float32Array(buf.slice(32, 32 + n * 4)), max: new Float32Array(buf.slice(32 + n * 4, 32 + n * 8)), rms: new Float32Array(buf.slice(32 + n * 8)),
  };
}

/**
 * Two-level peaks cache: in-memory (per session) and an optional persistent KV. Keys combine the
 * media fingerprint and the resolution, so relinked/moved files reuse their peaks. Concurrent
 * requests for the same key share one decode.
 */
export class WaveformCache {
  private readonly mem = new Map<string, Promise<Peaks>>();
  constructor(private readonly kv?: KvLike, private readonly maxEntries = 64) {}
  static key(fingerprint: string, bucketsPerSecond = 100): string { return `peaks:v1:${fingerprint}:${bucketsPerSecond}`; }
  get(key: string, compute: () => Promise<Peaks>): Promise<Peaks> {
    const hit = this.mem.get(key);
    if (hit) { this.mem.delete(key); this.mem.set(key, hit); return hit; }
    const p = (async () => {
      const stored = this.kv ? await this.kv.get(key).catch(() => undefined) : undefined;
      const fromKv = stored instanceof ArrayBuffer ? peaksFromBuffer(stored) : undefined;
      if (fromKv) return fromKv;
      const fresh = await compute();
      if (this.kv) await this.kv.set(key, peaksToBuffer(fresh)).catch(() => {});
      return fresh;
    })();
    this.mem.set(key, p);
    p.catch(() => this.mem.delete(key));
    while (this.mem.size > this.maxEntries) this.mem.delete(this.mem.keys().next().value as string);
    return p;
  }
}
