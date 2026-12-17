// @s47/audio public API. No side effects on import (the RNNoise wasm and the worker load lazily).
import type { Registries } from '@s47/core';
import { AUDIO_TOOLS } from './tools.ts';

export type { PcmAudio, AudioBufferLike, AudioInput, Range } from './types.ts';

// mix
export { buildOfflineMix, renderOfflineMix, createAudioMixer, buildLiveMix, prepareMix, scheduleVoices, createTrackNodes,
  type MixOptions, type OfflineMixOptions, type OfflineMixResult, type LiveMix, type LiveMixOptions, type LiveMeter, type PreparedMix, type ScheduledMix, type TrackNodes } from './mix/graph.ts';
export { planMix, audioEnd, voiceSourceTime, trackGainOf, SFX_TRACK_ID, type MixPlan, type MixVoice, type MixTrack, type PlanOptions, type TrackRole } from './mix/plan.ts';
export { envelopeAt, sampleEnvelope, simplifyEnvelope, multiplyEnvelopes, scheduleEnvelope, constantEnvelope, scaleEnvelope, type Envelope, type AudioParamLike } from './mix/envelope.ts';
export { AUTO_FADE, fadeEnvelope, equalPowerIn, equalPowerOut, type FadeSpec } from './mix/fades.ts';
export { classifyTracks, speechFromWords, speechFromAudio, speechActivity, duckEnvelope, applyDucking, canDuck, duckDbAt, sourceRangeToTimeline, type DuckingOptions } from './mix/ducking.ts';
export { renderPlanPcm, panGainsMono, stereoPanMatrix, type PcmMixOptions, type PcmMixResult } from './mix/pcm.ts';
export { AudioDecodeCache, sharedDecodeCache, decodeToPcm, pcmToAudioBuffer, audioBufferToPcm, type DecodeTarget, type SfxLoadResult } from './mix/decode.ts';
export { masterInPlace, type MasterOptions, type MasterReport } from './mix/master.ts';
export { defaultCues, AUTO_TRANSITION_SFX } from './mix/cues.ts';

// loudness
export { measureLoudness, integratedLoudness, kWeightingFilters, filterCascade, channelWeight, LOUDNESS_TARGETS, type LoudnessResult, type LoudnessOptions, type Biquad } from './loudness/r128.ts';
export { truePeak, truePeakEnvelope, oversamplingKernels } from './loudness/truepeak.ts';
export { limitInPlace, type LimiterOptions, type LimiterReport } from './loudness/limiter.ts';
export { normalizeInPlace, type NormalizeOptions, type NormalizeReport } from './loudness/normalize.ts';

// analysis
export { analyzeAudio, toAssetAnalysis, analysisCommand, type AnalyzeOptions, type AudioAnalysis } from './analysis/analyze.ts';
export { stft, frameToTime, bandEnergy, type Spectrogram, type StftOptions } from './analysis/stft.ts';
export { spectralFlux, pickOnsets, detectOnsets, type OnsetOptions, type OnsetResult } from './analysis/onset.ts';
export { estimateTempo, autocorrelate, detrendEnvelope, type TempoOptions, type TempoResult } from './analysis/tempo.ts';
export { trackBeats, bpmFromBeats, type BeatTrackOptions } from './analysis/beatDP.ts';
export { detectDownbeats, correctBeatPhase, lowBandFlux, type DownbeatResult, type PhaseCorrection } from './analysis/downbeat.ts';
export { detectSilences, rmsLevels, activityRanges, mergeClose, type SilenceOptions, type SilenceRange, type SilenceResult } from './analysis/silence.ts';
export { detectFillers, fillerRanges, normalizeWord, HESITATIONS, DISCOURSE, type FillerHit, type FillerKind, type FillerOptions } from './analysis/fillers.ts';
export { cutSilencesPlan, cutSilencesCommands, cutFillersPlan, cutFillersCommands, beatSyncPlan, beatSyncSegments, beatMarkersCommands, mapRangeToTimeline,
  type ClipMapping, type CutSilencesOptions, type BeatSyncClip, type BeatSyncOptions } from './analysis/plans.ts';
export { waveformPeaks } from './analysis/peaks.ts';
export { AudioWorkerClient, createAudioWorker, pcmTransfer, type WorkerRequest, type WorkerResponse, type WorkerResult, type WorkerLike, type WorkerPayload } from './analysis/protocol.ts';

// denoise
export { denoise, loadRnnoise, RNNOISE_RATE, RNNOISE_FRAME, RNNOISE_DELAY, type DenoiseOptions, type DenoiseResult } from './denoise/rnnoise.ts';

// synth
export { SYNTH_SFX, SYNTH_ALIASES, synthDef, parseSynthId, synthSfx, synthBed, noteFreq, createSynth, type SynthSfxDef, type SynthOptions, type BedOptions, type BedMood, type Synth } from './synth/index.ts';

// library
export { librarySounds, librarySound, libraryCategories, type LibrarySound, type LibrarySource } from './library/manifest.ts';
export { searchLibrary, searchSounds, pickMusicBed, type LibrarySearchOptions, type LibraryHit } from './library/search.ts';

// io + dsp helpers
export { decodeWav, encodeWav, isWav } from './io/wav.ts';
export { dbToGain, gainToDb, toPcm, mixdown, rms, peakAbs, hashSamples, hann, median, percentile, movingMedian, nearestZeroCrossing } from './dsp/util.ts';
export { FFT, getFFT, nextPow2 } from './dsp/fft.ts';
export { resample, hermiteAt } from './dsp/resample.ts';

// tools
export { AUDIO_TOOLS, audioAnalyzeTool, silenceCutTool, fillerCutTool, denoiseTool } from './tools.ts';

/** Registers the audio AiTools: audio-analyze, silence-cut, filler-cut, denoise. */
export function registerAll(reg: Registries): void {
  for (const t of AUDIO_TOOLS) reg.aiTools.register(t);
}
