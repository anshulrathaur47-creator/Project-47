/**
 * Model store: download (resume + verify) / import / extract / remove the omnilingual ASR model.
 * Electron-free (fetch and paths are injected) so it can be tested under plain Node.
 *
 * Layout under <root> (= userData/models):
 *   asr/model.int8.onnx, asr/tokens.txt, asr/silero_vad.onnx, asr/installed.json
 *   .downloads/<file>.part   resumable partial downloads (kept on cancel/network error)
 *   .staging-asr/            extraction target, renamed to asr/ when complete
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { S47ModelId, S47ModelProgress, S47ModelStatus } from '@s47/platform/ipc-contract';

export interface RemoteFile {
  url: string;
  file: string;
  bytes: number;
  sha256: string;
}

/** sherpa-onnx omnilingual 300M CTC int8 (2025-11-12). Size + sha256 measured from the release asset. */
export const ASR_ARCHIVE: RemoteFile = {
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2',
  file: 'sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2',
  bytes: 292_571_207,
  sha256: 'cdcd0559c7c73efed54209a926e321afc914d046c5fdbf3665f00dc78180e5ed',
};
export const SILERO_VAD: RemoteFile = {
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx',
  file: 'silero_vad.onnx',
  bytes: 643_854,
  sha256: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6',
};
/** Files kept from the archive, with their exact sizes. */
export const ASR_FILES: Record<string, number> = { 'model.int8.onnx': 365_352_120, 'tokens.txt': 86_423 };
const KEEP = ['model.int8.onnx', 'tokens.txt', 'LICENSE', 'README.md'];
const ASR_NAME = 'Omnilingual ASR 300M (1600 languages, int8)';

export class ModelError extends Error {
  constructor(code: string, message: string) { super(`${code}: ${message}`); }
}

export interface ModelStoreOptions {
  /** userData/models */
  root: string;
  /** fetch implementation (Electron `net.fetch` in the app, global fetch in tests). */
  fetch: (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<Response>;
  /** Absolute path to out/extract.worker.js. */
  extractWorker: string;
  /** Bundled silero_vad.onnx (resources/models), if the build ships one. */
  bundledVad?: string | null;
  /** Override URLs (tests serve the archive from a local HTTP server). */
  archive?: RemoteFile;
  vad?: RemoteFile;
  /** Force the pure-JS extractor even on Windows (tests). */
  forceJsExtract?: boolean;
  /** A download that receives no bytes for this long fails with NETWORK (default 60 s). */
  stallTimeoutMs?: number;
}

type Progress = (p: S47ModelProgress) => void;

export class ModelStore {
  readonly root: string;
  readonly asrDir: string;
  private readonly dl: string;
  private readonly archive: RemoteFile;
  private readonly vad: RemoteFile;
  /** download/import/remove share .downloads and .staging-asr, so they run one at a time. */
  private lock: Promise<unknown> = Promise.resolve();

  constructor(private readonly o: ModelStoreOptions) {
    this.root = o.root;
    this.asrDir = path.join(o.root, 'asr');
    this.dl = path.join(o.root, '.downloads');
    this.archive = o.archive ?? ASR_ARCHIVE;
    this.vad = o.vad ?? SILERO_VAD;
  }

  /** Path of the VAD model to use (installed copy first, then the bundled one), or null. */
  vadPath(): string | null {
    const own = path.join(this.asrDir, 'silero_vad.onnx');
    if ((sizeOf(own) ?? 0) > 0) return own;
    if (this.o.bundledVad && fs.existsSync(this.o.bundledVad)) return this.o.bundledVad;
    return null;
  }

  /** Model + tokens + VAD paths when installed, else null. */
  asrPaths(): { model: string; tokens: string; vad: string } | null {
    const model = path.join(this.asrDir, 'model.int8.onnx');
    const tokens = path.join(this.asrDir, 'tokens.txt');
    const vad = this.vadPath();
    if (!fs.existsSync(path.join(this.asrDir, 'installed.json')) || !(sizeOf(model)! > 0) || !(sizeOf(tokens)! > 0) || !vad) return null;
    return { model, tokens, vad };
  }

