/**
 * Export sinks: where the muxed MP4 bytes go. mediabunny's `StreamTarget` emits positional writes
 * (`{position, data}`); with `fastStart: 'reserve'` it later patches the reserved `moov` area near the
 * start of the file, so sinks must support writes at arbitrary positions.
 *
 * - {@link WritableSink}: the interface (matches the platform `createExportSink()` result).
 * - {@link BlobSink}: in-memory for web/dev; overlapping writes are merged, the Blob is built once.
 * - {@link fileSystemWritableSink}: adapter for OPFS / File System Access `FileSystemWritableFileStream`.
 */

/** A positional byte sink. `write` may return a promise to apply backpressure. */
export interface WritableSink {
  write(position: number, chunk: Uint8Array): void | Promise<void>;
  close(): void | Promise<void>;
  /** Called when the export fails or is cancelled (delete the partial file). Optional. */
  abort?(reason?: unknown): void | Promise<void>;
}

interface Seg { start: number; data: Uint8Array }

/**
 * Apply a positional write to a sorted, non-overlapping segment list (later writes win).
 * Exported for tests. Mutates and returns `segs`.
 */
export function applyWrite(segs: Seg[], position: number, data: Uint8Array): Seg[] {
  if (data.length === 0) return segs;
  const end = position + data.length;
  // Fast path: append at the end (the common case while streaming).
  const last = segs[segs.length - 1];
  if (!last || position >= last.start + last.data.length) { segs.push({ start: position, data }); return segs; }
  const out: Seg[] = [];
  let inserted = false;
  for (const s of segs) {
    const sEnd = s.start + s.data.length;
    if (sEnd <= position || s.start >= end) {
      if (!inserted && s.start >= end) { out.push({ start: position, data }); inserted = true; }
      out.push(s);
      continue;
    }
    if (s.start < position) out.push({ start: s.start, data: s.data.subarray(0, position - s.start) });
    if (!inserted) { out.push({ start: position, data }); inserted = true; }
    if (sEnd > end) out.push({ start: end, data: s.data.subarray(end - s.start) });
  }
  if (!inserted) out.push({ start: position, data });
  segs.length = 0;
  segs.push(...out);
  return segs;
}

/** Collects the file in memory and exposes it as a Blob after `close()`. Gaps (never expected) are zero-filled. */
export class BlobSink implements WritableSink {
  private segs: Seg[] = [];
  private blob_: Blob | null = null;
  private aborted = false;
  constructor(readonly type = 'video/mp4') {}
  write(position: number, chunk: Uint8Array): void {
    if (this.blob_) throw new Error('BlobSink already closed');
    // StreamTarget may reuse its buffers: keep a private copy.
    applyWrite(this.segs, position, chunk.slice());
  }
  close(): void {
    const parts: BlobPart[] = [];
    let pos = 0;
    for (const s of this.segs) {
      if (s.start > pos) parts.push(new Uint8Array(s.start - pos));
      parts.push(s.data as Uint8Array<ArrayBuffer>);
      pos = s.start + s.data.length;
    }
    this.blob_ = new Blob(parts, { type: this.type });
    this.segs = [];
  }
  abort(): void { this.aborted = true; this.segs = []; }
  /** The finished file (after close). */
  get blob(): Blob {
    if (!this.blob_) throw new Error(this.aborted ? 'Export was aborted' : 'BlobSink not closed yet');
    return this.blob_;
  }
  /** Bytes written so far (end of the furthest write). */
  get size(): number {
    if (this.blob_) return this.blob_.size;
    const l = this.segs[this.segs.length - 1];
    return l ? l.start + l.data.length : 0;
  }
}

/** Structural type of `FileSystemWritableFileStream` (OPFS / File System Access). */
export interface FileSystemWritableLike {
  write(data: { type: 'write'; position: number; data: BufferSource }): Promise<void>;
  close(): Promise<void>;
  abort?(reason?: unknown): Promise<void>;
}
/** Adapt an OPFS/FSA writable stream (from `handle.createWritable()`) to a {@link WritableSink}. */
export function fileSystemWritableSink(w: FileSystemWritableLike): WritableSink {
  return {
    write: (position, chunk) => w.write({ type: 'write', position, data: chunk as Uint8Array<ArrayBuffer> }),
    close: () => w.close(),
    abort: (r) => w.abort?.(r),
  };
}

/** Wrap a sink as the WritableStream mediabunny's `StreamTarget` expects. Counts bytes written. */
export function sinkToWritableStream(sink: WritableSink, onBytes?: (end: number) => void): WritableStream<{ type: 'write'; data: Uint8Array; position: number }> {
  let maxEnd = 0;
  return new WritableStream({
    async write(chunk) {
      await sink.write(chunk.position, chunk.data);
      maxEnd = Math.max(maxEnd, chunk.position + chunk.data.length);
      onBytes?.(maxEnd);
    },
  });
}
