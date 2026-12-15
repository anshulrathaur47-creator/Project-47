/**
 * Push-to-pull adapter: turns callback-style native progress into an `AsyncIterable` with
 * cancellation. Used for ASR, model download and ffmpeg on every platform.
 */
import { PlatformError } from '../errors.ts';

export interface JobControls<T> {
  /** Emit one item (buffered until the consumer pulls). Ignored after end. */
  emit(item: T): void;
}

export interface JobHandle<R> {
  /** Settles when the native job ends. */
  result: Promise<R>;
  /** Ask the native side to stop. Called at most once. */
  cancel?: () => void | Promise<void>;
  /** Release listeners. Always called exactly once when the job settles or is cancelled. */
  cleanup?: () => void | Promise<void>;
}

/**
 * Run a native job lazily on first iteration and stream its events.
 *
 * - `start` is called when the consumer first calls `next()`. A synchronous throw or a rejected
 *   `result` surfaces as a rejection of `next()`, after any already-buffered items.
 * - `finish(result)` maps the job's result to the final item(s).
 * - The consumer leaving early (`break`, `return()`) or `signal` aborting calls `cancel()`;
 *   an abort makes the pending `next()` reject with `CANCELLED`.
 */
export function jobIterable<T, R>(
  start: (ctl: JobControls<T>) => JobHandle<R> | Promise<JobHandle<R>>,
  finish: (result: R) => T[],
  opts: { signal?: AbortSignal; mapError?: (e: unknown) => unknown } = {},
): AsyncIterable<T> {
  return {
    [Symbol.asyncIterator](): AsyncIterator<T> {
      const queue: T[] = [];
      let waiter: { resolve: (r: IteratorResult<T>) => void; reject: (e: unknown) => void } | null = null;
      let state: 'idle' | 'running' | 'done' | 'failed' = 'idle';
      let error: unknown;
      let handle: JobHandle<R> | null = null;
      let cancelled = false;
      let cleaned = false;
      const { signal, mapError = (e: unknown) => e } = opts;

      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        signal?.removeEventListener('abort', onAbort);
        try { void Promise.resolve(handle?.cleanup?.()).catch(() => {}); } catch { /* ignore */ }
      };
      const flush = () => {
        if (!waiter) return;
        if (queue.length) { const w = waiter; waiter = null; w.resolve({ value: queue.shift() as T, done: false }); return; }
        if (state === 'done') { const w = waiter; waiter = null; w.resolve({ value: undefined, done: true }); return; }
        if (state === 'failed') { const w = waiter; waiter = null; w.reject(error); }
      };
      const fail = (e: unknown) => {
        if (state === 'done' || state === 'failed') return;
        state = 'failed';
        error = e;
        cleanup();
        flush();
      };
      const callCancel = (h: JobHandle<R>) => {
        try { void Promise.resolve(h.cancel?.()).catch(() => {}); } catch { /* ignore */ }
      };
      const doCancel = () => {
        if (cancelled) return;
        cancelled = true;
        if (handle) callCancel(handle); // else: cancelled once start() resolves
      };
      function onAbort() {
        doCancel();
        queue.length = 0;
        fail(new PlatformError('CANCELLED'));
      }

      const begin = async () => {
        state = 'running';
        if (signal?.aborted) { onAbort(); return; }
        signal?.addEventListener('abort', onAbort, { once: true });
        let h: JobHandle<R>;
        try {
          h = await start({ emit: (item) => { if (state === 'running') { queue.push(item); flush(); } } });
        } catch (e) { fail(mapError(e)); return; }
        handle = h;
        if (cancelled || state !== 'running') {
          // consumer left or aborted while the job was starting
          callCancel(h);
          h.result.catch(() => {});
          try { void Promise.resolve(h.cleanup?.()).catch(() => {}); } catch { /* ignore */ }
          return;
        }
        h.result.then(
          (r) => {
            if (state !== 'running') return;
            try { queue.push(...finish(r)); } catch (e) { fail(e); return; }
            state = 'done';
            cleanup();
            flush();
          },
          (e) => fail(cancelled ? new PlatformError('CANCELLED', undefined, { cause: e }) : mapError(e)),
        );
      };

      return {
        next() {
          if (state === 'idle') void begin();
          return new Promise<IteratorResult<T>>((resolve, reject) => {
            if (waiter) { reject(new Error('jobIterable: concurrent next() calls are not supported')); return; }
            waiter = { resolve, reject };
            flush();
          });
        },
        async return() {
          if (state === 'running' || state === 'idle') {
            doCancel();
            state = 'done';
            queue.length = 0;
            cleanup();
          }
          return { value: undefined, done: true };
        },
      };
    },
  };
}

/** An AsyncIterable that rejects with `err` on first `next()`. */
export function failingIterable<T>(err: () => unknown): AsyncIterable<T> {
  return {
    [Symbol.asyncIterator]() {
      return { next: () => Promise.reject(err()) } as AsyncIterator<T>;
    },
  };
}

/** Collect every item of an async iterable (tests and simple callers). */
export async function collect<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const x of it) out.push(x);
  return out;
}

let reqCounter = 0;
/** Unique-enough request id for native jobs (not used in render code, so Date.now is fine here). */
export function newRequestId(prefix = 'r'): string {
  reqCounter = (reqCounter + 1) % 1e9;
  return `${prefix}${Date.now().toString(36)}${reqCounter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}