  async status(): Promise<S47ModelStatus[]> {
    const p = this.asrPaths();
    let bytes = 0;
    if (p) for (const f of [p.model, p.tokens, p.vad]) bytes += sizeOf(f) ?? 0;
    const partialBytes = (sizeOf(this.partPath(this.archive)) ?? 0) + (this.needVadDownload() ? sizeOf(this.partPath(this.vad)) ?? 0 : 0);
    return [{
      id: 'asr', installed: !!p, bytes, dir: this.asrDir, partialBytes,
      downloadBytes: this.archive.bytes + (this.needVadDownload() ? this.vad.bytes : 0), name: ASR_NAME,
    }];
  }

  private partPath(f: RemoteFile) { return path.join(this.dl, f.file + '.part'); }
  private needVadDownload() { return !this.vadPath(); }

  /** Run `fn` after every earlier download/import/remove has settled. */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.catch(() => {});
    return run;
  }

  /** Download (resumable), verify, extract and install. */
  async download(id: S47ModelId, onProgress: Progress = () => {}, signal?: AbortSignal): Promise<S47ModelStatus> {
    assertId(id);
    return this.exclusive(() => this.downloadNow(onProgress, signal));
  }

  private async downloadNow(onProgress: Progress, signal?: AbortSignal): Promise<S47ModelStatus> {
    if (signal?.aborted) throw new ModelError('CANCELLED', 'download cancelled');
    // A second click (queued behind the first download) must not fetch 292 MB again.
    // To force a fresh copy, remove() first.
    if (this.asrPaths()) { onProgress({ phase: 'done' }); return (await this.status())[0]; }
    fs.mkdirSync(this.dl, { recursive: true });
    const archivePath = await this.fetchVerified(this.archive, onProgress, signal);
    let vadFile: string | null = null;
    if (this.needVadDownload()) vadFile = await this.fetchVerified(this.vad, onProgress, signal);
    await this.installFromArchive(archivePath, vadFile, onProgress, signal);
    fs.rmSync(archivePath, { force: true });
    if (vadFile) fs.rmSync(vadFile, { force: true });
    onProgress({ phase: 'done' });
    return (await this.status())[0];
  }

  /** Import a .tar.bz2, an extracted folder, or a silero_vad.onnx picked by the user. */
  async import(id: S47ModelId, src: string, onProgress: Progress = () => {}, signal?: AbortSignal): Promise<S47ModelStatus> {
    assertId(id);
    return this.exclusive(() => this.importNow(src, onProgress, signal));
  }

  private async importNow(src: string, onProgress: Progress, signal?: AbortSignal): Promise<S47ModelStatus> {
    if (typeof src !== 'string' || !path.isAbsolute(src)) throw new ModelError('INVALID_ARG', 'path must be absolute');
    if (signal?.aborted) throw new ModelError('CANCELLED', 'cancelled');
    const st = await fs.promises.stat(src).catch(() => null);
    if (!st) throw new ModelError('NOT_FOUND', src);
    if (st.isDirectory()) {
      await this.installFromFolder(src, onProgress, signal);
    } else if (/\.tar\.bz2$/i.test(src)) {
      if (st.size !== this.archive.bytes) {
        throw new ModelError('MODEL_VERIFY_FAILED', `archive is ${st.size} bytes, expected ${this.archive.bytes} (${this.archive.file})`);
      }
      await this.verify(src, this.archive, onProgress, signal);
      await this.installFromArchive(src, null, onProgress, signal);
    } else if (path.basename(src).toLowerCase() === 'silero_vad.onnx' || /\.onnx$/i.test(src) && st.size < 5_000_000) {
      await this.verify(src, this.vad, onProgress, signal);
      fs.mkdirSync(this.asrDir, { recursive: true });
      await fs.promises.copyFile(src, path.join(this.asrDir, 'silero_vad.onnx'));
    } else {
      throw new ModelError('INVALID_ARG', 'pick the .tar.bz2 model archive, its extracted folder, or silero_vad.onnx');
    }
    onProgress({ phase: 'done' });
    return (await this.status())[0];
  }

  async remove(id: S47ModelId): Promise<void> {
    assertId(id);
    return this.exclusive(() => this.removeNow());
  }

  private async removeNow(): Promise<void> {
    await fs.promises.rm(this.asrDir, { recursive: true, force: true });
    await fs.promises.rm(path.join(this.root, '.staging-asr'), { recursive: true, force: true });
    await fs.promises.rm(this.partPath(this.archive), { force: true });
    await fs.promises.rm(this.partPath(this.vad), { force: true });
  }

  /* ------------------------------------------------------------------------------- */

