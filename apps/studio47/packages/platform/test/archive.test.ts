import 'fake-indexeddb/auto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { applyCommands, cmd, createProject, type Project } from '@s47/core';
import {
  autoRelink, crc32, createWebStorage, createZip, detectPlatformKind, exportProjectArchive, fingerprintMedia, findMissingMedia,
  importProjectArchive, readZip, relinkByFingerprint, type WebStorageAdapter,
} from '../src/index.ts';

let n = 0;
const opened: WebStorageAdapter[] = [];
async function storage(): Promise<WebStorageAdapter> {
  const s = await createWebStorage({ dbName: `s47-arc-${++n}-${Math.random().toString(36).slice(2)}`, opfs: false });
  opened.push(s);
  return s;
}
afterEach(() => { while (opened.length) opened.pop()!.close(); });

function bytes(len: number, seed: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(len));
  let x = seed >>> 0 || 1;
  for (let i = 0; i < len; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; b[i] = x & 255; }
  return b;
}

async function projectWithMedia(s: WebStorageAdapter): Promise<{ project: Project; files: File[] }> {
  const files = [new File([bytes(300_000, 7)], 'toba.mp4', { type: 'video/mp4' }), new File([bytes(5000, 9)], 'गाना.mp3', { type: 'audio/mpeg' })];
  const refs = [await s.importMedia(files[0]), await s.importMedia(files[1])];
  const base = { ...createProject({ name: 'Toba reel' }), id: 'arcproj1', createdAt: 1000, updatedAt: 1000 };
  const out = applyCommands(base, [
    cmd('asset.add', { asset: { id: 'a1', kind: 'video', name: 'toba.mp4', uri: refs[0], duration: 3, fingerprint: await fingerprintMedia(files[0]) } }),
    cmd('asset.add', { asset: { id: 'a2', kind: 'audio', name: 'गाना.mp3', uri: refs[1], duration: 1, fingerprint: await fingerprintMedia(files[1]) } }),
    cmd('asset.add', { asset: { id: 'a3', kind: 'audio', name: 'whoosh.wav', uri: { scheme: 'bundled', path: 'sfx/whoosh.wav' }, bundled: true, fingerprint: 'bundled' } }),
  ], { now: 1000 });
  expect(out.result.ok).toBe(true);
  return { project: out.project, files };
}

