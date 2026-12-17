import { describe, expect, it } from 'vitest';
import { createProject, type Project } from '@s47/core';
import type {
  S47AppFile, S47FilesPlugin, SherpaAsrProgressEvent, SherpaModelProgressEvent, SherpaModelStatus, SherpaPlugin, SherpaTranscribeResult,
} from '../src/capacitor-plugins.ts';
import {
  BRIDGE_CHUNK, collect, createCapacitorPlatform, createPlatform, fromBase64, isPlatformError, openProject, TEXT_CHUNK, type FsApi,
} from '../src/index.ts';

/* ------------------------------------------------------------------ Filesystem mock (Directory.Data) */
function mockFs() {
  const files = new Map<string, string>();
  const ops: string[] = [];
  const nf = () => Object.assign(new Error('File does not exist'), { code: 'OS-PLUG-FILE-0008' });
  const dirOf = (p: string) => p.split('/').slice(0, -1).join('/');
  const fs: FsApi = {
    async readFile({ path }) { const d = files.get(path); if (d === undefined) throw nf(); return { data: d }; },
    async writeFile({ path, data }) { ops.push(`write:${path}`); files.set(path, data as string); return { uri: `file:///data/${path}` }; },
    async appendFile({ path, data }) { ops.push(`append:${path}`); files.set(path, (files.get(path) ?? '') + (data as string)); },
    async deleteFile({ path }) { if (!files.delete(path)) throw nf(); },
    async mkdir() {},
    async rmdir({ path }) { for (const k of [...files.keys()]) if (k.startsWith(`${path}/`)) files.delete(k); },
    async readdir({ path }) {
      const out = new Map<string, 'file' | 'directory'>();
      for (const k of files.keys()) {
        if (!k.startsWith(`${path}/`)) continue;
        const rest = k.slice(path.length + 1).split('/');
        out.set(rest[0], rest.length > 1 ? 'directory' : 'file');
      }
      if (!out.size && ![...files.keys()].some((k) => dirOf(k) === path)) throw nf();
      return { files: [...out].map(([name, type]) => ({ name, type, size: 0, ctime: 0, mtime: 0, uri: '' })) };
    },
    async stat({ path }) { const d = files.get(path); if (d === undefined) throw nf(); return { type: 'file', size: d.length, ctime: 0, mtime: 0, uri: '', name: path }; },
    async rename({ from, to }) { ops.push(`rename:${from}->${to}`); const d = files.get(from); if (d === undefined) throw nf(); files.delete(from); files.set(to, d); },
  } as FsApi;
  return { fs, files, ops };
}