  /** Download with HTTP Range resume into .downloads/<file>.part, then verify sha256. */
  private async fetchVerified(f: RemoteFile, onProgress: Progress, signal?: AbortSignal): Promise<string> {
    const part = this.partPath(f);
    let have = sizeOf(part) ?? 0;
    if (have > f.bytes) { fs.rmSync(part); have = 0; }
    if (have < f.bytes) {
      let res: Response;
      try {
        res = await this.o.fetch(f.url, { headers: have > 0 ? { Range: `bytes=${have}-` } : {}, signal });
      } catch (e) {
        if (signal?.aborted) throw new ModelError('CANCELLED', 'download cancelled');
        throw new ModelError('NETWORK', `${f.url}: ${(e as Error).message}`);
      }
      if (res.status === 416 && have > 0) {
        // Our partial file does not fit the remote file (it changed?): start over next time.
        await res.body?.cancel().catch(() => {});
        fs.rmSync(part, { force: true });
        throw new ModelError('NETWORK', `${f.file}: server rejected resume at ${have} bytes; partial file discarded, retry to download again`);
      } else if (res.status !== 200 && res.status !== 206) {
        await res.body?.cancel().catch(() => {});
        throw new ModelError('NETWORK', `${f.url}: HTTP ${res.status}`);
      } else {
        if (res.status === 200) have = 0; // server ignored Range: start over
        else if (rangeStart(res.headers.get('content-range')) !== have) {
          // 206 for a different offset than we asked for would corrupt the file: start over.
          await res.body?.cancel().catch(() => {});
          fs.rmSync(part, { force: true });
          throw new ModelError('NETWORK', `${f.file}: server resumed at the wrong offset (${res.headers.get('content-range')}); partial file discarded, retry`);
        }
        const out = fs.createWriteStream(part, { flags: have > 0 ? 'a' : 'w' });
        const t0 = Date.now();
        const start = have;
        let received = have;
        let last = 0;
        try {
          if (!res.body) throw new Error('empty response body');
          const reader = res.body.getReader();
          for (;;) {
            if (signal?.aborted) throw new ModelError('CANCELLED', 'download cancelled');
            const { done, value } = await readWithTimeout(reader, this.o.stallTimeoutMs ?? 60_000);
            if (done) break;
            received += value.length;
            if (!out.write(value)) await new Promise<void>((r) => out.once('drain', () => r()));
            const now = Date.now();
            if (now - last > 250) {
              last = now;
              onProgress({ phase: 'download', file: f.file, received, total: f.bytes, bytesPerSec: ((received - start) * 1000) / Math.max(1, now - t0) });
            }
          }
        } catch (e) {
          await closeStream(out);
          if (signal?.aborted || String((e as Error).message).startsWith('CANCELLED')) throw new ModelError('CANCELLED', 'download cancelled');
          throw new ModelError('NETWORK', `${f.file}: ${(e as Error).message} (partial download kept, retry to resume)`);
        }
        await closeStream(out);
        onProgress({ phase: 'download', file: f.file, received, total: f.bytes, bytesPerSec: 0 });
      }
    }
    if (sizeOf(part) !== f.bytes) {
      throw new ModelError('NETWORK', `${f.file}: got ${sizeOf(part)} of ${f.bytes} bytes (retry to resume)`);
    }
    try {
      await this.verify(part, f, onProgress, signal);
    } catch (e) {
      if (String((e as Error).message).startsWith('MODEL_VERIFY_FAILED')) fs.rmSync(part, { force: true });
      throw e;
    }
    return part;
  }

  /** Check size + sha256 of a local file. */
  async verify(file: string, f: RemoteFile, onProgress: Progress, signal?: AbortSignal): Promise<void> {
    const size = sizeOf(file);
    if (size !== f.bytes) throw new ModelError('MODEL_VERIFY_FAILED', `${path.basename(file)}: size ${size}, expected ${f.bytes}`);
    const hash = crypto.createHash('sha256');
    let done = 0;
    let last = 0;
    for await (const chunk of fs.createReadStream(file, { highWaterMark: 4 << 20 })) {
      if (signal?.aborted) throw new ModelError('CANCELLED', 'cancelled');
      hash.update(chunk as Buffer);
      done += (chunk as Buffer).length;
      const now = Date.now();
      if (now - last > 250) { last = now; onProgress({ phase: 'verify', file: f.file, done, total: f.bytes }); }
    }
    const got = hash.digest('hex');
    if (got !== f.sha256) throw new ModelError('MODEL_VERIFY_FAILED', `${f.file}: sha256 ${got} != ${f.sha256}`);
    onProgress({ phase: 'verify', file: f.file, done: f.bytes, total: f.bytes });
  }

