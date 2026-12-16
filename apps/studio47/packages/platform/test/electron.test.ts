import { describe, expect, it } from 'vitest';
import { createProject, type Project } from '@s47/core';
import type {
  S47AsrProgress, S47AsrRequest, S47AsrResult, S47DesktopApi, S47FfmpegProgress, S47Job, S47ModelProgress, S47ModelStatus,
} from '../src/ipc-contract.ts';
import { collect, createElectronPlatform, createPlatform, isPlatformError, openProject, IPC_MAX_CHUNK } from '../src/index.ts';

/** A controllable job: tests push progress, then resolve/reject. */
function controlled<P, R>() {
  let onP: ((p: P) => void) | undefined;
  let resolve!: (r: R) => void;
  let reject!: (e: unknown) => void;
  const result = new Promise<R>((a, b) => { resolve = a; reject = b; });
  result.catch(() => {});
  return { start(cb?: (p: P) => void, reqId = 'req1'): S47Job<R> { onP = cb; return { reqId, result }; }, emit: (p: P) => onP?.(p), resolve, reject };
}

const enc = new TextEncoder();

function mockDesktop() {
  const projects = new Map<string, string>(); // `${id}` or `${id}@${snap}`
  const cache = new Map<string, Uint8Array>();
  const disk = new Map<string, Uint8Array>();
  const sinks = new Map<string, { name: string; data: Uint8Array; writes: number }>();
  const secrets = new Map<string, string>();
  const calls: string[] = [];
  const cancelled: string[] = [];
  let asrJob = controlled<S47AsrProgress, S47AsrResult>();
  const asrReqs: S47AsrRequest[] = [];
  let modelJob = controlled<S47ModelProgress, S47ModelStatus>();
  let ffJob = controlled<S47FfmpegProgress, number>();
  let sinkN = 0;
  const status: S47ModelStatus = { id: 'asr', installed: false, bytes: 0, dir: 'C:/Users/u/AppData/Roaming/Studio47/models/asr', partialBytes: 0, downloadBytes: 380e6, name: 'Omnilingual' };
  const api: S47DesktopApi = {
    contractVersion: 1,
    async info() { return { platform: 'windows', arch: 'x64', appVersion: '1.0.0', versions: { electron: '39', chrome: '142', node: '22' }, packaged: true, paths: {} as never, cpuCount: 8, totalMemBytes: 8e9 }; },
    dialog: { async openFiles() { calls.push('dialog'); return [{ path: 'C:/v/clip.mp4', name: 'clip.mp4', size: 10 }]; } } as never,
    fs: {
      async readProjectJson(id, o) { const k = o?.snapshot ? `${id}@${o.snapshot}` : id; const j = projects.get(k); if (j === undefined) throw new Error('NOT_FOUND: no project'); return j; },
      async writeProjectJson(id, json, o) { projects.set(o?.snapshot ? `${id}@${o.snapshot}` : id, json); },
      async listProjects() {
        return [...projects.keys()].filter((k) => !k.includes('@')).map((id) => {
          const p = JSON.parse(projects.get(id)!) as Project;
          return { id, name: p.name, updatedAt: p.updatedAt, bytes: projects.get(id)!.length, snapshots: [...projects.keys()].filter((k) => k.startsWith(`${id}@`)).map((k) => k.split('@')[1]) };
        });
      },
      async deleteProject(id) { const had = projects.delete(id); return had; },
      async cacheGet(k) { return cache.get(k) ?? null; },
      async cacheSet(k, v) { if (v) cache.set(k, v); else cache.delete(k); },
    },
    media: {
      toUrl: (p: string) => `s47://media/${encodeURIComponent(p)}`,
      fromUrl: (u: string) => decodeURIComponent(u.replace('s47://media/', '')),
      async stat(p: string) { const d = disk.get(p); return d ? { size: d.length, mtimeMs: 1 } : null; },
    } as never,
    export: {
      async createExportSink(name: string) { const id = `s${++sinkN}`; sinks.set(id, { name, data: new Uint8Array(0), writes: 0 }); return id; },
      async write(id: string, pos: number, data: Uint8Array) {
        const s = sinks.get(id)!; s.writes++;
        if (pos + data.length > s.data.length) { const n = new Uint8Array(pos + data.length); n.set(s.data); s.data = n; }
        s.data.set(data, pos);
      },
      async close(id: string) { const s = sinks.get(id)!; const p = `C:/Users/u/Videos/Studio47/${s.name}`; disk.set(p, s.data); sinks.delete(id); return p; },
      async abort(id: string) { sinks.delete(id); },
    } as never,
    shell: { async showItemInFolder(p: string) { calls.push(`show:${p}`); }, async openExternal() {} },
    secrets: {
      async available() { return true; },
      async get(n) { return secrets.get(n) ?? null; },
      async set(n, v) { if (v === 'fail') throw new Error('ENCRYPTION_UNAVAILABLE: safeStorage off'); secrets.set(n, v); },
      async delete(n) { return secrets.delete(n); },
    },
    models: {
      async status() { return [status]; },
      download: (_id, cb) => modelJob.start(cb, 'm1'),
      import: (_id, path, cb) => { calls.push(`import:${path}`); return modelJob.start(cb, 'm2'); },
      async remove() { calls.push('remove'); },
      async cancel(r) { cancelled.push(r); modelJob.reject(new Error('CANCELLED: by user')); },
    },
    asr: {
      transcribe: (req, cb) => { asrReqs.push(req); return asrJob.start(cb, 'a1'); },
      async cancel(r) { cancelled.push(r); asrJob.reject(new Error('CANCELLED: stop')); },
    },
    ffmpeg: {
      async available() { return { available: true, path: 'C:/ff/ffmpeg.exe', version: '7.1', source: 'userData' }; },
      async encoders() { return { h264: ['h264_nvenc', 'libx264'], hevc: [], aac: true, listed: [] }; },
      run: (_a: string[], cb?: (p: S47FfmpegProgress) => void) => ffJob.start(cb, 'f1'),
      async cancel(r: string) { cancelled.push(r); },
      async install() { return { available: true }; },
    } as never,
  } as S47DesktopApi;
  return {
    api, projects, cache, disk, sinks, secrets, calls, cancelled, asrReqs, status,
    get asrJob() { return asrJob; }, newAsr() { asrJob = controlled(); },
    get modelJob() { return modelJob; },
    get ffJob() { return ffJob; }, newFf() { ffJob = controlled(); },
  };
}

