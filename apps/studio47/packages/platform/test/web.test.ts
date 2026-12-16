import 'fake-indexeddb/auto';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { applyCommand, cmd, createProject, type Project } from '@s47/core';
import {
  collect, createAutosaver, createWebPlatform, createWebStorage, isPlatformError, openProject, saveExportSnapshot, WEB_ASR_UNSUPPORTED_MESSAGE,
  type WebStorageAdapter,
} from '../src/index.ts';

let n = 0;
const dbName = () => `s47-test-${++n}-${Math.random().toString(36).slice(2)}`;
const opened: WebStorageAdapter[] = [];
async function storage(): Promise<WebStorageAdapter> {
  const s = await createWebStorage({ dbName: dbName(), opfs: false });
  opened.push(s);
  return s;
}
afterEach(() => { while (opened.length) opened.pop()!.close(); });

function project(name = 'Toba reel', at = 1000): Project {
  const p = createProject({ name });
  return { ...p, id: `p${++n}`, createdAt: at, updatedAt: at };
}
function edit(p: Project, name: string, at: number): Project {
  return applyCommand(p, cmd('project.setName', { name }), { now: at }).project;
}

describe('web storage: projects', () => {
  it('round-trips a project exactly', async () => {
    const s = await storage();
    const p = project('दिल की बात');
    await s.writeProject(p);
    const back = await s.readProject(p.id);
    expect(back).toEqual(p);
    const list = await s.listProjects();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: p.id, name: 'दिल की बात', updatedAt: p.updatedAt, snapshots: [], hasJournal: false });
    expect(list[0].bytes).toBeGreaterThan(100);
  });

  it('rejects NOT_FOUND and unsafe ids', async () => {
    const s = await storage();
    await expect(s.readProject('nope')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(s.readProject('../etc')).rejects.toMatchObject({ code: 'INVALID_ARG' });
    await expect(s.readProject('CON')).rejects.toMatchObject({ code: 'INVALID_ARG' });
  });

  it('stores immutable snapshots v001, v002', async () => {
    const s = await storage();
    let p = { ...project(), version: 1 };
    expect(await saveExportSnapshot(s, p)).toBe('v001');
    p = { ...edit(p, 'v2 name', 2000), version: 2 };
    expect(await saveExportSnapshot(s, p)).toBe('v002');
    expect(await s.listSnapshots(p.id)).toEqual(['v001', 'v002']);
    expect((await s.readProject(p.id, { snapshot: 'v001' })).name).toBe('Toba reel');
    expect((await s.readProject(p.id)).name).toBe('v2 name');
    // same content again is a no-op, different content is refused
    await s.writeProject(p, { snapshot: 'v002' });
    await expect(s.writeProject(edit(p, 'other', 3000), { snapshot: 'v001' })).rejects.toMatchObject({ code: 'INVALID_ARG' });
    // the refused write must not have changed the live project (transaction aborted)
    expect((await s.readProject(p.id)).name).toBe('v2 name');
    expect((await s.listProjects())[0].snapshots).toEqual(['v001', 'v002']);
  });

  it('recovers from the journal after a crash', async () => {
    const s = await storage();
    const p = project();
    await s.writeProject(p);
    const unsaved = edit(p, 'unsaved edit', 5000);
    await s.writeJournal(unsaved);
    expect((await s.listProjects())[0].hasJournal).toBe(true);
    // "restart": open a new adapter on the same database
    const r = await openProject(s, p.id);
    expect(r).toMatchObject({ source: 'journal', recovered: true });
    expect(r.project.name).toBe('unsaved edit');
    // saving clears the journal
    await s.writeProject(r.project);
    expect(await s.readJournal(p.id)).toBeNull();
    expect((await openProject(s, p.id)).source).toBe('saved');
  });

  it('keeps a journal newer than the saved state and lists journal-only projects', async () => {
    const s = await storage();
    const p = project('crash before first save', 100);
    await s.writeJournal(p);
    const list = await s.listProjects();
    expect(list[0]).toMatchObject({ id: p.id, name: 'crash before first save', hasJournal: true });
    expect((await openProject(s, p.id)).project.name).toBe('crash before first save');
    await s.writeJournal(edit(p, 'newer', 900));
    await s.writeProject(edit(p, 'older save', 500));
    expect((await s.readJournal(p.id))?.updatedAt).toBe(900);
    expect((await openProject(s, p.id)).project.name).toBe('newer');
  });

  it('falls back to the journal when the saved project is corrupt', async () => {
    const s = await storage();
    const p = project();
    await s.writeProject(p);
    await s.db.put('projects', { id: p.id, json: '{"schema":1,"id":', name: 'x', updatedAt: 1, bytes: 3 });
    await expect(s.readProject(p.id)).rejects.toMatchObject({ code: 'CORRUPT' });
    await s.writeJournal(edit(p, 'rescued', 7000));
    const r = await openProject(s, p.id);
    expect(r.project.name).toBe('rescued');
    expect(r.savedError?.code).toBe('CORRUPT');
  });

  it('deletes a project with snapshots and journal', async () => {
    const s = await storage();
    const p = { ...project(), version: 1 };
    await s.writeProject(p, { snapshot: 'v001' });
    await s.writeJournal(edit(p, 'j', 9999));
    expect(await s.deleteProject(p.id)).toBe(true);
    expect(await s.listProjects()).toEqual([]);
    expect(await s.listSnapshots(p.id)).toEqual([]);
    expect(await s.readJournal(p.id)).toBeNull();
    expect(await s.deleteProject(p.id)).toBe(false);
  });

  it('lists newest first', async () => {
    const s = await storage();
    await s.writeProject(project('a', 10));
    await s.writeProject(project('b', 30));
    await s.writeProject(project('c', 20));
    expect((await s.listProjects()).map((m) => m.name)).toEqual(['b', 'c', 'a']);
  });
});

