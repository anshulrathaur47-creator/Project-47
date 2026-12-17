// Worker entry for heavy audio jobs (beat / silence / loudness analysis, RNNoise, WAV decode).
// Talks the protocol in analysis/protocol.ts; use `createAudioWorker()` to start it.
import { analyzeAudio } from './analysis/analyze.ts';
import { detectSilences } from './analysis/silence.ts';
import { measureLoudness } from './loudness/r128.ts';
import { denoise } from './denoise/rnnoise.ts';
import { decodeWav } from './io/wav.ts';
import { mixdown } from './dsp/util.ts';
import type { WorkerRequest, WorkerResponse } from './analysis/protocol.ts';

interface Scope { postMessage(m: WorkerResponse, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null }
const scope = self as unknown as Scope;

scope.onmessage = async (e) => {
  const req = e.data;
  const progress = (p: number) => scope.postMessage({ id: req.id, type: 'progress', p });
  try {
    let result: unknown;
    const transfer: Transferable[] = [];
    switch (req.op) {
      case 'analyze': result = analyzeAudio(req.pcm, undefined, { ...req.opts, onProgress: progress }); break;
      case 'silences': result = detectSilences(mixdown(req.pcm), req.pcm.sampleRate, req.opts); break;
      case 'loudness': result = measureLoudness(req.pcm); break;
      case 'denoise': {
        const r = await denoise(req.pcm, undefined, { mix: req.mix, onProgress: progress });
        result = r; transfer.push(...r.pcm.channels.map((c) => c.buffer as ArrayBuffer));
        break;
      }
      case 'decode': {
        const pcm = decodeWav(req.bytes);
        result = pcm; transfer.push(...pcm.channels.map((c) => c.buffer as ArrayBuffer));
        break;
      }
      default: throw new Error(`unknown op ${(req as { op: string }).op}`);
    }
    scope.postMessage({ id: req.id, type: 'done', result }, transfer);
  } catch (err) {
    scope.postMessage({ id: req.id, type: 'error', message: (err as Error)?.message ?? String(err) });
  }
};