const fetchFrom = (disk: Map<string, Uint8Array>): typeof fetch => (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const d = disk.get(decodeURIComponent(url.replace('s47://media/', '')));
  if (!d) return new Response(null, { status: 404 });
  const range = new Headers(init?.headers).get('range');
  if (range) {
    const m = /bytes=(\d+)-(\d*)/.exec(range)!;
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : d.length - 1;
    return new Response(new Uint8Array(d.slice(a, b + 1)), { status: 206, headers: { 'content-range': `bytes ${a}-${b}/${d.length}`, 'content-length': String(b - a + 1) } });
  }
  return new Response(new Uint8Array(d), { status: 200, headers: { 'content-length': String(d.length) } });
}) as typeof fetch;

function project(name = 'Desk reel'): Project {
  return { ...createProject({ name }), id: 'deskp1', createdAt: 1, updatedAt: 1000 };
}

describe('electron storage', () => {
  it('maps projects, snapshots, journal and KV onto the IPC fs api', async () => {
    const m = mockDesktop();
    const { storage } = createElectronPlatform(m.api, { fetch: fetchFrom(m.disk) });
    const p = project();
    await storage.writeProject(p);
    expect(JSON.parse(m.projects.get(p.id)!).name).toBe('Desk reel');
    expect(await storage.readProject(p.id)).toEqual(p);
    await storage.writeProject(p, { snapshot: 'v001' });
    expect(await storage.listSnapshots(p.id)).toEqual(['v001']);
    await expect(storage.writeProject({ ...p, name: 'x' }, { snapshot: 'v001' })).rejects.toMatchObject({ code: 'INVALID_ARG' });
    await expect(storage.readProject('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });

    await storage.writeJournal({ ...p, name: 'unsaved', updatedAt: 2000 });
    expect((await storage.listProjects())[0]).toMatchObject({ id: p.id, hasJournal: true });
    const r = await openProject(storage, p.id);
    expect(r).toMatchObject({ source: 'journal', recovered: true });
    await storage.writeProject(r.project);
    expect(await storage.readJournal(p.id)).toBeNull();

    await storage.cache.set('peaks:a1', { a: [1, 2, 3], f: new Float32Array([0.5, 0.25]) });
    const back = await storage.cache.get<{ a: number[]; f: Float32Array }>('peaks:a1');
    expect(back?.a).toEqual([1, 2, 3]);
    expect(Array.from(back!.f)).toEqual([0.5, 0.25]);
    await storage.cache.delete('peaks:a1');
    expect(await storage.cache.get('peaks:a1')).toBeUndefined();
    expect(await storage.deleteProject(p.id)).toBe(true);
  });

  it('file media -> s47://media URLs, dropped Files are copied via the sink, range reads work', async () => {
    const m = mockDesktop();
    const { storage } = createElectronPlatform(m.api, { fetch: fetchFrom(m.disk) });
    m.disk.set('D:/footage/a.mp4', enc.encode('0123456789abcdef'));
    const ref = await storage.importMedia({ kind: 'native', uri: 'D:/footage/a.mp4' });
    expect(ref).toEqual({ scheme: 'file', path: 'D:/footage/a.mp4' });
    expect(await storage.mediaUrl(ref)).toBe('s47://media/D%3A%2Ffootage%2Fa.mp4');
    const src = await storage.openMedia(ref);
    expect(src).not.toBeInstanceOf(Blob);
    if (!(src instanceof Blob)) {
      expect(await src.size()).toBe(16);
      expect(new TextDecoder().decode(await src.read(4, 8))).toBe('4567');
    }
    await expect(storage.importMedia({ kind: 'native', uri: 'D:/nope.mp4' })).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const file = new File([enc.encode('dropped-file-bytes')], 'drop.mp4');
    const dropped = await storage.importMedia(file);
    expect(dropped.scheme).toBe('file');
    expect(new TextDecoder().decode(m.disk.get(dropped.path))).toBe('dropped-file-bytes');
    // same bytes again: found by fingerprint, not copied twice
    expect(await storage.importMedia(new File([enc.encode('dropped-file-bytes')], 'other.mp4'))).toEqual(dropped);
    await expect(storage.openMedia({ scheme: 'content', path: 'content://x' })).rejects.toMatchObject({ code: 'UNSUPPORTED' });
  });

  it('export sink streams positional writes over IPC and splits big chunks', async () => {
    const m = mockDesktop();
    const { storage } = createElectronPlatform(m.api, { fetch: fetchFrom(m.disk) });
    const sink = await storage.createExportSink('2026-12-16_toba_v1.mp4');
    expect(sink.backend).toBe('ipc');
    const big = new Uint8Array(IPC_MAX_CHUNK + 10).fill(7);
    await sink.write(4, big);
    await sink.write(0, new Uint8Array([1, 2, 3, 4]));
    const out = await sink.close();
    expect(out).toMatchObject({ name: '2026-12-16_toba_v1.mp4', size: IPC_MAX_CHUNK + 14, ref: { scheme: 'file' } });
    const d = m.disk.get(out.path!)!;
    expect(d.length).toBe(IPC_MAX_CHUNK + 14);
    expect(Array.from(d.slice(0, 6))).toEqual([1, 2, 3, 4, 7, 7]);
    const s2 = await storage.createExportSink('x.mp4');
    await s2.abort();
    expect(m.sinks.size).toBe(0);
  });
});

describe('electron bridge', () => {
  it('asr streams progress as AsyncIterable and returns words', async () => {
    const m = mockDesktop();
    const { bridge } = createElectronPlatform(m.api, { fetch: fetchFrom(m.disk) });
    const it = bridge.asr({ ref: { scheme: 'file', path: 'D:/song.wav' }, lang: 'hi', range: [2, 10] })[Symbol.asyncIterator]();
    const first = it.next();
    await Promise.resolve();
    m.asrJob.emit({ phase: 'loading-model' });
    expect(await first).toEqual({ done: false, value: { progress: 0.02, phase: 'loading-model' } });
    expect(m.asrReqs[0]).toEqual({ path: 'D:/song.wav', lang: 'hi', startSec: 2, endSec: 10 });
    m.asrJob.emit({ phase: 'transcribing', fraction: 0.5, segment: 1, segments: 2, words: [{ w: 'दिल', t: 2.1, e: 2.5 }] });
    const mid = (await it.next()).value as { progress: number; partialWords: unknown[] };
    expect(mid.progress).toBeCloseTo(0.55);
    expect(mid.partialWords).toHaveLength(1);
    m.asrJob.resolve({ words: [{ w: 'दिल', t: 2.1, e: 2.5 }], text: 'दिल', durationSec: 8, segments: [], elapsedMs: 10 });
    expect((await it.next()).value).toEqual({ words: [{ w: 'दिल', t: 2.1, e: 2.5 }], text: 'दिल', durationSec: 8 });
    expect((await it.next()).done).toBe(true);
  });

  it('asr cancels the native job on abort and on early break; maps errors', async () => {
    const m = mockDesktop();
    const { bridge } = createElectronPlatform(m.api, { fetch: fetchFrom(m.disk) });
    const ac = new AbortController();
    const p = collect(bridge.asr({ ref: { scheme: 'file', path: 'D:/a.wav' }, signal: ac.signal }));
    await new Promise((r) => setTimeout(r, 0));
    ac.abort();
    await expect(p).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(m.cancelled).toContain('a1');

    m.newAsr();
    m.cancelled.length = 0;
    const loop = (async () => { for await (const _ of bridge.asr({ ref: { scheme: 'file', path: 'D:/a.wav' } })) break; })();
    await new Promise((r) => setTimeout(r, 0));
    m.asrJob.emit({ phase: 'decoding-audio' });
    await loop;
    expect(m.cancelled).toEqual(['a1']); // leaving the loop early cancels the native job
    m.newAsr();
    const q = collect(bridge.asr({ ref: { scheme: 'file', path: 'D:/a.wav' } }));
    await new Promise((r) => setTimeout(r, 0));
    m.asrJob.reject(new Error('MODEL_MISSING: download the model'));
    const err = await q.catch((e) => e);
    expect(isPlatformError(err, 'MODEL_MISSING')).toBe(true);
  }, 10_000);

  it('secrets go through safeStorage IPC and never leak values in errors', async () => {
    const m = mockDesktop();
    const { bridge } = createElectronPlatform(m.api);
    expect(bridge.secrets.secure).toBe(true);
    await bridge.secrets.set('anthropic_api_key', 'sk-ant-123');
    expect(m.secrets.get('anthropic_api_key')).toBe('sk-ant-123');
    expect(await bridge.secrets.get('anthropic_api_key')).toBe('sk-ant-123');
    const err = await bridge.secrets.set('anthropic_api_key', 'fail').catch((e) => e);
    expect(err.code).toBe('ENCRYPTION_UNAVAILABLE');
    expect(JSON.stringify({ m: err.message, s: err.stack })).not.toContain('fail\"');
    await expect(bridge.secrets.get('../x')).rejects.toMatchObject({ code: 'INVALID_ARG' });
    expect(await bridge.secrets.delete('anthropic_api_key')).toBe(true);
  });

  it('models: status, download progress stream, cancel, import, modelUrl', async () => {
    const m = mockDesktop();
    const { bridge } = createElectronPlatform(m.api);
    expect((await bridge.models.status())[0]).toMatchObject({ id: 'asr', installed: false, downloadBytes: 380e6 });
    await expect(bridge.models.modelUrl({ id: 'asr', file: 'model.int8.onnx', bytes: 1, sha256: '', bundled: false })).rejects.toMatchObject({ code: 'MODEL_MISSING' });
    const items: unknown[] = [];
    const done = (async () => { for await (const x of bridge.models.download('asr')) items.push(x); })();
    await new Promise((r) => setTimeout(r, 0));
    m.modelJob.emit({ phase: 'download', file: 'model.int8.onnx', received: 50, total: 200, bytesPerSec: 10 });
    m.modelJob.emit({ phase: 'verify', file: 'model.int8.onnx', done: 1, total: 2 });
    m.modelJob.resolve({ ...m.status, installed: true, bytes: 380e6 });
    await done;
    expect(items).toEqual([
      { phase: 'download', fraction: 0.25, loaded: 50, total: 200, file: 'model.int8.onnx', bytesPerSec: 10 },
      { phase: 'verify', fraction: 0.5, loaded: 1, total: 2, file: 'model.int8.onnx' },
      { status: expect.objectContaining({ id: 'asr', installed: true }) },
    ]);
    m.status.installed = true;
    expect(await bridge.models.modelUrl({ id: 'asr', file: 'tokens.txt', bytes: 1, sha256: '', bundled: false })).toBe('C:/Users/u/AppData/Roaming/Studio47/models/asr/tokens.txt');
    await expect(collect(bridge.models.download('nope'))).rejects.toMatchObject({ code: 'INVALID_ARG' });
  });

  it('ffmpeg passthrough streams progress and maps exit codes; share shows the file', async () => {
    const m = mockDesktop();
    const { bridge } = createElectronPlatform(m.api);
    const run = collect(bridge.ffmpeg(['-i', 'a.mp4', 'b.mp4'], { durationSec: 10 }));
    await new Promise((r) => setTimeout(r, 0));
    m.ffJob.emit({ outTimeSec: 5, frame: 150, speed: 2, fraction: -1 });
    m.ffJob.resolve(0);
    expect(await run).toEqual([{ progress: 0.5, outTimeSec: 5, frame: 150, speed: 2 }, { done: true, exitCode: 0 }]);
    m.newFf();
    const bad = collect(bridge.ffmpeg(['-bad']));
    await new Promise((r) => setTimeout(r, 0));
    m.ffJob.resolve(1);
    await expect(bad).rejects.toMatchObject({ code: 'FFMPEG_FAILED' });
    expect(() => bridge.ffmpeg([1 as never])).toThrow();
    await bridge.share({ scheme: 'file', path: 'C:/out.mp4' });
    expect(m.calls).toContain('show:C:/out.mp4');
    expect(await bridge.pickMedia({ kinds: ['video'] })).toEqual([{ kind: 'native', uri: 'C:/v/clip.mp4', name: 'clip.mp4', size: 10, mimeType: 'video/mp4' }]);
  });

  it('createPlatform picks electron when s47desktop exists; refuses an unknown contract', async () => {
    const m = mockDesktop();
    expect((await createPlatform({ s47desktop: m.api })).kind).toBe('electron');
    expect(() => createElectronPlatform({ ...m.api, contractVersion: 2 } as never)).toThrow(/version/);
  });
});
