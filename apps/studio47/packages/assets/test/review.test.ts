// Regression tests added during the adversarial review of WP10a.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetUrl, createFontLoader, searchSfx, setAssetBase, sfx, skillsIndex } from '../src/index';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type FakeFace = { family: string; src: string; desc: Record<string, string> };
function withFontFace<T>(load: (f: FakeFace) => Promise<unknown>, fn: () => Promise<T>): Promise<T> {
  const g = globalThis as Record<string, unknown>;
  const prev = g.FontFace;
  g.FontFace = class {
    constructor(public family: string, public src: string, public desc: Record<string, string>) {}
    load() { return load(this); }
  };
  return fn().finally(() => { g.FontFace = prev; });
}

describe('font loader', () => {
  it('a failed load can be retried (rejection is not cached forever)', async () => {
    let fail = true;
    const added: unknown[] = [];
    await withFontFace(async (f) => { if (fail) throw new Error('network'); return f; }, async () => {
      const loader = createFontLoader({ add: (f) => added.push(f) });
      await expect(loader.ensure('Anton', 400)).rejects.toThrow('network');
      expect(loader.isLoaded('Anton')).toBe(false);
      fail = false;
      await loader.ensure('Anton', 400);
      expect(loader.isLoaded('Anton')).toBe(true);
      expect(added.length).toBe(1);
    });
  });
  it('a variable font file is added once for several weights', async () => {
    const added: FakeFace[] = [];
    await withFontFace(async (f) => f, async () => {
      const loader = createFontLoader({ add: (f) => added.push(f as FakeFace) });
      await loader.ensure('Inter', 400);
      await loader.ensure('Inter', 700);
      await loader.ensure('Inter');
      await Promise.all([loader.ensure('Montserrat', 700), loader.ensure('Montserrat', 900)]);
      const srcs = added.map((f) => f.src);
      expect(new Set(srcs).size).toBe(srcs.length);
    });
  });
});

describe('sfx search edge cases', () => {
  it('limit 0 returns nothing, negative limit returns nothing', () => {
    expect(searchSfx('whoosh', { limit: 0 })).toEqual([]);
    expect(searchSfx('whoosh', { limit: -2 })).toEqual([]);
    expect(searchSfx('whoosh', { limit: 2 }).length).toBe(2);
  });
  it('short hinglish words do not prefix-match unrelated tags', () => {
    // "sad" used to match the footstep tag "sadak" (road).
    expect(searchSfx('sad').some((s) => s.id.startsWith('footstep'))).toBe(false);
    expect(searchSfx('dard').some((s) => s.id.startsWith('footstep'))).toBe(false);
    expect(searchSfx('dard')[0].id).toBe('heart-break');
  });
  it('a typed prefix still finds the word', () => {
    expect(searchSfx('whoos').length).toBeGreaterThanOrEqual(3);
    expect(searchSfx('shutt')[0].id).toBe('camera-shutter');
  });
});

describe('asset paths', () => {
  it('rejects traversal and empty paths, with and without a base', () => {
    expect(() => assetUrl('sfx/../../package.json')).toThrow();
    expect(() => assetUrl('')).toThrow();
    setAssetBase('/s47-assets/');
    try {
      expect(() => assetUrl('../secret')).toThrow();
      expect(assetUrl('/fonts/x.woff2')).toBe('/s47-assets/fonts/x.woff2');
    } finally {
      setAssetBase(null);
    }
  });
});

describe('audio manifest durations', () => {
  it('loops report their exact decoded length (no Opus end padding)', () => {
    for (const s of sfx.filter((x) => x.loop)) {
      const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(PKG, s.file), '-f', 's16le', '-ac', '1', '-ar', '48000', '-'], { maxBuffer: 1 << 28 });
      expect(Math.abs(pcm.length / 2 / 48000 - s.duration), s.id).toBeLessThan(0.001);
    }
  });
});

describe('skill docs', () => {
  it('every bundled doc is <= 12 KB including the truncation note', async () => {
    const idx = await skillsIndex();
    let truncated = 0;
    for (const s of idx.filter((x) => x.docFile)) {
      const buf = fs.readFileSync(path.join(PKG, 'skills', s.docFile!));
      expect(buf.length, s.name).toBeLessThanOrEqual(12 * 1024);
      const text = buf.toString('utf8');
      expect(text.includes('�'), `${s.name} has a broken UTF-8 cut`).toBe(false);
      if (text.includes('[Truncated by Studio47')) truncated++;
    }
    expect(truncated).toBeGreaterThan(0);
  });
  it('no doc is bundled for a non-redistributable or unknown licence', async () => {
    for (const s of await skillsIndex()) {
      if (!/^(MIT|Apache-2\.0|BSD|ISC|CC0-1\.0|CC-BY-4\.0|own)$/.test(s.license)) {
        expect(s.docFile, s.name).toBeUndefined();
        expect(fs.existsSync(path.join(PKG, 'skills/docs', `${s.name}.md`)), s.name).toBe(false);
      }
    }
  });
  it('skill-index.txt has one line per skill with no stray pipes or newlines in fields', async () => {
    const idx = await skillsIndex();
    const lines = fs.readFileSync(path.join(PKG, 'skills/skill-index.txt'), 'utf8').split('\n');
    expect(lines.pop()).toBe('');
    expect(lines.length).toBe(idx.length);
    lines.forEach((l, i) => {
      expect(l.split(' | ').length, l).toBe(3);
      expect(l.startsWith(`${idx[i].name} | `)).toBe(true);
    });
  });
});
