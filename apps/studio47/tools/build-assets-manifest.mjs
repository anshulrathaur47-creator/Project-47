#!/usr/bin/env node
// Writes packages/assets/manifest.json: a summary of every bundled asset folder (counts, bytes,
// and the per-folder manifest files). Run after fetch-fonts / build-audio / build-skill-index.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/assets');
const rd = (p) => JSON.parse(fs.readFileSync(path.join(PKG, p), 'utf8'));
const size = (rel) => fs.statSync(path.join(PKG, rel)).size;
const dirBytes = (d) => fs.readdirSync(path.join(PKG, d), { withFileTypes: true })
  .reduce((s, e) => s + (e.isDirectory() ? dirBytes(path.join(d, e.name)) : size(path.join(d, e.name))), 0);

const fonts = rd('fonts/fonts.json');
const sfx = rd('sfx/manifest.json');
const music = rd('music/manifest.json');
const skills = rd('skills/skills-index.json');
const models = rd('models.catalog.json');
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
const out = {
  fonts: { manifest: 'fonts/fonts.json', families: new Set(fonts.map((f) => f.family)).size, files: fonts.length, bytes: sum(fonts, (f) => size(f.file)), licenses: 'fonts/OFL-LICENSES.md' },
  sfx: { manifest: 'sfx/manifest.json', files: sfx.length, bytes: sum(sfx, (s) => size(s.file)), seconds: Math.round(sum(sfx, (s) => s.duration) * 10) / 10, license: 'CC0' },
  music: { manifest: 'music/manifest.json', files: music.length, bytes: sum(music, (m) => size(m.file)), license: 'CC0' },
  brand: { manifest: 'brand/brand.json', bytes: dirBytes('brand') },
  skills: { index: 'skills/skills-index.json', text: 'skills/skill-index.txt', skills: skills.length, docs: skills.filter((s) => s.docFile).length, bytes: dirBytes('skills'), licenses: 'skills/LICENSES.md' },
  models: { catalog: 'models.catalog.json', entries: models.length, bundledBytes: sum(models.filter((m) => m.bundled), (m) => m.bytes) },
};
fs.writeFileSync(path.join(PKG, 'manifest.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out));
