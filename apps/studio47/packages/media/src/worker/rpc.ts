/**
 * Minimal typed RPC over postMessage for the decode workers (thumbs / waveform). Supports transfers,
 * progress events and cancellation (AbortSignal on the caller side → AbortController in the worker).
 */
export interface RpcRequest { id: number; op: string; args: unknown[] }
export type RpcMessage =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string; name?: string }
  | { id: number; progress: number };

export type RpcHandler = (args: unknown[], ctx: { signal: AbortSignal; progress: (p: number) => void }) => Promise<{ result: unknown; transfer?: Transferable[] }>;

interface WorkerScopeLike {
  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  postMessage(msg: unknown, transfer?: Transferable[]): void;
}

/** Worker side: serve `handlers` on the given scope (default `self`). */
export function exposeWorker(handlers: Record<string, RpcHandler>, scope: WorkerScopeLike = self as unknown as WorkerScopeLike): void {
  const running = new Map<number, AbortController>();
  scope.addEventListener('message', (e: MessageEvent) => {
    const msg = e.data as RpcRequest | { cancel: number };
    if ('cancel' in msg) { running.get(msg.cancel)?.abort(new DOMException('Aborted', 'AbortError')); return; }
    const h = handlers[msg.op];
    if (!h) { scope.postMessage({ id: msg.id, ok: false, error: `Unknown op ${msg.op}` }); return; }
    const ac = new AbortController();
    running.set(msg.id, ac);
    h(msg.args, { signal: ac.signal, progress: (p) => scope.postMessage({ id: msg.id, progress: p }) })
      .then(({ result, transfer }) => scope.postMessage({ id: msg.id, ok: true, result }, transfer ?? []))
      .catch((err: unknown) => scope.postMessage({ id: msg.id, ok: false, error: err instanceof Error ? err.message : String(err), name: err instanceof Error ? err.name : undefined }))
      .finally(() => running.delete(msg.id));
  });
}

interface WorkerLike {
  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  terminate?(): void;
}

/** Caller side: wraps a Worker. */
export class RpcClient {
  private seq = 0;
  private readonly pending = new Map<number, { resolve(v: unknown): void; reject(e: unknown): void; progress?: (p: number) => void }>();
  constructor(private readonly worker: WorkerLike) {
    worker.addEventListener('message', (e: MessageEvent) => {
      const m = e.data as RpcMessage;
      const p = this.pending.get(m.id);
      if (!p) return;
      if ('progress' in m) { p.progress?.(m.progress); return; }
      this.pending.delete(m.id);
      if (m.ok) p.resolve(m.result);
      else { const err = new Error(m.error); if (m.name) err.name = m.name; p.reject(err); }
    });
  }
  call<T>(op: string, args: unknown[], opts: { transfer?: Transferable[]; signal?: AbortSignal; onProgress?: (p: number) => void } = {}): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      if (opts.signal?.aborted) { reject(opts.signal.reason ?? new DOMException('Aborted', 'AbortError')); return; }
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, progress: opts.onProgress });
      opts.signal?.addEventListener('abort', () => {
        if (!this.pending.has(id)) return;
        this.worker.postMessage({ cancel: id });
        this.pending.delete(id);
        reject(opts.signal!.reason ?? new DOMException('Aborted', 'AbortError'));
      }, { once: true });
      this.worker.postMessage({ id, op, args } satisfies RpcRequest, opts.transfer ?? []);
    });
  }
  terminate(): void {
    for (const p of this.pending.values()) p.reject(new Error('Worker terminated'));
    this.pending.clear();
    this.worker.terminate?.();
  }
}
