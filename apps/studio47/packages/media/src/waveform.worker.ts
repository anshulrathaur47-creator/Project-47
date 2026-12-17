/**
 * Worker entry for waveform peaks. Create it with the Vite worker pattern:
 *   new Worker(new URL('@s47/media/waveform.worker.ts', import.meta.url), { type: 'module' })
 * and talk to it with {@link WaveformWorkerClient} (see workerClients.ts).
 */
import { exposeWorker } from './worker/rpc.ts';
import { decodeWaveform, type PeaksOptions } from './waveform.ts';
import type { MediaInput } from './source.ts';

exposeWorker({
  async waveform(args, { signal, progress }) {
    const [src, opts] = args as [MediaInput, PeaksOptions | undefined];
    const peaks = await decodeWaveform(src, { ...opts, signal, onProgress: progress });
    return { result: peaks, transfer: [peaks.min.buffer, peaks.max.buffer, peaks.rms.buffer] };
  },
});
