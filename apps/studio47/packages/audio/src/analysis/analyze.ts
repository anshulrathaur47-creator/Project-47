// analyzeAudio(): one call for beats, downbeats, BPM, onsets, silences, loudness and peaks.
import { cmd, type AssetAnalysis, type CommandOf, type Id, type Sec } from '@s47/core';
import type { AudioInput } from '../types.ts';
import { mixdown, toPcm } from '../dsp/util.ts';
import { stft } from './stft.ts';
import { detectOnsets, type OnsetOptions } from './onset.ts';
import { estimateTempo, type TempoOptions } from './tempo.ts';
import { trackBeats, bpmFromBeats, type BeatTrackOptions } from './beatDP.ts';
import { detectDownbeats, correctBeatPhase } from './downbeat.ts';
import { detectSilences, type SilenceOptions, type SilenceRange } from './silence.ts';
import { measureLoudness } from '../loudness/r128.ts';
import { waveformPeaks } from './peaks.ts';

export interface AnalyzeOptions {
  /** Which parts to compute. Default: all. */
  beats?: boolean; silences?: boolean; loudness?: boolean; peaks?: boolean;
  /** STFT size/hop. Defaults 1024/512 (BRIEF §1.7). */
  nFft?: number; hop?: number;
  onset?: OnsetOptions;
  tempo?: TempoOptions;
  beat?: BeatTrackOptions;
  silence?: SilenceOptions;
  /** Waveform peak buckets per second. Default 100. */
  peaksPerSecond?: number;
  /** Move a grid locked on off-beat hi-hats onto the kicks (low-band check). Default true. */
  phaseCorrection?: boolean;
  /** Beats per bar for downbeats. Default 4. */
  beatsPerBar?: number;
  /** Progress callback 0..1. */
  onProgress?: (p: number) => void;
}

export interface AudioAnalysis {
  duration: Sec;
  sampleRate: number;
  bpm?: number;
  bpmConfidence?: number;
  /** Half/double tempo nearly as strong: offer a ×2 / ÷2 toggle (tap tempo). */
  octaveAmbiguous?: boolean;
  tempoAlternatives?: { bpm: number; ratio: number }[];
  beats: Sec[];
  downbeats: Sec[];
  onsets: Sec[];
  silences: SilenceRange[];
  noiseFloorDb?: number;
  loudnessLUFS?: number;
  loudnessRange?: number;
  truePeakDb?: number;
  /** Interleaved min/max per bucket (`peaksPerSecond` buckets per second). */
  peaks?: Float32Array;
  peaksPerSecond?: number;
}

/**
 * Analyse audio. Accepts an AudioBuffer, PcmAudio, a mono Float32Array or channel arrays
 * (the last two need `sampleRate`). Pure and deterministic; safe to run in a worker.
 */
export function analyzeAudio(input: AudioInput, sampleRate?: number, opts: AnalyzeOptions = {}): AudioAnalysis {
  const pcm = toPcm(input, sampleRate);
  const sr = pcm.sampleRate;
  const mono = mixdown(pcm);
  const duration = mono.length / sr;
  const want = (k: 'beats' | 'silences' | 'loudness' | 'peaks') => opts[k] !== false;
  const progress = opts.onProgress ?? (() => {});
  const out: AudioAnalysis = { duration, sampleRate: sr, beats: [], downbeats: [], onsets: [], silences: [] };
  if (want('beats')) {
    const spec = stft(mono, sr, { nFft: opts.nFft ?? 1024, hop: opts.hop ?? 512 });
    progress(0.25);
    const on = detectOnsets(spec, opts.onset);
    out.onsets = on.onsets;
    const tempo = estimateTempo(on.envelope, on.frameTime, opts.tempo);
    let beats = on.onsets.length >= 2 ? trackBeats(on.envelope, on.frameTime, tempo.periodFrames, opts.beat) : [];
    if (opts.phaseCorrection !== false) beats = correctBeatPhase(spec, beats, on.envelope).beats;
    out.beats = beats;
    const refined = opts.tempo?.tapBpm ? undefined : bpmFromBeats(beats);
    // trust the beat-grid fit when it agrees with the autocorrelation estimate (±4 %)
    out.bpm = refined && Math.abs(refined / tempo.bpm - 1) < 0.04 ? refined : tempo.bpm;
    out.bpm = Math.round(out.bpm * 100) / 100;
    out.bpmConfidence = beats.length >= 2 ? tempo.confidence : 0;
    out.octaveAmbiguous = tempo.octaveAmbiguous;
    out.tempoAlternatives = tempo.alternatives.map((a) => ({ bpm: Math.round(out.bpm! * (a.bpm / tempo.bpm) * 100) / 100, ratio: a.ratio }));
    out.downbeats = detectDownbeats(spec, beats, { beatsPerBar: opts.beatsPerBar }).downbeats;
    progress(0.55);
  }
  if (want('silences')) {
    const s = detectSilences(mono, sr, opts.silence);
    out.silences = s.silences;
    out.noiseFloorDb = s.noiseFloorDb;
    progress(0.7);
  }
  if (want('loudness')) {
    const l = measureLoudness(pcm);
    out.loudnessLUFS = l.integrated;
    out.loudnessRange = l.range;
    out.truePeakDb = l.truePeakDb;
    progress(0.95);
  }
  if (want('peaks')) {
    const pps = opts.peaksPerSecond ?? 100;
    out.peaks = waveformPeaks(mono, Math.max(1, Math.round(duration * pps)));
    out.peaksPerSecond = pps;
  }
  progress(1);
  return out;
}

/** Convert an analysis to the project's `AssetAnalysis` fields (silences use the cut ranges). */
export function toAssetAnalysis(a: AudioAnalysis): Partial<AssetAnalysis> {
  const r = (x: number) => Math.round(x * 1000) / 1000;
  const out: Partial<AssetAnalysis> = {};
  if (a.beats.length) { out.beats = a.beats.map(r); out.downbeats = a.downbeats.map(r); }
  if (a.bpm !== undefined && a.beats.length) out.bpm = a.bpm;
  out.silences = a.silences.map((s) => [r(s.cutStart), r(s.cutEnd)] as [Sec, Sec]);
  if (a.loudnessLUFS !== undefined && Number.isFinite(a.loudnessLUFS)) out.loudnessLUFS = Math.round(a.loudnessLUFS * 10) / 10;
  if (a.peaks) out.peaks = a.peaks;
  return out;
}

/** An `analysis.set` command storing the analysis on an asset (peaks are not serialised by core). */
export function analysisCommand(assetId: Id, a: AudioAnalysis): CommandOf<'analysis.set'> {
  const analysis = toAssetAnalysis(a);
  delete analysis.peaks;
  return cmd('analysis.set', { assetId, analysis }, 'Audio analysis');
}