describe('zip (STORE)', () => {
  it('crc32 matches the reference value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('round-trips entries and is accepted by unzip -t', async () => {
    const big = bytes(70_000, 3);
    const zip = await createZip([
      { name: 'a.txt', data: 'hello' },
      { name: 'dir/हिंदी.bin', data: big },
      { name: 'empty.txt', data: new Uint8Array(0) },
    ], { comment: 'test' });
    const entries = await readZip(zip);
    expect(entries.map((e) => e.name)).toEqual(['a.txt', 'dir/हिंदी.bin', 'empty.txt']);
    expect(await entries[0].text()).toBe('hello');
    expect(new Uint8Array(await (await entries[1].blob({ verify: true })).arrayBuffer())).toEqual(big);
    expect((await entries[2].blob()).size).toBe(0);

    const dir = mkdtempSync(join(tmpdir(), 's47zip-'));
    try {
      const f = join(dir, 't.zip');
      writeFileSync(f, new Uint8Array(await zip.arrayBuffer()));
      const out = execFileSync('unzip', ['-t', f], { encoding: 'utf8' });
      expect(out).toMatch(/No errors detected/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('rejects garbage and detects corrupted data', async () => {
    await expect(readZip(new Blob(['not a zip at all']))).rejects.toMatchObject({ code: 'BAD_ARCHIVE' });
    const zip = new Uint8Array(await (await createZip([{ name: 'x.bin', data: bytes(1000, 5) }])).arrayBuffer());
    zip[30 + 5 + 10] ^= 0xff; // flip a data byte (local header 30 + name 5)
    const [e] = await readZip(new Blob([zip]));
    await expect(e.blob({ verify: true })).rejects.toMatchObject({ code: 'BAD_ARCHIVE' });
  });
});

describe('.s47 archives', () => {
  it('export -> unzip -l -> import on a fresh device restores project and media', async () => {
    const s = await storage();
    const { project, files } = await projectWithMedia(s);
    const progress: string[] = [];
    const res = await exportProjectArchive(project, s, { onProgress: (p) => progress.push(p.phase) });
    expect(res.fileName).toBe('Toba reel.s47');
    expect(res.manifest.media.map((m) => m.assetId)).toEqual(['a1', 'a2']); // bundled asset skipped
    expect(res.manifest.missing).toEqual([]);
    expect(progress).toContain('zip');

    const dir = mkdtempSync(join(tmpdir(), 's47arc-'));
    try {
      const f = join(dir, res.fileName);
      writeFileSync(f, new Uint8Array(await res.blob.arrayBuffer()));
      const list = execFileSync('unzip', ['-l', f], { encoding: 'utf8' });
      expect(list).toMatch(/manifest\.json/);
      expect(list).toMatch(/project\.json/);
      expect(list).toMatch(/media\/a1\/toba\.mp4/);
      expect(execFileSync('unzip', ['-t', f], { encoding: 'utf8' })).toMatch(/No errors detected/);
    } finally { rmSync(dir, { recursive: true, force: true }); }

    const other = await storage();
    const imp = await importProjectArchive(res.blob, other);
    expect(imp.renamed).toBe(false);
    expect(imp.imported.map((x) => x.assetId).sort()).toEqual(['a1', 'a2']);
    expect(imp.missing).toEqual([]);
    expect(imp.project.id).toBe(project.id);
    const media = await other.openMedia(imp.project.assets.a1.uri);
    expect(new Uint8Array(await (media as Blob).arrayBuffer())).toEqual(new Uint8Array(await files[0].arrayBuffer()));
    expect((await other.readProject(project.id)).assets.a2.uri).toEqual(imp.project.assets.a2.uri);
  });

  it('project-only archives relink by fingerprint; id conflicts get a new id', async () => {
    const s = await storage();
    const { project } = await projectWithMedia(s);
    await s.writeProject(project);
    const { blob } = await exportProjectArchive(project, s, { includeMedia: false });
    expect((await readZip(blob)).map((e) => e.name)).toEqual(['manifest.json', 'project.json']);
    const imp = await importProjectArchive(blob, s);
    expect(imp.renamed).toBe(true);
    expect(imp.project.id).not.toBe(project.id);
    expect(imp.missing).toEqual([]); // originals still exist on this device
    await expect(importProjectArchive(blob, s, { onConflict: 'fail' })).rejects.toMatchObject({ code: 'INVALID_ARG' });
    await expect(importProjectArchive(new Blob([await createZip([{ name: 'x', data: '1' }])]), s)).rejects.toMatchObject({ code: 'BAD_ARCHIVE' });
  });
});

describe('media relink', () => {
  it('finds missing media and relinks by fingerprint, not by name', async () => {
    const s = await storage();
    const { project, files } = await projectWithMedia(s);
    // simulate moved/deleted media
    await s.deleteMedia!(project.assets.a1.uri);
    await s.deleteMedia!(project.assets.a2.uri);
    const lost = applyCommands(project, [cmd('asset.update', { id: 'a1', patch: { uri: { scheme: 'opfs', path: 'media/gone.mp4' } } })], { now: 2000 }).project;
    expect((await findMissingMedia(lost, s)).sort()).toEqual(['a1', 'a2']);
    const auto = await autoRelink(lost, s);
    expect(auto.matches).toEqual([]);

    const renamed = new File([files[0]], 'IMG_2026.mp4', { type: 'video/mp4' });
    const decoy = new File([bytes(300_000, 8)], 'toba.mp4', { type: 'video/mp4' });
    const r = await relinkByFingerprint(lost, s, [decoy, renamed]);
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]).toMatchObject({ assetId: 'a1', by: 'fingerprint' });
    expect(r.unused).toEqual(['toba.mp4']);
    expect(r.missing).toEqual(['a2']);
    const fixed = applyCommands(lost, r.commands, { now: 3000 }).project;
    expect(await findMissingMedia(fixed, s)).toEqual(['a2']);
    // the fingerprint index now knows the file: autoRelink works with no user input
    const lost2 = applyCommands(fixed, [cmd('asset.update', { id: 'a1', patch: { uri: { scheme: 'opfs', path: 'media/gone2.mp4' } } })], { now: 4000 }).project;
    const auto2 = await autoRelink(lost2, s);
    expect(auto2.matches.map((m) => [m.assetId, m.by])).toEqual([['a1', 'index']]);
  });
});

describe('detect', () => {
  it('prefers electron, then capacitor, then web', async () => {
    const desktop = { fs: {}, export: {} } as never;
    expect(await detectPlatformKind({ s47desktop: desktop, isNativePlatform: () => true })).toBe('electron');
    expect(await detectPlatformKind({ isNativePlatform: () => true })).toBe('capacitor');
    expect(await detectPlatformKind({ isNativePlatform: () => false })).toBe('web');
    expect(await detectPlatformKind({ isNativePlatform: () => { throw new Error('x'); } })).toBe('web');
    expect(await detectPlatformKind()).toBe('web');
  });
});
