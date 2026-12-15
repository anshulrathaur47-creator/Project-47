/**
 * Random-access export sinks for mediabunny's StreamTarget: pwrite at any offset into
 * <dir>/<name>.part, then fsync + rename on close. Unique names: "x.mp4", "x (2).mp4", ...
 */
import fs from 'node:fs';
import path from 'node:path';
import { codeError } from './fsutil';

interface Sink { fh: fs.promises.FileHandle; part: string; final: string; bytes: number; chain: Promise<void>; failed: Error | null; closing: boolean }

const MAX_CHUNK = 64 * 1024 * 1024;

/**
 * Extensions an export may have. The renderer can pick any folder, so without this a
 * compromised page could drop e.g. `x.bat` / `x.lnk` into the Startup folder.
 */
export const EXPORT_EXT = new Set([
  'mp4', 'm4v', 'mov', 'webm', 'mkv', 'gif', 'm4a', 'mp3', 'wav', 'aac', 'flac', 'ogg', 'opus',
  'png', 'jpg', 'jpeg', 'webp', 'srt', 'vtt', 'lrc', 'ass', 'txt', 'json', 'csv', 'xml', 'fcpxml', 'edl', 'otio', 'zip', 's47', 'pdf',
]);

export class ExportSinks {
  private sinks = new Map<string, Sink>();
  private seq = 0;

  constructor(private readonly defaultDir: () => string) {}

  async create(fileName: string, dir?: string): Promise<string> {
    if (typeof fileName !== 'string' || !fileName || fileName.length > 200 || /[\\/:*?"<>|\x00-\x1f]/.test(fileName) || fileName.startsWith('.')
      || /[. ]$/.test(fileName) || isReservedWindowsName(fileName)) {
      throw codeError('INVALID_ARG', `bad export file name: ${String(fileName)}`);
    }
    if (!EXPORT_EXT.has(path.extname(fileName).slice(1).toLowerCase())) {
      throw codeError('INVALID_ARG', `export extension not allowed: ${fileName} (allowed: ${[...EXPORT_EXT].join(' ')})`);
    }
    const targetDir = dir ? path.resolve(dir) : this.defaultDir();
    if (dir && !path.isAbsolute(dir)) throw codeError('INVALID_ARG', 'dir must be absolute');
    if (process.platform === 'win32' && /^[\\/]{2}/.test(targetDir)) throw codeError('INVALID_ARG', 'network/device paths are not allowed');
    await fs.promises.mkdir(targetDir, { recursive: true });
    const final = uniquePath(targetDir, fileName, (p) => fs.existsSync(p) || fs.existsSync(p + '.part') || [...this.sinks.values()].some((s) => s.final === p));
    const part = final + '.part';
    const fh = await fs.promises.open(part, 'w+');
    const id = `sink_${Date.now().toString(36)}_${++this.seq}`;
    this.sinks.set(id, { fh, part, final, bytes: 0, chain: Promise.resolve(), failed: null, closing: false });
    return id;
  }

  /** Writes are serialised per sink, so out-of-order calls never interleave. */
  write(id: string, position: number, data: Uint8Array): Promise<void> {
    let s: Sink;
    try { s = this.get(id); } catch (e) { return Promise.reject(e); }
    if (s.closing) return Promise.reject(codeError('INVALID_ARG', `sink ${id} is closing`));
    if (s.failed) return Promise.reject(codeError('IO', `earlier write failed: ${s.failed.message}`));
    if (!Number.isSafeInteger(position) || position < 0) return Promise.reject(codeError('INVALID_ARG', 'bad position'));
    if (!(data instanceof Uint8Array)) return Promise.reject(codeError('INVALID_ARG', 'data must be Uint8Array'));
    if (data.byteLength > MAX_CHUNK) return Promise.reject(codeError('INVALID_ARG', 'chunk too large (max 64 MB)'));
    const p = s.chain.then(async () => {
      let off = 0;
      while (off < data.byteLength) {
        const { bytesWritten } = await s.fh.write(data, off, data.byteLength - off, position + off);
        off += bytesWritten;
      }
      s.bytes = Math.max(s.bytes, position + data.byteLength);
    });
    // A failed write poisons the sink: close() must not publish a file with a hole in it.
    s.chain = p.catch((e: Error) => { s.failed ??= e; });
    return p.catch((e: Error) => { throw codeError('IO', `export write failed: ${e.message}`); });
  }

  /**
   * Wait for pending writes, fsync, close and rename .part -> final. If any write failed the
   * partial file is deleted and this rejects with IO (the export must be redone).
   */
  async close(id: string): Promise<string> {
    const s = this.get(id);
    if (s.closing) throw codeError('INVALID_ARG', `sink ${id} is already closing`);
    s.closing = true;
    await s.chain;
    this.sinks.delete(id);
    try {
      if (s.failed) throw s.failed;
      await s.fh.sync();
    } catch (e) {
      await s.fh.close().catch(() => {});
      await fs.promises.rm(s.part, { force: true });
      throw codeError('IO', `export failed, partial file removed: ${(e as Error).message}`);
    }
    await s.fh.close();
    await fs.promises.rename(s.part, s.final);
    return s.final;
  }

  async abort(id: string): Promise<void> {
    const s = this.sinks.get(id);
    if (!s) return;
    this.sinks.delete(id);
    await s.chain.catch(() => {});
    await s.fh.close().catch(() => {});
    await fs.promises.rm(s.part, { force: true });
  }

  async abortAll() {
    await Promise.all([...this.sinks.keys()].map((k) => this.abort(k)));
  }

  private get(id: string): Sink {
    const s = this.sinks.get(id);
    if (!s) throw codeError('NOT_FOUND', `unknown sink ${id}`);
    return s;
  }
}

export function uniquePath(dir: string, name: string, taken: (p: string) => boolean): string {
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  let p = path.join(dir, name);
  for (let i = 2; taken(p); i++) p = path.join(dir, `${stem} (${i})${ext}`);
  return p;
}

/** CON, PRN, AUX, NUL, COM1-9, LPT1-9 (with any extension) cannot be file names on Windows. */
export function isReservedWindowsName(name: string): boolean {
  return /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/i.test(name);
}