  private stagingDir() { return path.join(this.root, '.staging-asr'); }

  private async installFromArchive(archive: string, vadFile: string | null, onProgress: Progress, signal?: AbortSignal) {
    const staging = this.stagingDir();
    await fs.promises.rm(staging, { recursive: true, force: true });
    await fs.promises.mkdir(staging, { recursive: true });
    let ok = false;
    if (process.platform === 'win32' && !this.o.forceJsExtract) ok = await this.extractWithSystemTar(archive, staging, onProgress, signal);
    if (!ok) await this.extractWithWorker(archive, staging, onProgress, signal);
    await this.finishInstall(staging, vadFile, true);
  }

  /** Windows 10+ ships bsdtar (System32\tar.exe), which handles bz2 natively and fast. */
  private async extractWithSystemTar(archive: string, staging: string, onProgress: Progress, signal?: AbortSignal): Promise<boolean> {
    const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
    if (!fs.existsSync(tar)) return false;
    const total = ASR_FILES['model.int8.onnx'];
    const code = await new Promise<number>((resolve) => {
      const p = spawn(tar, ['-xjf', archive, '-C', staging], { windowsHide: true });
      const timer = setInterval(() => {
        const f = findFile(staging, 'model.int8.onnx');
        onProgress({ phase: 'extract', done: f ? sizeOf(f) ?? 0 : 0, total });
      }, 500);
      const onAbort = () => p.kill();
      signal?.addEventListener('abort', onAbort);
      p.on('error', () => { clearInterval(timer); resolve(-1); });
      p.on('close', (c) => { clearInterval(timer); signal?.removeEventListener('abort', onAbort); resolve(c ?? -1); });
    });
    if (signal?.aborted) throw new ModelError('CANCELLED', 'cancelled');
    if (code !== 0) { await fs.promises.rm(staging, { recursive: true, force: true }); await fs.promises.mkdir(staging, { recursive: true }); return false; }
    // Flatten <archive dir>/<file> into staging/<file>, dropping test wavs.
    for (const name of KEEP) {
      const f = findFile(staging, name);
      if (f && path.dirname(f) !== staging) await fs.promises.rename(f, path.join(staging, name));
    }
    for (const e of await fs.promises.readdir(staging, { withFileTypes: true })) {
      if (e.isDirectory()) await fs.promises.rm(path.join(staging, e.name), { recursive: true, force: true });
    }
    return true;
  }

