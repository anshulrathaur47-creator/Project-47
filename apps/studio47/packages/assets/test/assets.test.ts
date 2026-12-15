import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUDGETS, TRANSITION_SFX_IDS, assetUrl, brand, bundledModels, createFontLoader, fontFaceCss, fontFaces, fontFamilies, fonts,
  hasFont, modelRef, modelsCatalog, music, musicBeds, registerAll, searchSfx, searchSfxScored, setAssetBase, sfx, sfxById,
  sfxUrl, skillDocUrl, skillIndexText, skillsIndex,
} from '../src/index';
import { createRegistries } from '@s47/core';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(PKG, '../..');
const abs = (rel: string) => path.join(PKG, rel);
const bytes = (rel: string) => fs.statSync(abs(rel)).size;

describe('manifests reference existing files', () => {
  it('fonts', () => {
    expect(fonts.length).toBeGreaterThan(30);
    for (const f of fonts) {
      expect(fs.existsSync(abs(f.file)), f.file).toBe(true);
      expect(bytes(f.file)).toBe(f.bytes);
      expect(fs.readFileSync(abs(f.file)).subarray(0, 4).toString('latin1')).toBe('wOF2');
      expect(['OFL-1.1', 'Apache-2.0']).toContain(f.license);
    }
    const listed = new Set(fonts.map((f) => path.basename(f.file)));
    const onDisk = fs.readdirSync(abs('fonts')).filter((n) => n.endsWith('.woff2'));
    expect(onDisk.sort()).toEqual([...listed].sort());
    expect(fs.existsSync(abs('fonts/OFL-LICENSES.md'))).toBe(true);
  });
  it('sfx', () => {
    const ids = new Set<string>();
    for (const s of sfx) {
      expect(ids.has(s.id), `duplicate ${s.id}`).toBe(false);
      ids.add(s.id);
      expect(fs.existsSync(abs(s.file)), s.file).toBe(true);
      const head = fs.readFileSync(abs(s.file)).subarray(0, 64).toString('latin1');
      expect(head.startsWith('OggS') && head.includes('OpusHead'), `${s.file} is Ogg Opus`).toBe(true);
      expect(s.duration).toBeGreaterThan(0);
      expect(s.license).toBe('CC0');
      expect(s.tags.length).toBeGreaterThan(0);
    }
    expect(sfx.length).toBe(250);
  });
  it('music', () => {
    expect(music.map((m) => [m.id, m.bpm]).sort()).toEqual([['lofi-chill', 82], ['masti-upbeat', 120], ['sad-piano', 70]]);
    for (const m of music) {
      expect(fs.existsSync(abs(m.file))).toBe(true);
      expect(m.duration).toBeGreaterThan(20);
      expect(m.license).toBe('CC0');
    }
  });
  it('brand', () => {
    expect(brand.handle).toBe('@anshul_rathaur47');
    expect(brand.colors.length).toBeGreaterThan(3);
    for (const c of [...brand.colors, ...brand.news.colors]) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/i);
    expect(fs.existsSync(abs(brand.news.logo))).toBe(true);
    for (const fam of [brand.fonts.devanagari, brand.fonts.caption, brand.fonts.ui, brand.fonts.handle, ...brand.fonts.devanagariAlt]) {
      expect(fontFamilies()).toContain(fam);
    }
  });
  it('skills', async () => {
    const idx = await skillsIndex();
    expect(idx.length).toBeGreaterThanOrEqual(150);
    const names = idx.map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    for (const s of idx) {
      expect(s.license).toBeTruthy();
      if (s.docFile) {
        expect(s.license).toMatch(/^(MIT|Apache-2\.0|BSD|ISC|CC0-1\.0|CC-BY-4\.0|own)$/);
        expect(fs.existsSync(abs(`skills/${s.docFile}`))).toBe(true);
        expect(bytes(`skills/${s.docFile}`)).toBeLessThanOrEqual(12 * 1024);
      } else {
        expect(s.license).not.toMatch(/^(MIT|Apache-2\.0|CC0-1\.0)$/);
      }
    }
    const docs = fs.readdirSync(abs('skills/docs'));
    expect(docs.length).toBe(idx.filter((s) => s.docFile).length);
    const lyric = idx.find((s) => s.name === 'lyric-video')!;
    expect(lyric.category).toBe('caption-style');
    expect(lyric.appFeature).toBeTruthy();
    const txt = await skillIndexText();
    expect(txt.trimEnd().split('\n').length).toBe(idx.length);
    expect(txt.split('\n')[0]).toMatch(/^[\w-]+ \| .+ \| .+$/);
  });
  it('models catalog', () => {
    for (const m of modelsCatalog) {
      expect(m.url).toMatch(/^https:\/\/(storage\.googleapis\.com\/mediapipe-models|github\.com\/k2-fsa\/sherpa-onnx)\//);
      expect(m.bytes).toBeGreaterThan(0);
      expect(m.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    const omni = modelRef('omnilingual_asr_300m_int8');
    expect(omni.bundled).toBe(false);
    expect(omni.bytes).toBe(292571207);
    for (const id of ['blaze_face_short_range', 'selfie_segmenter', 'selfie_segmenter_landscape', 'pose_landmarker_lite', 'face_landmarker', 'silero_vad']) {
      expect(modelRef(id).bundled).toBe(true);
    }
    expect(bundledModels().every((m) => m.set === 'core')).toBe(true);
  });
  it('top-level manifest and credits exist', () => {
    expect(fs.existsSync(abs('manifest.json'))).toBe(true);
    expect(fs.existsSync(abs('CREDITS.md'))).toBe(true);
  });
});

describe('budgets', () => {
  it('fonts <= 6 MB, sfx < 3 MB, music < 1.5 MB', () => {
    const fontBytes = fonts.reduce((s, f) => s + bytes(f.file), 0);
    const sfxBytes = sfx.reduce((s, x) => s + bytes(x.file), 0);
    const musicBytes = music.reduce((s, x) => s + bytes(x.file), 0);
    expect(fontBytes).toBeLessThanOrEqual(BUDGETS.fontsBytes);
    expect(sfxBytes).toBeLessThan(BUDGETS.sfxBytes);
    expect(musicBytes).toBeLessThan(BUDGETS.musicBytes);
  });
});

describe('fonts', () => {
  it('has every family and weight the presets use', () => {
    const fams = fontFamilies();
    for (const f of ['Noto Sans Devanagari', 'Noto Serif Devanagari', 'Mukta', 'Baloo 2', 'Rozha One', 'Kalam', 'Inter', 'Inter Tight',
      'Montserrat', 'Poppins', 'Anton', 'Archivo Black', 'Lilita One', 'Bangers', 'Fredoka', 'Lexend', 'JetBrains Mono', 'Instrument Serif',
      'Fraunces', 'Cormorant Garamond', 'IBM Plex Sans', 'IBM Plex Mono', 'Roboto Condensed', 'Bebas Neue', 'Gochi Hand', 'Permanent Marker',
      'DM Sans', 'Space Grotesk', 'Unbounded', 'Orbitron', 'Rubik Mono One', 'Nunito', 'Archivo']) expect(fams).toContain(f);
    expect(hasFont('Poppins', 900)).toBe(true);
    expect(hasFont('Montserrat', 900)).toBe(true);
    expect(hasFont('Montserrat', 700)).toBe(true);
    expect(hasFont('Noto Sans Devanagari', 800)).toBe(true);
    expect(hasFont('Instrument Serif', 400, 'italic')).toBe(true);
    expect(hasFont('Poppins', 300)).toBe(false);
    expect(fonts.some((f) => f.family === 'Noto Sans Devanagari' && f.subsets.includes('devanagari'))).toBe(true);
  });
  it('fontFaces / fontFaceCss resolve to real files', () => {
    const faces = fontFaces(['Inter']);
    expect(faces.length).toBeGreaterThan(0);
    for (const f of faces) expect(fs.existsSync(fileURLToPath(f.url))).toBe(true);
    const css = fontFaceCss(['Poppins']);
    expect(css).toContain('font-family:"Poppins"');
    expect(css).toContain('font-weight:900');
    expect(css).toContain('unicode-range:');
  });
  it('createFontLoader loads faces through the FontFace API', async () => {
    const added: unknown[] = [];
    const g = globalThis as Record<string, unknown>;
    const prev = g.FontFace;
    g.FontFace = class { constructor(public family: string, public src: string, public desc: Record<string, string>) {} load() { return Promise.resolve(this); } };
    try {
      const loader = createFontLoader({ add: (f) => added.push(f) });
      expect(loader.isLoaded('Poppins')).toBe(false);
      await loader.ensure('Poppins', 900);
      expect(loader.isLoaded('Poppins')).toBe(true);
      expect(added.length).toBe(2); // latin + devanagari subsets of weight 900
      await expect(loader.ensure('Comic Sans', 400)).rejects.toThrow(/not bundled/);
    } finally {
      g.FontFace = prev;
    }
  });
});

describe('sfx search', () => {
  it("'whoosh' finds at least 3", () => {
    const r = searchSfx('whoosh');
    expect(r.length).toBeGreaterThanOrEqual(3);
    expect(r.slice(0, 3).every((s) => s.id.includes('whoosh') || s.tags.includes('whoosh'))).toBe(true);
  });
  it("'dhamaka' finds boom first", () => {
    expect(searchSfx('dhamaka')[0].id).toBe('boom');
    expect(searchSfx('धमाका')[0].id).toBe('boom');
  });
  it('hinglish words', () => {
    expect(searchSfx('baarish')[0].id).toBe('rain-loop');
    expect(searchSfx('dil ki dhadkan')[0].id).toBe('heartbeat');
    expect(searchSfx('kaanch')[0].id).toMatch(/glass/);
    expect(searchSfx('footstep grass').every((s, i) => i > 4 || s.id.startsWith('footstep-grass'))).toBe(true);
    expect(searchSfx('click', { category: 'ui' }).every((s) => s.category === 'ui')).toBe(true);
    expect(searchSfx('')).toEqual([]);
    expect(searchSfx('zzzqqq')).toEqual([]);
  });
  it('is deterministic', () => {
    expect(searchSfxScored('whoosh fast')).toEqual(searchSfxScored('whoosh fast'));
    expect(searchSfx('whoosh fast')[0].id).toBe('whoosh-fast');
  });
  it('every transition SFX id exists', () => {
    for (const id of TRANSITION_SFX_IDS) expect(sfxById(id), id).toBeDefined();
    expect(sfxById('rain-loop')!.loop).toBe(true);
  });
});

describe('urls and music', () => {
  it('assetUrl resolves relative to the module, or to a set base', () => {
    expect(fs.existsSync(fileURLToPath(sfxUrl('boom')))).toBe(true);
    expect(fs.existsSync(fileURLToPath(assetUrl('music/sad-piano.ogg')))).toBe(true);
    expect(fs.existsSync(fileURLToPath(assetUrl('models.catalog.json')))).toBe(true);
    setAssetBase('/s47-assets');
    try {
      expect(assetUrl('sfx/boom.ogg')).toBe('/s47-assets/sfx/boom.ogg');
      expect(skillDocUrl({ docFile: 'docs/lyric-video.md' })).toBe('/s47-assets/skills/docs/lyric-video.md');
    } finally {
      setAssetBase(null);
    }
    expect(skillDocUrl({})).toBeNull();
    expect(fs.existsSync(fileURLToPath(skillDocUrl({ docFile: 'docs/lyric-video.md' })!))).toBe(true);
    expect(() => assetUrl('package.json')).toThrow();
    expect(() => sfxUrl('nope')).toThrow();
  });
  it('musicBeds filters', () => {
    expect(musicBeds().length).toBe(3);
    expect(musicBeds({ mood: 'masti' }).map((m) => m.id)).toEqual(['masti-upbeat']);
    expect(musicBeds({ maxBpm: 80 }).map((m) => m.id)).toEqual(['sad-piano']);
  });
  it('registerAll is side-effect free', () => {
    const reg = createRegistries();
    registerAll(reg);
    expect(reg.templates.list()).toEqual([]);
  });
});

const SKILL_SOURCES = [path.join(os.homedir(), '.claude/workspace/.claude/skills'), path.join(os.homedir(), '.claude/skills')];
describe.skipIf(!fs.existsSync(SKILL_SOURCES[0]))('skill index builder', () => {
  it('skill-index.txt is byte-identical across two builds', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's47-skills-'));
    try {
      const run = (out: string) => execFileSync('node', [path.join(ROOT, 'tools/build-skill-index.mjs'), '--out', out], { encoding: 'utf8' });
      run(path.join(tmp, 'a'));
      run(path.join(tmp, 'b'));
      const a = fs.readFileSync(path.join(tmp, 'a/skill-index.txt'));
      const b = fs.readFileSync(path.join(tmp, 'b/skill-index.txt'));
      expect(a.equals(b)).toBe(true);
      expect(fs.readFileSync(path.join(tmp, 'a/skills-index.json')).equals(fs.readFileSync(path.join(tmp, 'b/skills-index.json')))).toBe(true);
      // The committed copy matches a fresh build from the same sources.
      expect(a.equals(fs.readFileSync(abs('skills/skill-index.txt')))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
