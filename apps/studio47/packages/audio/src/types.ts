// Shared audio data types for @s47/audio. Plain typed arrays so every function works in
// Node, in a worker (no AudioBuffer there) and in the browser.
import type { Sec } from '@s47/core';

/** Planar PCM audio: one Float32Array per channel, all the same length, samples in [-1, 1]. */
export interface PcmAudio {
  sampleRate: number;
  channels: Float32Array[];
}

/** The subset of `AudioBuffer` this package reads. Real AudioBuffers satisfy it. */
export interface AudioBufferLike {
  readonly sampleRate: number;
  readonly length: number;
  readonly duration: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

/** Anything audio-ish accepted by the analysis/loudness entry points. */
export type AudioInput = PcmAudio | AudioBufferLike | Float32Array | Float32Array[];

/** A time range in seconds, `[start, end)`. */
export type Range = [Sec, Sec];
