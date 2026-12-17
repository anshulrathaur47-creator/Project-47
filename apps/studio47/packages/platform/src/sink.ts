/**
 * Shared {@link WritableSink} machinery: write serialisation, size tracking, poisoning after a
 * failed write, idempotent abort and the mediabunny-compatible `WritableStream`.
 * Each platform only supplies the raw positional write / finish / discard operations.
 */
import { PlatformError, fromDomError } from './errors.ts';
import type { ExportedFile, StreamTargetChunk, WritableSink } from './types.ts';

export interface SinkBackend {
  /** Write bytes at `position`. Calls are already serialised (never concurrent). */
  writeAt(position: number, data: Uint8Array, end: number): Promise<void>;
  /** Flush and finalise; `size` is the final file length. */
  finish(size: number): Promise<ExportedFile>;
  /** Remove the partial output. */
  discard(): Promise<void>;
}

/** Wrap a backend into a WritableSink. */
export function createSink(name: string, backend: WritableSink['backend'], impl: SinkBackend): WritableSink {
  let size = 0;
  let tail: Promise<void> = Promise.resolve();
  let failure: unknown = null;
  let state: 'open' | 'closing' | 'closed' | 'aborted' = 'open';
  let closeResult: Promise<ExportedFile> | null = null;

  const write = (position: number, data: Uint8Array): Promise<void> => {
    if (state !== 'open') return Promise.reject(new PlatformError('INVALID_ARG', `Export sink "${name}" is ${state}`));
    if (failure) return Promise.reject(failure);
    if (!Number.isSafeInteger(position) || position < 0) return Promise.reject(new PlatformError('INVALID_ARG', `Bad write position ${position}`));
    if (!(data instanceof Uint8Array)) return Promise.reject(new PlatformError('INVALID_ARG', 'Sink data must be a Uint8Array'));
    // Copy: callers (mediabunny) may reuse their buffer after the promise resolves... or before.
    const copy = data.slice();
    const end = position + copy.length;
    const p = tail.then(async () => {
      if (failure) throw failure;
      if (state === 'aborted') throw new PlatformError('CANCELLED');
      try {
        await impl.writeAt(position, copy, end);
      } catch (e) {
        failure = e instanceof PlatformError ? e : fromDomError(e);
        throw failure;
      }
      if (end > size) size = end;
    });
    tail = p.catch(() => {});
    return p;
  };

  const sink: WritableSink = {
    name,
    backend,
    get size() { return size; },
    write,
    close() {
      if (closeResult) return closeResult;
      if (state === 'aborted') return Promise.reject(new PlatformError('CANCELLED'));
      state = 'closing';
      closeResult = tail.then(async () => {
        if (failure) {
          await impl.discard().catch(() => {});
          state = 'aborted';
          throw failure;
        }
        try {
          const r = await impl.finish(size);
          state = 'closed';
          return r;
        } catch (e) {
          await impl.discard().catch(() => {});
          state = 'aborted';
          throw e instanceof PlatformError ? e : fromDomError(e);
        }
      });
      return closeResult;
    },
    async abort() {
      if (closeResult) { await closeResult.then(() => {}, () => {}); return; } // close already decided the outcome
      if (state === 'aborted' || state === 'closed') return;
      state = 'aborted';
      await tail;
      await impl.discard().catch(() => {});
    },
    get writable() {
      return writable;
    },
  };

  const writable = new WritableStream<StreamTargetChunk>({
    write: (chunk) => {
      if (chunk.type !== 'write') throw new PlatformError('INVALID_ARG', `Unsupported chunk type ${String((chunk as { type: unknown }).type)}`);
      return write(chunk.position, chunk.data);
    },
    close: async () => { await sink.close(); },
    abort: async () => { await sink.abort(); },
  });
  return sink;
}

/**
 * In-memory sink (last-resort fallback). Keeps chunks sparse until close, then assembles one
 * buffer applying writes in order (later writes win on overlap).
 */
export function memorySinkBackend(onFinish: (blob: Blob, size: number) => Promise<ExportedFile>): SinkBackend {
  let chunks: { pos: number; data: Uint8Array }[] = [];
  return {
    async writeAt(position, data) {
      chunks.push({ pos: position, data });
    },
    async finish(size) {
      const out = new Uint8Array(size);
      for (const c of chunks) out.set(c.data, c.pos);
      chunks = [];
      return onFinish(new Blob([out]), size);
    },
    async discard() { chunks = []; },
  };
}
