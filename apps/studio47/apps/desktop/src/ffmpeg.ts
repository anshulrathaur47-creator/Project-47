/**
 * Optional native ffmpeg (never bundled in the installer).
 * Search order: userData/ffmpeg[/bin]/ffmpeg(.exe), resources/ffmpeg[/bin]/ffmpeg(.exe), $S47_FFMPEG.
 * Provides: version, encoder probe (lists + 1-frame test encode of each HW encoder), run with
 * `-progress pipe:1` parsing, and install from a user-picked folder (or .zip on Windows).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { S47FfmpegEncoders, S47FfmpegInfo, S47FfmpegProgress } from '@s47/platform/ipc-contract';
import { codeError } from './fsutil';

const EXE = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
const H264_ORDER = ['h264_nvenc', 'h264_qsv', 'h264_amf', 'h264_mf', 'h264_vaapi', 'h264_videotoolbox', 'libx264', 'libopenh264'];
const HEVC_ORDER = ['hevc_nvenc', 'hevc_qsv', 'hevc_amf', 'hevc_mf', 'hevc_vaapi', 'hevc_videotoolbox', 'libx265'];
const SOFTWARE = new Set(['libx264', 'libopenh264', 'libx265']);

export class Ffmpeg {
  private encCache: Promise<S47FfmpegEncoders> | null = null;
  private infoCache: S47FfmpegInfo | null = null;

  constructor(private readonly userDataDir: string, private readonly resourcesDir: string | null) {}

  get installDir() { return path.join(this.userDataDir, 'ffmpeg'); }

  /** Find ffmpeg; cached until install() changes it. */
  async available(): Promise<S47FfmpegInfo> {
    if (this.infoCache) return this.infoCache;
    const candidates: [string, S47FfmpegInfo['source']][] = [
      [path.join(this.installDir, EXE), 'userData'],
      [path.join(this.installDir, 'bin', EXE), 'userData'],
    ];
    if (this.resourcesDir) {
      candidates.push([path.join(this.resourcesDir, 'ffmpeg', EXE), 'resources'], [path.join(this.resourcesDir, 'ffmpeg', 'bin', EXE), 'resources']);
    }
    if (process.env.S47_FFMPEG) candidates.push([process.env.S47_FFMPEG, 'env']);
    for (const [p, source] of candidates) {
      if (!fs.existsSync(p)) continue;
      const r = await exec(p, ['-hide_banner', '-version'], 10_000);
      if (r.code === 0) {
        this.infoCache = { available: true, path: p, version: r.stdout.split(/\r?\n/)[0]?.trim(), source };
        return this.infoCache;
      }
    }
    return { available: false };
  }

  private async requirePath(): Promise<string> {
    const i = await this.available();
    if (!i.available || !i.path) throw codeError('FFMPEG_UNAVAILABLE', 'ffmpeg is not installed (Settings > ffmpeg > import folder)');
    return i.path;
  }

  /** List encoders, then keep only the H.264/HEVC encoders that can encode a test frame here. */
  encoders(): Promise<S47FfmpegEncoders> {
    if (!this.encCache) {
      this.encCache = this.probe().catch((e) => { this.encCache = null; throw e; });
    }
    return this.encCache;
  }

  private async probe(): Promise<S47FfmpegEncoders> {
    const bin = await this.requirePath();
    const r = await exec(bin, ['-hide_banner', '-encoders'], 15_000);
    if (r.code !== 0) throw codeError('FFMPEG_UNAVAILABLE', `ffmpeg -encoders failed: ${r.stderr.slice(-500)}`);
    const listed = parseEncoders(r.stdout);
    const test = async (enc: string) => {
      if (SOFTWARE.has(enc)) return true;
      // 1 frame, small but HW-legal size; yuv420p for every encoder.
      const t = await exec(bin, ['-hide_banner', '-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=320x240:r=30:d=0.2',
        '-frames:v', '1', '-pix_fmt', 'yuv420p', '-c:v', enc, '-f', 'null', '-'], 20_000);
      return t.code === 0;
    };
    const pick = async (order: string[]) => {
      const out: string[] = [];
      for (const e of order) if (listed.includes(e) && (await test(e))) out.push(e);
      return out;
    };
    return { h264: await pick(H264_ORDER), hevc: await pick(HEVC_ORDER), aac: listed.includes('aac'), listed };
  }

  /** Run ffmpeg; resolves the exit code. */
  async run(args: string[], onProgress?: (p: S47FfmpegProgress) => void, opts: { durationSec?: number } = {}, signal?: AbortSignal): Promise<number> {
    if (!Array.isArray(args) || args.some((a) => typeof a !== 'string')) throw codeError('INVALID_ARG', 'args must be string[]');
    const bin = await this.requirePath();
    return new Promise((resolve, reject) => {
      const p = spawn(bin, ['-hide_banner', '-nostdin', '-progress', 'pipe:1', '-nostats', ...args], { windowsHide: true });
      let buf = '';
      const cur: Record<string, string> = {};
      let stderr = '';
      p.stdout.on('data', (d: Buffer) => {
        buf += d.toString();
        let i: number;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          const eq = line.indexOf('=');
          if (eq < 0) continue;
          const k = line.slice(0, eq);
          const v = line.slice(eq + 1);
          cur[k] = v;
          if (k === 'progress') onProgress?.(toProgress(cur, opts.durationSec));
        }
      });
      p.stderr.on('data', (d: Buffer) => { stderr = (stderr + d.toString()).slice(-65536); });
      const onAbort = () => p.kill();
      signal?.addEventListener('abort', onAbort);
      p.on('error', (e) => reject(codeError('FFMPEG_UNAVAILABLE', `${e.message}\n${stderr}`)));
      p.on('close', (code) => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) return reject(codeError('CANCELLED', 'ffmpeg cancelled'));
        resolve(code ?? -1);
      });
    });
  }

  /** Copy a user-provided ffmpeg build into userData/ffmpeg. */
  async install(src: string): Promise<S47FfmpegInfo> {
    const st = await fs.promises.stat(src).catch(() => null);
    if (!st) throw codeError('NOT_FOUND', src);
    let tmp: string | null = null;
    try {
      return await this.installFrom(src, st, (t) => { tmp = t; });
    } finally {
      if (tmp) await fs.promises.rm(tmp, { recursive: true, force: true }).catch(() => {});
    }
  }

  private async installFrom(src: string, st: fs.Stats, setTmp: (t: string) => void): Promise<S47FfmpegInfo> {
    let folder = src;
    let tmp: string | null = null;
    if (st.isFile()) {
      if (!/\.zip$/i.test(src)) throw codeError('INVALID_ARG', 'pick the ffmpeg folder (or the .zip on Windows)');
      tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 's47-ffmpeg-'));
      setTmp(tmp);
      const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'unzip';
      const r = process.platform === 'win32'
        ? await exec(tar, ['-xf', src, '-C', tmp], 300_000)
        : await exec(tar, ['-q', src, '-d', tmp], 300_000);
      if (r.code !== 0) throw codeError('IO', `could not extract zip: ${r.stderr.slice(-300)}`);
      folder = tmp;
    }
    const exe = findExe(folder, 3);
    if (!exe) throw codeError('INVALID_ARG', `no ${EXE} found in ${src}`);
    const dir = path.dirname(exe);
    const staging = this.installDir + '.staging';
    await fs.promises.rm(staging, { recursive: true, force: true });
    await fs.promises.mkdir(staging, { recursive: true });
    for (const e of await fs.promises.readdir(dir, { withFileTypes: true })) {
      if (!e.isFile() || /^ffplay/i.test(e.name)) continue;
      await fs.promises.copyFile(path.join(dir, e.name), path.join(staging, e.name));
      if (process.platform !== 'win32') await fs.promises.chmod(path.join(staging, e.name), 0o755);
    }
    await fs.promises.rm(this.installDir, { recursive: true, force: true });
    await fs.promises.rename(staging, this.installDir);
    this.infoCache = null;
    this.encCache = null;
    const info = await this.available();
    if (!info.available || info.source !== 'userData') throw codeError('FFMPEG_UNAVAILABLE', 'copied ffmpeg does not run');
    return info;
  }
}

