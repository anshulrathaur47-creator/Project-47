/**
 * ASR core: pure Node logic shared by the Electron utilityProcess (asr.utility.ts) and the
 * Linux smoke test (scripts/asr-smoke.mjs). No Electron imports here.
 *
 * Pipeline: input -> 16 kHz mono Float32 PCM -> silero VAD speech segments (<= 30 s,
 * padded 0.2 s) -> sherpa-onnx OfflineRecognizer (omnilingual 300M CTC int8) per segment
 * -> tokens[] + timestamps[] grouped into words.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Word } from '@s47/core';
import type { S47AsrProgress, S47AsrResult } from '@s47/platform/ipc-contract';

// Loaded lazily so the module can be imported (e.g. for groupWords tests) without the addon.
type Sherpa = typeof import('sherpa-onnx-node');
let sherpaMod: Sherpa | null = null;
function sherpa(): Sherpa {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!sherpaMod) sherpaMod = require('sherpa-onnx-node') as Sherpa;
  return sherpaMod;
}

export const SAMPLE_RATE = 16000;
/** Max decoded chunk length including padding. */
export const MAX_SEGMENT_SEC = 30;
/** Padding added on both sides of each VAD speech segment. */
export const PAD_SEC = 0.2;

export interface AsrModelPaths {
  /** model.int8.onnx */
  model: string;
  /** tokens.txt */
  tokens: string;
  /** silero_vad.onnx */
  vad: string;
}

export class AsrError extends Error {
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
  }
}

/** Resolve the model files inside an install dir (userData/models/asr). */
export function modelPathsIn(dir: string): AsrModelPaths {
  return {
    model: path.join(dir, 'model.int8.onnx'),
    tokens: path.join(dir, 'tokens.txt'),
    vad: path.join(dir, 'silero_vad.onnx'),
  };
}

/* ----------------------------------------------------------------------------------- */
/* Engine                                                                               */
/* ----------------------------------------------------------------------------------- */

export interface AsrEngine {
  recognizer: InstanceType<Sherpa['OfflineRecognizer']>;
  paths: AsrModelPaths;
  numThreads: number;
  loadMs: number;
}

/** Load the recognizer (about 1 s and ~600 MB RAM for the 300M int8 model). */
export async function loadEngine(paths: AsrModelPaths, numThreads?: number): Promise<AsrEngine> {
  for (const [k, p] of Object.entries(paths)) {
    if (!fs.existsSync(p)) throw new AsrError('MODEL_MISSING', `${k} not found at ${p}`);
  }
  const threads = Math.max(1, numThreads ?? Math.min(4, os.cpus().length || 1));
  const t0 = performance.now();
  const config = {
    featConfig: { sampleRate: SAMPLE_RATE, featureDim: 80 },
    modelConfig: {
      omnilingual: { model: paths.model },
      tokens: paths.tokens,
      numThreads: threads,
      provider: 'cpu',
      debug: 0,
    },
  };
  const S = sherpa();
  const recognizer = typeof S.OfflineRecognizer.createAsync === 'function'
    ? await S.OfflineRecognizer.createAsync(config)
    : new S.OfflineRecognizer(config);
  return { recognizer, paths, numThreads: threads, loadMs: performance.now() - t0 };
}

/* ----------------------------------------------------------------------------------- */
/* Audio input                                                                          */
/* ----------------------------------------------------------------------------------- */

export interface Pcm { samples: Float32Array; sampleRate: number }

/**
 * Parse a RIFF/WAVE file: PCM 8/16/24/32-bit int, IEEE float 32/64, WAVE_FORMAT_EXTENSIBLE.
 * Channels are averaged to mono.
 */