  private extractWithWorker(archive: string, staging: string, onProgress: Progress, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const w = new Worker(this.o.extractWorker, { workerData: { archive, outDir: staging, wanted: KEEP } });
      const onAbort = () => { void w.terminate(); reject(new ModelError('CANCELLED', 'cancelled')); };
      signal?.addEventListener('abort', onAbort);
      w.on('message', (m: { type: string; done?: number; total?: number; message?: string }) => {
        if (m.type === 'progress') onProgress({ phase: 'extract', done: m.done!, total: m.total! });
        else if (m.type === 'done') { signal?.removeEventListener('abort', onAbort); void w.terminate(); resolve(); }
        else if (m.type === 'error') { signal?.removeEventListener('abort', onAbort); void w.terminate(); reject(new ModelError('IO', `extract failed: ${m.message}`)); }
      });
      w.on('error', (e) => { signal?.removeEventListener('abort', onAbort); reject(new ModelError('IO', `extract failed: ${e.message}`)); });
    });
  }

  private async installFromFolder(src: string, onProgress: Progress, signal?: AbortSignal) {
    const model = findFile(src, 'model.int8.onnx', 2);
    const tokens = model ? path.join(path.dirname(model), 'tokens.txt') : null;
    if (!model || !tokens || !fs.existsSync(tokens)) {
      throw new ModelError('INVALID_ARG', 'folder must contain model.int8.onnx and tokens.txt');
    }
    const staging = this.stagingDir();
    await fs.promises.rm(staging, { recursive: true, force: true });
    await fs.promises.mkdir(staging, { recursive: true });
    const dir = path.dirname(model);
    const files = KEEP.concat('silero_vad.onnx').filter((n) => fs.existsSync(path.join(dir, n)));
    const total = files.reduce((a, n) => a + (sizeOf(path.join(dir, n)) ?? 0), 0);
    let done = 0;
    for (const n of files) {
      await copyWithProgress(path.join(dir, n), path.join(staging, n), (b) => {
        onProgress({ phase: 'extract', done: done + b, total });
      }, signal);
      done += sizeOf(path.join(dir, n)) ?? 0;
    }
    await this.finishInstall(staging, null, false);
  }

  /** Check sizes, add VAD + marker, atomically swap staging -> asr/. */
  private async finishInstall(staging: string, vadFile: string | null, exactSizes: boolean) {
    for (const [name, bytes] of Object.entries(ASR_FILES)) {
      const got = sizeOf(path.join(staging, name));
      // Archive installs must match the release exactly; imported folders only need non-empty files.
      if (got == null || got === 0 || (exactSizes && got !== bytes)) {
        throw new ModelError('MODEL_VERIFY_FAILED', `${name} missing or truncated after extract (${got} bytes)`);
      }
    }
    const vadTarget = path.join(staging, 'silero_vad.onnx');
    if (!fs.existsSync(vadTarget)) {
      const existing = path.join(this.asrDir, 'silero_vad.onnx');
      if (vadFile) await fs.promises.copyFile(vadFile, vadTarget);
      else if (fs.existsSync(existing)) await fs.promises.copyFile(existing, vadTarget);
    }
    await fs.promises.writeFile(path.join(staging, 'installed.json'), JSON.stringify({
      model: ASR_NAME, archive: this.archive.file, installedAt: new Date().toISOString(),
      files: Object.fromEntries(fs.readdirSync(staging).map((n) => [n, sizeOf(path.join(staging, n))])),
    }, null, 1));
    const old = this.asrDir + '.old';
    await fs.promises.rm(old, { recursive: true, force: true });
    if (fs.existsSync(this.asrDir)) await fs.promises.rename(this.asrDir, old);
    await fs.promises.rename(staging, this.asrDir);
    await fs.promises.rm(old, { recursive: true, force: true });
  }
}

/* ----------------------------------------------------------------------------------- */

function assertId(id: string) {
  if (id !== 'asr') throw new ModelError('INVALID_ARG', `unknown model ${id}`);
}

export function sizeOf(p: string): number | null {
  try { return fs.statSync(p).size; } catch { return null; }
}

function findFile(dir: string, name: string, depth = 3): string | null {
  const direct = path.join(dir, name);
  if (fs.existsSync(direct)) return direct;
  if (depth <= 0) return null;
  let entries: fs.Dirent[] = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  for (const e of entries) {
    if (e.isDirectory()) {
      const f = findFile(path.join(dir, e.name), name, depth - 1);
      if (f) return f;
    }
  }
  return null;
}

/** Start offset of a `Content-Range: bytes a-b/n` header, or -1. */
export function rangeStart(h: string | null): number {
  const m = /^bytes\s+(\d+)-\d+\/(\d+|\*)$/i.exec((h ?? '').trim());
  return m ? Number(m[1]) : -1;
}

/** reader.read() that rejects when the connection stalls (no bytes for `ms`). */
async function readWithTimeout<T>(reader: ReadableStreamDefaultReader<T>, ms: number): Promise<ReadableStreamReadResult<T>> {
  let timer: NodeJS.Timeout | undefined;
  const stall = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      // Reject first: cancel() resolves the pending read() with done=true, which must not win the race.
      reject(new Error(`no data for ${Math.round(ms / 1000)} s (connection stalled)`));
      void reader.cancel().catch(() => {});
    }, ms);
  });
  try {
    return await Promise.race([reader.read(), stall]);
  } finally {
    clearTimeout(timer);
  }
}

function closeStream(s: fs.WriteStream): Promise<void> {
  return new Promise((res) => s.end(() => res()));
}

async function copyWithProgress(src: string, dst: string, onBytes: (n: number) => void, signal?: AbortSignal) {
  const out = fs.createWriteStream(dst);
  let n = 0;
  let last = 0;
  try {
    for await (const c of fs.createReadStream(src, { highWaterMark: 4 << 20 })) {
      if (signal?.aborted) throw new ModelError('CANCELLED', 'cancelled');
      n += (c as Buffer).length;
      if (!out.write(c)) await new Promise<void>((r) => out.once('drain', () => r()));
      const now = Date.now();
      if (now - last > 250) { last = now; onBytes(n); }
    }
  } finally {
    await closeStream(out);
  }
  onBytes(n);
}
