/**
 * ASR utilityProcess entry (forked by main with utilityProcess.fork).
 * Keeps the recognizer loaded between requests; main kills the process after idle time.
 *
 * Parent -> child:  { type:'transcribe', reqId, req: S47AsrRequest, paths: AsrModelPaths, ffmpeg: string|null }
 *                   { type:'cancel', reqId }
 * Child -> parent:  { type:'progress', reqId, progress: S47AsrProgress }
 *                   { type:'result', reqId, result: S47AsrResult }
 *                   { type:'error', reqId, message }
 *
 * Audio decode choice: WAV is parsed here; other formats use the optional ffmpeg when
 * installed; otherwise NEEDS_PCM is returned and the renderer decodes (AudioContext /
 * WebCodecs) and resends as `wavPcm`. See S47AsrRequest in the IPC contract.
 */
import type { S47AsrRequest } from '@s47/platform/ipc-contract';
import { AsrModelPaths, AsrEngine, loadEngine, loadInput, transcribePcm } from './asr-core';

interface ParentPort {
  on(ev: 'message', cb: (e: { data: unknown }) => void): void;
  postMessage(m: unknown): void;
}
const port = (process as unknown as { parentPort: ParentPort }).parentPort;

let engine: AsrEngine | null = null;
let engineKey = '';
const jobs = new Map<string, AbortController>();
// One decode at a time: the recognizer already uses several threads.
let queue: Promise<void> = Promise.resolve();

async function getEngine(paths: AsrModelPaths, threads: number | undefined, reqId: string) {
  const key = `${paths.model}|${paths.tokens}|${threads ?? ''}`;
  if (!engine || engineKey !== key) {
    port.postMessage({ type: 'progress', reqId, progress: { phase: 'loading-model' } });
    engine = null;
    engine = await loadEngine(paths, threads);
    engineKey = key;
  }
  return engine;
}

async function handle(reqId: string, req: S47AsrRequest, paths: AsrModelPaths, ffmpeg: string | null) {
  const ac = jobs.get(reqId)!;
  try {
    const eng = await getEngine(paths, req.numThreads, reqId);
    if (ac.signal.aborted) throw new Error('CANCELLED: cancelled');
    port.postMessage({ type: 'progress', reqId, progress: { phase: 'decoding-audio' } });
    const pcm = await loadInput(req, ffmpeg, ac.signal);
    const result = await transcribePcm(eng, pcm, {
      signal: ac.signal,
      timeOffsetSec: req.startSec ?? 0,
      onProgress: (progress) => port.postMessage({ type: 'progress', reqId, progress }),
    });
    port.postMessage({ type: 'result', reqId, result });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    port.postMessage({ type: 'error', reqId, message: /^[A-Z_]+: /.test(msg) ? msg : `ASR_FAILED: ${msg}` });
  } finally {
    jobs.delete(reqId);
  }
}

port.on('message', (e) => {
  const m = e.data as { type: string; reqId: string; req?: S47AsrRequest; paths?: AsrModelPaths; ffmpeg?: string | null };
  if (m.type === 'transcribe') {
    jobs.set(m.reqId, new AbortController());
    queue = queue.then(() => handle(m.reqId, m.req!, m.paths!, m.ffmpeg ?? null));
  } else if (m.type === 'cancel') {
    jobs.get(m.reqId)?.abort();
  }
});