/* ------------------------------------------------------------------ S47Files mock */
function mockFiles() {
  const disk = new Map<string, Uint8Array>(); // absolute app paths
  const open = new Set<string>();
  const secrets = new Map<string, string>();
  const calls: string[] = [];
  const abs = (p: string) => (p.startsWith('/') ? p : `/data/user/0/app/files/${p}`);
  const app = (p: string): S47AppFile => ({ path: p, name: p.split('/').pop()!, size: disk.get(p)?.length ?? -1, mimeType: 'video/mp4', url: `https://localhost/_capacitor_file_${p}` });
  const plugin = {
    async pickMedia() { return { files: [{ uri: 'content://media/external/video/42', name: 'VID_42.mp4', size: 1234, mimeType: 'video/mp4', url: '' }] }; },
    async stat({ uri, path }: { uri?: string; path?: string }) {
      if (uri) return { uri, name: 'VID_42.mp4', size: uri.endsWith('/42') ? 1234 : -1, mimeType: 'video/mp4', url: '', exists: uri.endsWith('/42') };
      const p = abs(path!);
      return { ...app(p), exists: disk.has(p) };
    },
    async mediaUrl() { return { url: '' }; },
    async copyToApp() { throw new Error('unused'); },
    async openWrite({ path }: { path?: string }) { const p = abs(path!); disk.set(p, new Uint8Array(0)); open.add(p); calls.push(`open:${p}`); return { path: p }; },
    async appendChunk({ path, data }: { path: string; data: string }) {
      calls.push('append');
      const b = fromBase64(data); const cur = disk.get(path)!;
      const n = new Uint8Array(cur.length + b.length); n.set(cur); n.set(b, cur.length); disk.set(path, n);
      return { written: b.length };
    },
    async writeAt({ path, position, data }: { path: string; position: number; data: string }) {
      calls.push(`writeAt:${position}`);
      const b = fromBase64(data); let cur = disk.get(path)!;
      if (position + b.length > cur.length) { const n = new Uint8Array(position + b.length); n.set(cur); cur = n; }
      cur.set(b, position); disk.set(path, cur);
      return { written: b.length };
    },
    async closeWrite({ path }: { path: string }) { open.delete(path); return app(path); },
    async deleteFile({ path }: { path: string }) { return { deleted: disk.delete(abs(path)) }; },
    async listDir() { return { files: [] }; },
    async saveToGallery(o: { path: string; name?: string; album?: string }) { calls.push(`gallery:${o.path}:${o.album}`); return { uri: 'content://media/1', relativePath: 'Movies/Studio47' }; },
    async share(o: { path?: string; uri?: string }) { calls.push(`share:${o.path ?? o.uri}`); },
    async secretGet({ key }: { key: string }) { return { value: secrets.get(key) ?? null }; },
    async secretSet({ key, value }: { key: string; value: string }) { if (value === 'fail') throw Object.assign(new Error('Keystore failed'), { code: 'IO_ERROR' }); secrets.set(key, value); },
    async secretDelete({ key }: { key: string }) { secrets.delete(key); },
    async deviceInfo() { return {} as never; },
    async addListener() { return { remove: async () => {} }; },
    async removeAllListeners() {},
  } as unknown as S47FilesPlugin;
  return { plugin, disk, secrets, calls, open };
}

/* ------------------------------------------------------------------ Sherpa mock */
function mockSherpa() {
  type L = (e: unknown) => void;
  const listeners = new Map<string, Set<L>>();
  const calls: string[] = [];
  let pending: { resolve: (v: unknown) => void; reject: (e: unknown) => void } | null = null;
  const status: SherpaModelStatus = { modelId: 'omni-300m', installed: false, vad: true, verified: false, state: 'missing', modelBytes: 0, partialBytes: 0, totalBytes: 380e6, freeBytes: 5e9, dir: '/data/user/0/app/files/models/asr', loaded: false };
  const later = <T,>() => new Promise<T>((resolve, reject) => { pending = { resolve: resolve as (v: unknown) => void, reject }; });
  const plugin = {
    async modelStatus() { return { ...status }; },
    downloadModel: () => { calls.push('download'); return later<SherpaModelStatus>(); },
    importModel: (o: unknown) => { calls.push(`import:${JSON.stringify(o)}`); return later<SherpaModelStatus & { importedFiles: string[] }>(); },
    async cancelModelJob() { calls.push('cancelModel'); pending?.reject(Object.assign(new Error('cancelled'), { code: 'CANCELLED' })); },
    async removeModel() { calls.push('remove'); return status; },
    transcribe: (o: unknown) => { calls.push(`transcribe:${JSON.stringify(o)}`); return later<SherpaTranscribeResult>(); },
    async cancelTranscribe(o?: { jobId?: string }) { calls.push(`cancelAsr:${o?.jobId}`); pending?.reject(Object.assign(new Error('cancelled'), { code: 'CANCELLED' })); },
    async unloadModel() { calls.push('unload'); },
    async addListener(name: string, fn: L) {
      const s = listeners.get(name) ?? new Set(); s.add(fn); listeners.set(name, s);
      return { remove: async () => { s.delete(fn); } };
    },
    async removeAllListeners() { listeners.clear(); },
  } as unknown as SherpaPlugin;
  return {
    plugin, calls, status, listeners,
    emit(name: string, e: unknown) { for (const l of listeners.get(name) ?? []) l(e); },
    resolve(v: unknown) { pending?.resolve(v); },
    reject(e: unknown) { pending?.reject(e); },
    lastJobId() { const t = calls.filter((c) => c.startsWith('transcribe:')).pop()!; return JSON.parse(t.slice('transcribe:'.length)).jobId as string; },
  };
}

