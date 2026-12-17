/** Minimal typings for the parts of sherpa-onnx-node@2.0.4 Studio47 uses. */
declare module 'sherpa-onnx-node' {
  export interface OfflineRecognizerConfig {
    featConfig?: { sampleRate: number; featureDim: number };
    modelConfig: {
      omnilingual?: { model: string };
      tokens: string;
      numThreads?: number;
      provider?: string;
      debug?: number | boolean;
    };
    decodingMethod?: string;
  }
  export interface OfflineRecognizerResult {
    text: string;
    tokens: string[];
    timestamps: number[];
    lang?: string;
    [k: string]: unknown;
  }
  export class OfflineStream {
    acceptWaveform(obj: { sampleRate: number; samples: Float32Array }): void;
  }
  export class OfflineRecognizer {
    constructor(config: OfflineRecognizerConfig);
    static createAsync(config: OfflineRecognizerConfig): Promise<OfflineRecognizer>;
    createStream(): OfflineStream;
    decode(stream: OfflineStream): void;
    decodeAsync(stream: OfflineStream): Promise<void>;
    getResult(stream: OfflineStream): OfflineRecognizerResult;
  }
  export interface VadConfig {
    sileroVad: {
      model: string;
      threshold?: number;
      minSilenceDuration?: number;
      minSpeechDuration?: number;
      windowSize?: number;
      maxSpeechDuration?: number;
    };
    sampleRate?: number;
    numThreads?: number;
    provider?: string;
    debug?: boolean | number;
  }
  export interface SpeechSegment { start: number; samples: Float32Array }
  export class Vad {
    constructor(config: VadConfig, bufferSizeInSeconds: number);
    acceptWaveform(samples: Float32Array): void;
    isEmpty(): boolean;
    isDetected(): boolean;
    pop(): void;
    front(enableExternalBuffer?: boolean): SpeechSegment;
    reset(): void;
    flush(): void;
  }
  export class LinearResampler {
    constructor(inputSampleRate: number, outputSampleRate: number);
    resample(samples: Float32Array): Float32Array;
    flush(samples: Float32Array): Float32Array;
  }
  export const version: string;
  export const onnxruntimeVersion: string;
}