export function parseWav(buf: Buffer): Pcm {
  if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new AsrError('INVALID_ARG', 'not a RIFF/WAVE file');
  }
  let off = 12;
  let fmt: { format: number; channels: number; rate: number; bits: number; align: number } | null = null;
  let dataOff = -1;
  let dataLen = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    let size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === 'fmt ') {
      let format = buf.readUInt16LE(body);
      const channels = buf.readUInt16LE(body + 2);
      const rate = buf.readUInt32LE(body + 4);
      const align = buf.readUInt16LE(body + 12);
      const bits = buf.readUInt16LE(body + 14);
      if (format === 0xfffe && size >= 26) format = buf.readUInt16LE(body + 24); // SubFormat GUID first 2 bytes
      fmt = { format, channels, rate, bits, align };
    } else if (id === 'data') {
      dataOff = body;
      // Streams written by ffmpeg to a pipe have size 0xFFFFFFFF / 0: use the rest of the file.
      if (size === 0 || size === 0xffffffff || body + size > buf.length) size = buf.length - body;
      dataLen = size;
      break;
    }
    off = body + size + (size & 1);
  }
  if (!fmt || dataOff < 0) throw new AsrError('INVALID_ARG', 'WAV has no fmt/data chunk');
  const { format, channels, rate, bits, align } = fmt;
  if (!channels || !rate || !bits || bits % 8 || align < channels * (bits / 8)) {
    throw new AsrError('INVALID_ARG', `bad WAV header (channels ${channels}, rate ${rate}, bits ${bits}, align ${align})`);
  }
  const bytesPer = bits / 8;
  const frames = Math.floor(dataLen / align);
  const out = new Float32Array(frames);
  const read = (p: number): number => {
    if (format === 3) return bits === 64 ? buf.readDoubleLE(p) : buf.readFloatLE(p);
    if (format !== 1) throw new AsrError('INVALID_ARG', `unsupported WAV format ${format}`);
    switch (bits) {
      case 8: return (buf[p] - 128) / 128;
      case 16: return buf.readInt16LE(p) / 32768;
      case 24: return buf.readIntLE(p, 3) / 8388608;
      case 32: return buf.readInt32LE(p) / 2147483648;
      default: throw new AsrError('INVALID_ARG', `unsupported WAV bit depth ${bits}`);
    }
  };
  for (let i = 0; i < frames; i++) {
    let s = 0;
    const base = dataOff + i * align;
    for (let c = 0; c < channels; c++) s += read(base + c * bytesPer);
    out[i] = s / channels;
  }
  return { samples: out, sampleRate: rate };
}

/** Resample mono PCM to 16 kHz (sherpa's LinearResampler, which low-passes first). */
export function to16k(pcm: Pcm): Float32Array {
  if (pcm.sampleRate === SAMPLE_RATE) return pcm.samples;
  const r = new (sherpa().LinearResampler)(pcm.sampleRate, SAMPLE_RATE);
  return r.flush(pcm.samples);
}

/** Decode any media with ffmpeg to 16 kHz mono float32 (no temp files). */
export function decodeWithFfmpeg(ffmpegPath: string, file: string, startSec?: number, endSec?: number,
  signal?: AbortSignal): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const args = ['-hide_banner', '-nostdin', '-v', 'error'];
    if (startSec && startSec > 0) args.push('-ss', String(startSec));
    if (endSec && endSec > (startSec ?? 0)) args.push('-t', String(endSec - (startSec ?? 0)));
    args.push('-i', file, '-vn', '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1');
    const p = spawn(ffmpegPath, args, { windowsHide: true });
    const chunks: Buffer[] = [];
    let err = '';
    p.stdout.on('data', (d: Buffer) => chunks.push(d));
    p.stderr.on('data', (d: Buffer) => { err = (err + d.toString()).slice(-4000); });
    const onAbort = () => p.kill();
    signal?.addEventListener('abort', onAbort);
    p.on('error', (e) => reject(new AsrError('FFMPEG_UNAVAILABLE', e.message)));
    p.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) return reject(new AsrError('CANCELLED', 'cancelled'));
      if (code !== 0) return reject(new AsrError('ASR_FAILED', `ffmpeg exit ${code}: ${err.trim()}`));
      const all = Buffer.concat(chunks);
      const n = Math.floor(all.length / 4);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = all.readFloatLE(i * 4);
      resolve(out);
    });
  });
}

const WAV_EXT = new Set(['.wav', '.wave']);

/**
 * Get 16 kHz mono PCM for a request. WAV is parsed in JS; other formats need ffmpeg,
 * otherwise NEEDS_PCM tells the renderer to decode and send `wavPcm`.
 */
