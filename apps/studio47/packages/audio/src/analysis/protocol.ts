// Message protocol between the app and `analysis.worker.ts`, plus a promise client.
import type { AnalyzeOptions, AudioAnalysis } from './analyze.ts';
import type { LoudnessResult } from '../loudness/r128.ts';
import type { SilenceOptions, SilenceResult } from './silence.ts';
import type { DenoiseResult } from '../denoise/rnnoise.ts';
import type { PcmAudio } from '../types.ts';

export type WorkerRequest =
  | { id: number; op: 'analyze'; pcm: PcmAudio; opts?: Omit<AnalyzeOptions, 'onProgress'> }
  | { id: number; op: 'silences'; pcm: PcmAudio; opts?: SilenceOptions }
  | { id: number; op: 'loudness'; pcm: PcmAudio }
  | { id: number; op: 'denoise'; pcm: PcmAudio; mix?: number }
  | { id: number; op: 'decode'; bytes: ArrayBuffer };

export type WorkerResult = {
  analyze: AudioAnalysis; silences: Omit<SilenceResult, 'levels'> & { levels: Float32Array };
  loudness: LoudnessResult; denoise: DenoiseResult; decode: PcmAudio;
};

export type WorkerResponse =
  | { id: number; type: 'progress'; p: number }
  | { id: number; type: 'done'; result: unknown }
  | { id: number; type: 'error'; message: string };

/** Minimal Worker shape (real Workers satisfy it). */
export interface WorkerLike {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  removeEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  terminate?(): void;
}

/** Transfer list for a PCM payload (copy the channels first if the caller still needs them). */
export const pcmTransfer = (pcm: PcmAudio): Transferable[] => [...new Set(pcm.channels.map((c) => c.buffer as ArrayBuffer))];

type Op = WorkerRequest['op'];
/** Payload of a request without its id / op. */
export type WorkerPayload<K extends Op> = Omit<Extract<WorkerRequest, { op: K }>, 'id' | 'op'>;

/** Promise client for the analysis worker. */
export class AudioWorkerClient {
  private next = 1;
  constructor(readonly worker: WorkerLike) {}

  /**
   * Run one request. PCM buffers are transferred (zero-copy) unless `copy` is true.
   */
  run<K extends Op>(op: K, payload: WorkerPayload<K>, opts: { onProgress?: (p: number) => void; copy?: boolean; signal?: AbortSignal } = {}): Promise<WorkerResult[K]> {
    const id = this.next++;
    let msg = { ...payload, op, id } as unknown as WorkerRequest;
    if (opts.copy && 'pcm' in msg) msg = { ...msg, pcm: { sampleRate: msg.pcm.sampleRate, channels: msg.pcm.channels.map((c) => c.slice()) } };
    const transfer = 'pcm' in msg ? pcmTransfer(msg.pcm) : msg.op === 'decode' ? [msg.bytes] : [];
    return new Promise((resolve, reject) => {
      const onMsg = (e: MessageEvent) => {
        const r = e.data as WorkerResponse;
        if (!r || r.id !== id) return;
        if (r.type === 'progress') { opts.onProgress?.(r.p); return; }
        this.worker.removeEventListener('message', onMsg);
        if (r.type === 'done') resolve(r.result as WorkerResult[K]); else reject(new Error(r.message));
      };
      this.worker.addEventListener('message', onMsg);
      opts.signal?.addEventListener('abort', () => { this.worker.removeEventListener('message', onMsg); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
      this.worker.postMessage(msg, transfer);
    });
  }

  terminate(): void { this.worker.terminate?.(); }
}

/** Start the bundled analysis worker (Vite/rolldown emit it as a separate module chunk). */
export function createAudioWorker(): AudioWorkerClient {
  return new AudioWorkerClient(new Worker(new URL('../analysis.worker.ts', import.meta.url), { type: 'module', name: 's47-audio' }));
}