export function parseEncoders(text: string): string[] {
  const out: string[] = [];
  let started = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*-{3,}/.test(line)) { started = true; continue; }
    const m = /^\s*[VAS][A-Z.]{5}\s+(\S+)/.exec(line);
    if (started && m) out.push(m[1]);
  }
  return out;
}

function toProgress(cur: Record<string, string>, durationSec?: number): S47FfmpegProgress {
  const us = Number(cur.out_time_us ?? cur.out_time_ms ?? 0);
  const outTimeSec = Number.isFinite(us) && us > 0 ? us / 1e6 : 0;
  const speed = parseFloat(cur.speed ?? '0') || 0;
  return {
    outTimeSec,
    frame: Number(cur.frame ?? 0) || 0,
    speed,
    fraction: durationSec && durationSec > 0 ? Math.min(1, outTimeSec / durationSec) : -1,
  };
}

function findExe(dir: string, depth: number): string | null {
  const p = path.join(dir, EXE);
  if (fs.existsSync(p)) return p;
  if (depth <= 0) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      const f = findExe(path.join(dir, e.name), depth - 1);
      if (f) return f;
    }
  }
  return null;
}

export function exec(bin: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let p;
    try {
      p = spawn(bin, args, { windowsHide: true });
    } catch (e) {
      resolve({ code: -1, stdout, stderr: String(e) });
      return;
    }
    const t = setTimeout(() => p.kill(), timeoutMs);
    p.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    p.stderr.on('data', (d: Buffer) => { stderr = (stderr + d.toString()).slice(-20000); });
    p.on('error', (e) => { clearTimeout(t); resolve({ code: -1, stdout, stderr: stderr + String(e) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code: code ?? -1, stdout, stderr }); });
  });
}