describe('web storage: KV, media, export sink', () => {
  it('KV stores structured values including typed arrays', async () => {
    const s = await storage();
    const peaks = new Float32Array([0.1, -0.5, 1]);
    await s.cache.set('peaks:a1', { peaks, sr: 100, nested: [1, 'x', null] });
    const got = await s.cache.get<{ peaks: Float32Array; sr: number }>('peaks:a1');
    expect(got?.peaks).toBeInstanceOf(Float32Array);
    expect(Array.from(got!.peaks)).toEqual(Array.from(peaks));
    await s.cache.delete('peaks:a1');
    expect(await s.cache.get('peaks:a1')).toBeUndefined();
  });

  it('imports media (IndexedDB fallback), dedupes by fingerprint and reads it back', async () => {
    const s = await storage();
    expect(s.mediaBackend).toBe('indexeddb');
    const bytes = new Uint8Array(300_000).map((_, i) => (i * 31) & 255);
    const file = new File([bytes], 'clip.mp4', { type: 'video/mp4' });
    const progress: number[] = [];
    const ref = await s.importMedia(file, { onProgress: (l) => progress.push(l) });
    expect(ref.scheme).toBe('blob');
    expect(progress.at(-1)).toBe(bytes.length);
    const again = await s.importMedia(new File([bytes], 'renamed.mp4'));
    expect(again).toEqual(ref);
    const b = await s.openMedia(ref);
    expect(b).toBeInstanceOf(Blob);
    expect(new Uint8Array(await (b as Blob).slice(1000, 1010).arrayBuffer())).toEqual(bytes.slice(1000, 1010));
    expect(await s.statMedia(ref)).toMatchObject({ size: bytes.length });
    expect(await s.deleteMedia!(ref)).toBe(true);
    expect(await s.statMedia(ref)).toBeNull();
    await expect(s.openMedia(ref)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('refuses native-only media on the web', async () => {
    const s = await storage();
    await expect(s.importMedia({ kind: 'native', uri: 'content://x/1' })).rejects.toMatchObject({ code: 'UNSUPPORTED' });
    await expect(s.openMedia({ scheme: 'file', path: 'C:/x.mp4' })).rejects.toMatchObject({ code: 'UNSUPPORTED' });
  });

  it('memory export sink handles out-of-order and overlapping writes', async () => {
    const s = await storage();
    const sink = await s.createExportSink('2026-12-15_toba_v1.mp4');
    expect(sink.backend).toBe('memory');
    const w = sink.writable.getWriter();
    await w.write({ type: 'write', position: 8, data: new Uint8Array([9, 9, 9, 9]) });
    await w.write({ type: 'write', position: 0, data: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) });
    await w.write({ type: 'write', position: 2, data: new Uint8Array([0xaa, 0xbb]) }); // header patch
    await w.close();
    expect(sink.size).toBe(12);
    const out = await sink.close();
    const data = new Uint8Array(await ((await s.openMedia(out.ref)) as Blob).arrayBuffer());
    expect(Array.from(data)).toEqual([1, 2, 0xaa, 0xbb, 5, 6, 7, 8, 9, 9, 9, 9]);
    await expect(sink.write(0, new Uint8Array(1))).rejects.toMatchObject({ code: 'INVALID_ARG' });
  });

  it('aborted sinks reject further writes and abort is idempotent', async () => {
    const s = await storage();
    const sink = await s.createExportSink('x.mp4');
    await sink.write(0, new Uint8Array(10));
    await sink.abort();
    await sink.abort();
    await expect(sink.write(10, new Uint8Array(1))).rejects.toBeTruthy();
    await expect(sink.close()).rejects.toMatchObject({ code: 'CANCELLED' });
  });
});

describe('autosaver', () => {
  it('journals quickly, saves after the debounce, never writes stale state', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    try {
      const s = await storage();
      const writes: string[] = [];
      const orig = s.writeProject.bind(s);
      s.writeProject = async (p, o) => { writes.push(p.name); return orig(p, o); };
      const saver = createAutosaver(s, { saveDelayMs: 1500, journalDelayMs: 200 });
      let p = project('a');
      saver.markSaved(p);
      expect(saver.dirty).toBe(false);
      p = edit(p, 'b', 2000); saver.notify(p);
      await vi.advanceTimersByTimeAsync(300);
      await saver.idle();
      expect((await s.readJournal(p.id))?.updatedAt).toBe(2000);
      p = edit(p, 'c', 3000); saver.notify(p);
      await vi.advanceTimersByTimeAsync(1000);
      expect(writes).toEqual([]); // still inside the debounce window
      p = edit(p, 'd', 4000); saver.notify(p);
      await vi.advanceTimersByTimeAsync(1600);
      expect(writes).toEqual(['d']);
      await saver.idle();
      expect(saver.dirty).toBe(false);
      expect(await s.readJournal(p.id)).toBeNull();
      p = edit(p, 'e', 5000); saver.notify(p);
      await saver.dispose();
      expect(writes).toEqual(['d', 'e']);
    } finally { vi.useRealTimers(); }
  });
});

describe('web bridge', () => {
  it('asr throws a typed UNSUPPORTED error pointing to the native app', async () => {
    const pf = await createWebPlatform({ dbName: dbName(), opfs: false });
    opened.push(pf.storage);
    expect(pf.bridge.platform).toBe('web');
    const err = await collect(pf.bridge.asr({ ref: { scheme: 'opfs', path: 'media/a.mp4' } })).catch((e) => e);
    expect(isPlatformError(err, 'UNSUPPORTED')).toBe(true);
    expect(err.message).toBe(WEB_ASR_UNSUPPORTED_MESSAGE);
    expect(err.message).toMatch(/Android app ya Windows app/);
    await expect(collect(pf.bridge.models.download('asr'))).rejects.toMatchObject({ code: 'UNSUPPORTED' });
    expect((await pf.bridge.models.status())[0]).toMatchObject({ id: 'asr', installed: false });
    expect(await pf.bridge.models.modelUrl({ id: 'mp', file: 'models/x.task', bytes: 1, sha256: '', bundled: true })).toBe('models/x.task');
  });

  it('secrets are stored (unencrypted, secure=false) and never serialised in errors', async () => {
    const pf = await createWebPlatform({ dbName: dbName(), opfs: false });
    opened.push(pf.storage);
    const sec = pf.bridge.secrets;
    expect(sec.secure).toBe(false);
    expect(await sec.available()).toBe(true);
    expect(await sec.get('anthropic_api_key')).toBeNull();
    await sec.set('anthropic_api_key', 'sk-ant-SECRET');
    expect(await sec.get('anthropic_api_key')).toBe('sk-ant-SECRET');
    expect(JSON.stringify(await pf.storage.listProjects())).not.toContain('SECRET');
    expect(await sec.delete('anthropic_api_key')).toBe(true);
    expect(await sec.delete('anthropic_api_key')).toBe(false);
    await expect(sec.set('bad name!', 'x')).rejects.toMatchObject({ code: 'INVALID_ARG' });
  });
});