export async function loadInput(
  input: { path?: string; wavPcm?: Float32Array; sampleRate?: number; startSec?: number; endSec?: number },
  ffmpegPath: string | null,
  signal?: AbortSignal,
): Promise<Float32Array> {
  let pcm16: Float32Array;
  let trimmed = false;
  if (input.wavPcm) {
    const arr = input.wavPcm instanceof Float32Array ? input.wavPcm : new Float32Array(input.wavPcm as ArrayLike<number>);
    pcm16 = to16k({ samples: arr, sampleRate: input.sampleRate ?? SAMPLE_RATE });
  } else if (input.path) {
    if (!fs.existsSync(input.path)) throw new AsrError('NOT_FOUND', input.path);
    if (WAV_EXT.has(path.extname(input.path).toLowerCase())) {
      pcm16 = to16k(parseWav(await fs.promises.readFile(input.path)));
    } else if (ffmpegPath) {
      pcm16 = await decodeWithFfmpeg(ffmpegPath, input.path, input.startSec, input.endSec, signal);
      trimmed = true;
    } else {
      throw new AsrError('NEEDS_PCM', 'ffmpeg is not installed: decode the audio in the renderer and send wavPcm (16 kHz mono)');
    }
  } else {
    throw new AsrError('INVALID_ARG', 'need path or wavPcm');
  }
  if (!trimmed && (input.startSec || input.endSec)) {
    const a = Math.max(0, Math.floor((input.startSec ?? 0) * SAMPLE_RATE));
    const b = input.endSec ? Math.min(pcm16.length, Math.floor(input.endSec * SAMPLE_RATE)) : pcm16.length;
    pcm16 = pcm16.subarray(a, Math.max(a, b));
  }
  return pcm16;
}

/* ----------------------------------------------------------------------------------- */
/* VAD                                                                                  */
/* ----------------------------------------------------------------------------------- */

/** Speech segment in samples (end exclusive), already padded and clamped. */
export interface Segment { start: number; end: number }

/**
 * Find speech with silero VAD, pad each segment by PAD_SEC, merge overlaps while the
 * merged span stays <= MAX_SEGMENT_SEC, and split anything longer than MAX_SEGMENT_SEC.
 * If VAD finds nothing (e.g. music only) the whole input is cut into 30 s windows so
 * sung vocals still get a chance.
 */
export function vadSegments(vadModel: string, pcm: Float32Array): Segment[] {
  const S = sherpa();
  const windowSize = 512;
  const vad = new S.Vad({
    sileroVad: {
      model: vadModel,
      threshold: 0.5,
      minSilenceDuration: 0.4,
      minSpeechDuration: 0.25,
      windowSize,
      maxSpeechDuration: MAX_SEGMENT_SEC - 2 * PAD_SEC,
    },
    sampleRate: SAMPLE_RATE,
    numThreads: 1,
    provider: 'cpu',
    debug: false,
  }, 60);
  const raw: Segment[] = [];
  const drain = () => {
    while (!vad.isEmpty()) {
      const seg = vad.front(false);
      raw.push({ start: seg.start, end: seg.start + seg.samples.length });
      vad.pop();
    }
  };
  for (let i = 0; i < pcm.length; i += windowSize) {
    vad.acceptWaveform(pcm.subarray(i, Math.min(pcm.length, i + windowSize)));
    drain();
  }
  vad.flush();
  drain();
  return padAndMerge(raw, pcm.length);
}

/** Pure part of vadSegments (exported for tests). */
export function padAndMerge(raw: Segment[], total: number): Segment[] {
  const pad = Math.round(PAD_SEC * SAMPLE_RATE);
  const max = MAX_SEGMENT_SEC * SAMPLE_RATE;
  const sorted = [...raw].sort((a, b) => a.start - b.start);
  if (!sorted.length) {
    const out: Segment[] = [];
    for (let s = 0; s < total; s += max) out.push({ start: s, end: Math.min(total, s + max) });
    return out.filter((s) => s.end - s.start > SAMPLE_RATE * 0.3);
  }
  const out: Segment[] = [];
  for (const r of sorted) {
    let start = Math.max(0, r.start - pad);
    const end = Math.min(total, r.end + pad);
    const prev = out[out.length - 1];
    if (prev && start < prev.end) {
      if (end - prev.start <= max) { prev.end = Math.max(prev.end, end); continue; }
      start = prev.end;
    }
    if (end > start) out.push({ start, end });
  }
  // Hard split (VAD's maxSpeechDuration normally prevents this).
  const split: Segment[] = [];
  for (const s of out) {
    for (let a = s.start; a < s.end; a += max) split.push({ start: a, end: Math.min(s.end, a + max) });
  }
  return split;
}

/* ----------------------------------------------------------------------------------- */
/* Token -> word grouping                                                               */
/* ----------------------------------------------------------------------------------- */

