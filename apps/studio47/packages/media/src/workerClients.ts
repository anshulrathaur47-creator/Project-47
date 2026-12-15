/**
 * Typed clients for the decode workers. The app constructs the Worker (so the bundler can see the
 * `new URL(..., import.meta.url)` pattern) and hands it in:
 *
 * ```ts
 * const thumbs = new ThumbsWorkerClient(new Worker(new URL('@s47/media/thumbs.worker.ts', import.meta.url), { type: 'module' }));
 * const strip = await thumbs.thumbs(file, { count: 10, height: 480 });
 * ```
 */
import { RpcClient } from './worker/rpc.ts';
import type { ThumbOptions, ThumbStrip } from './thumbs.ts';
import type { Peaks, PeaksOptions } from './waveform.ts';
import type { MediaInput } from './source.ts';

type WorkerLike = ConstructorParameters<typeof RpcClient>[0];

export class ThumbsWorkerClient {
  private readonly rpc: RpcClient;
  constructor(worker: WorkerLike) { this.rpc = new RpcClient(worker); }
  /** Filmstrip in the worker; `signal` cancels the decode there. Inputs (Blob/URL) are structured-cloned, not copied. */
  thumbs(src: MediaInput, opts: Omit<ThumbOptions, 'signal'> = {}, signal?: AbortSignal): Promise<ThumbStrip> {
    return this.rpc.call<ThumbStrip>('thumbs', [src, opts], { signal });
  }
  terminate(): void { this.rpc.terminate(); }
}

export class WaveformWorkerClient {
  private readonly rpc: RpcClient;
  constructor(worker: WorkerLike) { this.rpc = new RpcClient(worker); }
  waveform(src: MediaInput, opts: PeaksOptions = {}, signal?: AbortSignal, onProgress?: (p: number) => void): Promise<Peaks> {
    return this.rpc.call<Peaks>('waveform', [src, opts], { signal, onProgress });
  }
  terminate(): void { this.rpc.terminate(); }
}