function setup() {
  const fs = mockFs(); const files = mockFiles(); const sherpa = mockSherpa();
  const pf = createCapacitorPlatform({ filesystem: fs.fs, files: files.plugin, sherpa: sherpa.plugin, convertFileSrc: (p) => p.replace('file://', 'https://localhost/_capacitor_file_'), opfs: false, origin: 'https://localhost' });
  return { fs, files, sherpa, pf };
}
function project(name = 'Android reel'): Project {
  return { ...createProject({ name }), id: 'capp1', createdAt: 1, updatedAt: 1000 };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('capacitor storage', () => {
  it('writes project JSON atomically (temp + rename) in chunks and reads it back', async () => {
    const { fs, pf } = setup();
    const big = { ...project(), meta: { pad: 'x'.repeat(TEXT_CHUNK * 2 + 10) } } as Project;
    await pf.storage.writeProject(big);
    const pj = 's47/projects/capp1/project.json';
    expect(fs.ops.filter((o) => o.startsWith('append:s47/projects/capp1/project.json.tmp')).length).toBe(2);
    expect(fs.ops).toContain(`rename:${pj}.tmp->${pj}`);
    expect(fs.files.has(`${pj}.tmp`)).toBe(false);
    expect(await pf.storage.readProject('capp1')).toEqual(big);
    // second save keeps the previous version as .bak until the new one is in place
    await pf.storage.writeProject({ ...big, name: 'v2', updatedAt: 2000 });
    expect(fs.ops).toContain(`rename:${pj}->${pj}.bak`);
    expect((await pf.storage.listProjects())[0]).toMatchObject({ id: 'capp1', name: 'v2', updatedAt: 2000, snapshots: [] });
  });

  it('recovers from a crash between rename steps and from the journal', async () => {
    const { fs, pf } = setup();
    const p = project();
    await pf.storage.writeProject(p);
    // crash after "project.json -> .bak" but before ".tmp -> project.json"
    const pj = 's47/projects/capp1/project.json';
    fs.files.set(`${pj}.tmp`, fs.files.get(pj)!.replace('Android reel', 'from tmp'));
    fs.files.delete(pj);
    expect((await pf.storage.readProject('capp1')).name).toBe('from tmp');
    await pf.storage.writeJournal({ ...p, name: 'journaled', updatedAt: 5000 });
    const r = await openProject(pf.storage, 'capp1');
    expect(r).toMatchObject({ source: 'journal', recovered: true });
    expect(r.project.name).toBe('journaled');
    await pf.storage.writeProject(r.project, { snapshot: 'v001' });
    expect(await pf.storage.listSnapshots('capp1')).toEqual(['v001']);
    expect(await pf.storage.readJournal('capp1')).toBeNull();
    expect(await pf.storage.deleteProject('capp1')).toBe(true);
    expect(await pf.storage.listProjects()).toEqual([]);
    await expect(pf.storage.readProject('capp1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('KV round-trips typed values', async () => {
    const { pf } = setup();
    await pf.storage.cache.set('waveform:a/b?c', { peaks: new Float32Array([0.1, 0.5]), n: 2 });
    const v = await pf.storage.cache.get<{ peaks: Float32Array; n: number }>('waveform:a/b?c');
    expect(v?.n).toBe(2);
    expect(v?.peaks[1]).toBeCloseTo(0.5);
    await pf.storage.cache.delete('waveform:a/b?c');
    expect(await pf.storage.cache.get('waveform:a/b?c')).toBeUndefined();
  });

  it('content URIs stay in place and get local-server URLs; app files use convertFileSrc', async () => {
    const { pf } = setup();
    const ref = await pf.storage.importMedia({ kind: 'native', uri: 'content://media/external/video/42', name: 'VID_42.mp4' });
    expect(ref).toEqual({ scheme: 'content', path: 'content://media/external/video/42' });
    expect(await pf.storage.mediaUrl(ref)).toMatch(/^https:\/\/localhost\/_s47_media_\/[A-Za-z0-9_-]+\//);
    expect(await pf.storage.mediaUrl({ scheme: 'file', path: '/data/x.mp4' })).toBe('https://localhost/_capacitor_file_/data/x.mp4');
    await expect(pf.storage.importMedia({ kind: 'native', uri: 'content://media/external/video/7' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('export sink appends 1 MB base64 chunks and patches the header with writeAt', async () => {
    const { files, pf } = setup();
    const sink = await pf.storage.createExportSink('2026-12-16_reel_v1.mp4');
    expect(sink.backend).toBe('capacitor');
    const body = new Uint8Array(BRIDGE_CHUNK * 2 + 100).map((_, i) => i & 255);
    await sink.write(0, new Uint8Array(8)); // placeholder header
    await sink.write(8, body);
    await sink.write(0, new Uint8Array([0, 0, 0, 8, 1, 2, 3, 4])); // patch
    const out = await sink.close();
    expect(files.calls.filter((c) => c === 'append').length).toBe(4);
    expect(files.calls).toContain('writeAt:0');
    const data = files.disk.get(out.path!)!;
    expect(data.length).toBe(BRIDGE_CHUNK * 2 + 108);
    expect(Array.from(data.slice(0, 10))).toEqual([0, 0, 0, 8, 1, 2, 3, 4, 0, 1]);
    expect(out.ref.scheme).toBe('file');
    // a second export with the same name gets a numbered name
    const s2 = await pf.storage.createExportSink('2026-12-16_reel_v1.mp4');
    expect(s2.name).not.toBe('2026-12-16_reel_v1.mp4');
    await s2.abort();
    expect(files.open.size).toBe(0);
  });
});

describe('capacitor bridge', () => {
  it('asr maps Sherpa progress events to an AsyncIterable and filters by job id and range', async () => {
    const { sherpa, pf } = setup();
    const out: unknown[] = [];
    const run = (async () => { for await (const e of pf.bridge.asr({ ref: { scheme: 'content', path: 'content://media/external/video/42' }, lang: 'hi', range: [1, 3] })) out.push(e); })();
    await tick(); await tick();
    const jobId = sherpa.lastJobId();
    expect(sherpa.calls.at(-1)).toContain('"uri":"content://media/external/video/42"');
    sherpa.emit('asrProgress', { jobId: 'other', phase: 'asr', fraction: 0.9 } satisfies SherpaAsrProgressEvent);
    sherpa.emit('asrProgress', { jobId, phase: 'asr', fraction: 0.5, words: [{ w: 'a', t: 0, e: 0.5 }, { w: 'दिल', t: 1.2, e: 1.6 }] } satisfies SherpaAsrProgressEvent);
    sherpa.resolve({ jobId, words: [{ w: 'दिल', t: 1.2, e: 1.6, conf: 0.9 }, { w: 'late', t: 5, e: 6 }], text: 'दिल late', durationSec: 8, chunks: 1, vad: true, elapsedMs: 1, rtf: 0.1, lang: 'hi', script: 'devanagari', source: { mime: 'video/mp4', sampleRate: 48000, channels: 2 } });
    await run;
    expect(out).toEqual([
      { progress: 0.5, phase: 'asr', partialWords: [{ w: 'दिल', t: 1.2, e: 1.6 }] },
      { words: [{ w: 'दिल', t: 1.2, e: 1.6, conf: 0.9 }], text: 'दिल late', durationSec: 8, script: 'devanagari' },
    ]);
    expect(sherpa.listeners.get('asrProgress')?.size ?? 0).toBe(0); // listener removed
  });

  it('asr abort cancels the native job; plugin errors map to typed codes', async () => {
    const { sherpa, pf } = setup();
    const ac = new AbortController();
    const p = collect(pf.bridge.asr({ ref: { scheme: 'file', path: '/data/a.mp4' }, signal: ac.signal }));
    await tick(); await tick();
    ac.abort();
    await expect(p).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(sherpa.calls.some((c) => c.startsWith('cancelAsr:asr'))).toBe(true);
    const q = collect(pf.bridge.asr({ ref: { scheme: 'file', path: '/data/a.mp4' } }));
    await tick(); await tick();
    sherpa.reject(Object.assign(new Error('model missing'), { code: 'MODEL_MISSING' }));
    const err = await q.catch((e) => e);
    expect(isPlatformError(err, 'MODEL_MISSING')).toBe(true);
  });

  it('model download streams modelProgress then the final status; cancel works', async () => {
    const { sherpa, pf } = setup();
    expect((await pf.bridge.models.status())[0]).toMatchObject({ id: 'asr', installed: false, downloadBytes: 380e6 });
    const items: unknown[] = [];
    const run = (async () => { for await (const x of pf.bridge.models.download('asr')) items.push(x); })();
    await tick(); await tick();
    sherpa.emit('modelProgress', { phase: 'download', loaded: 100, total: 400, fraction: 0.25, file: 'model.int8.onnx' } satisfies SherpaModelProgressEvent);
    sherpa.emit('modelProgress', { phase: 'extract', loaded: 1, total: 1, fraction: 1, file: '' } satisfies SherpaModelProgressEvent);
    sherpa.resolve({ ...sherpa.status, installed: true, state: 'ready', modelBytes: 380e6 });
    await run;
    expect(items).toEqual([
      { phase: 'download', fraction: 0.25, loaded: 100, total: 400, file: 'model.int8.onnx' },
      { phase: 'extract', fraction: 1, loaded: 1, total: 1, file: undefined },
      { status: expect.objectContaining({ installed: true, bytes: 380e6 }) },
    ]);
    const ac = new AbortController();
    const c = collect(pf.bridge.models.import('asr', { uris: ['content://a', 'content://b'] }, { signal: ac.signal }));
    await tick(); await tick();
    expect(sherpa.calls).toContain('import:{"uris":["content://a","content://b"]}');
    ac.abort();
    await expect(c).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(sherpa.calls).toContain('cancelModel');
    sherpa.status.installed = true;
    expect(await pf.bridge.models.modelUrl({ id: 'asr', file: 'tokens.txt', bytes: 1, sha256: '', bundled: false })).toBe('https://localhost/_capacitor_file_/data/user/0/app/files/models/asr/tokens.txt');
  });

  it('secrets use the Keystore plugin and never echo values', async () => {
    const { files, pf } = setup();
    const s = pf.bridge.secrets;
    expect(s.secure).toBe(true);
    expect(await s.available()).toBe(true);
    await s.set('anthropic_api_key', 'sk-ant-xyz');
    expect(files.secrets.get('anthropic_api_key')).toBe('sk-ant-xyz');
    expect(await s.get('anthropic_api_key')).toBe('sk-ant-xyz');
    const err = await s.set('anthropic_api_key', 'fail').catch((e) => e);
    expect(String(err.message)).not.toContain('fail');
    expect(await s.delete('anthropic_api_key')).toBe(true);
    expect(await s.delete('anthropic_api_key')).toBe(false);
  });

  it('share, saveToGallery and pickMedia map to S47Files', async () => {
    const { files, pf } = setup();
    await pf.bridge.share({ scheme: 'file', path: '/data/user/0/app/files/exports/a.mp4' }, { title: 'Reel' });
    expect(files.calls).toContain('share:/data/user/0/app/files/exports/a.mp4');
    await pf.bridge.saveToGallery({ scheme: 'file', path: '/data/user/0/app/files/exports/a.mp4' });
    expect(files.calls).toContain('gallery:/data/user/0/app/files/exports/a.mp4:Studio47');
    await expect(pf.bridge.saveToGallery({ scheme: 'content', path: 'content://media/external/video/42' })).rejects.toMatchObject({ code: 'UNSUPPORTED' });
    expect(await pf.bridge.pickMedia({ kinds: ['video'] })).toEqual([{ kind: 'native', uri: 'content://media/external/video/42', name: 'VID_42.mp4', size: 1234, mimeType: 'video/mp4' }]);
  });

  it('createPlatform picks capacitor on a native platform', async () => {
    expect((await createPlatform({ isNativePlatform: () => true })).kind).toBe('capacitor');
  });
});