/**
 * Group CTC tokens into words.
 * - A token that is ' ' or starts with '▁' (U+2581) starts a new word.
 * - word.t = timestamp of the word's first non-empty token + offsetSec.
 * - word.e = next word's t, or segEndSec for the last word.
 * - Empty words are dropped; leading/trailing whitespace is stripped.
 */
export function groupWords(tokens: string[], timestamps: number[], offsetSec: number, segEndSec: number): Word[] {
  const words: { w: string; t: number }[] = [];
  let cur: { w: string; t: number } | null = null;
  let boundary = true;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i] ?? '';
    const ts = (timestamps[i] ?? timestamps[timestamps.length - 1] ?? 0) + offsetSec;
    const isBoundary = tok === ' ' || tok.startsWith('▁') || tok.startsWith(' ');
    if (isBoundary) {
      if (cur) { words.push(cur); cur = null; }
      boundary = true;
    }
    const text = tok.replace(/^[▁ ]+/, '').replace(/▁/g, ' ');
    if (!text.trim()) continue;
    if (!cur || boundary) {
      if (cur) words.push(cur);
      cur = { w: text, t: ts };
      boundary = false;
    } else {
      cur.w += text;
    }
  }
  if (cur) words.push(cur);
  const out: Word[] = [];
  const clean = words.map((x) => ({ w: x.w.trim(), t: x.t })).filter((x) => x.w.length > 0);
  for (let i = 0; i < clean.length; i++) {
    const t = round3(clean[i].t);
    const next = i + 1 < clean.length ? clean[i + 1].t : Math.max(segEndSec, clean[i].t);
    out.push({ w: clean[i].w, t, e: round3(Math.max(t, next)) });
  }
  return out;
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;

/* ----------------------------------------------------------------------------------- */
/* Transcribe                                                                           */
/* ----------------------------------------------------------------------------------- */

export interface TranscribeOptions {
  onProgress?: (p: S47AsrProgress) => void;
  signal?: AbortSignal;
  /** Added to every timestamp (e.g. the request's startSec). */
  timeOffsetSec?: number;
}

/** Transcribe 16 kHz mono PCM with a loaded engine. */
export async function transcribePcm(engine: AsrEngine, pcm: Float32Array, opts: TranscribeOptions = {}): Promise<S47AsrResult> {
  const { onProgress, signal } = opts;
  const base = opts.timeOffsetSec ?? 0;
  const t0 = performance.now();
  const durationSec = pcm.length / SAMPLE_RATE;
  const segs = vadSegments(engine.paths.vad, pcm);
  onProgress?.({ phase: 'vad', segments: segs.length, audioSec: durationSec });
  const words: Word[] = [];
  const S = engine.recognizer;
  for (let i = 0; i < segs.length; i++) {
    if (signal?.aborted) throw new AsrError('CANCELLED', 'cancelled');
    const seg = segs[i];
    const stream = S.createStream();
    stream.acceptWaveform({ sampleRate: SAMPLE_RATE, samples: pcm.slice(seg.start, seg.end) });
    if (typeof S.decodeAsync === 'function') await S.decodeAsync(stream);
    else S.decode(stream);
    const r = S.getResult(stream);
    const segWords = groupWords(r.tokens ?? [], r.timestamps ?? [], base + seg.start / SAMPLE_RATE, base + seg.end / SAMPLE_RATE);
    // Keep global order monotonic across segment borders.
    const last = words[words.length - 1];
    if (last && segWords[0] && segWords[0].t < last.t) { segWords[0].t = last.t; segWords[0].e = Math.max(segWords[0].e, last.t); }
    if (last && segWords[0] && last.e > segWords[0].t) last.e = segWords[0].t;
    words.push(...segWords);
    onProgress?.({ phase: 'transcribing', fraction: (i + 1) / segs.length, segment: i, segments: segs.length, words: segWords });
    // Yield so cancel messages are processed between segments.
    await new Promise((res) => setImmediate(res));
  }
  onProgress?.({ phase: 'done' });
  return {
    words,
    text: words.map((w) => w.w).join(' '),
    durationSec,
    segments: segs.map((s) => [round3(base + s.start / SAMPLE_RATE), round3(base + s.end / SAMPLE_RATE)]),
    elapsedMs: Math.round(performance.now() - t0),
  };
}
