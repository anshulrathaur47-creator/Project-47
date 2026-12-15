#!/usr/bin/env node
// Build helper: copies the OFL fonts Studio47 bundles from npm @fontsource packages
// into packages/assets/fonts/ and writes fonts.json + OFL-LICENSES.md.
//
//   node tools/fetch-fonts.mjs [--cache <dir>]
//
// Each package is fetched with `npm pack <pkg>@<exact version>` into a cache dir outside
// the repo (default /home/user/s47-cache/fontpack), unpacked there, and only the needed
// woff2 files (latin + devanagari subsets) are copied. Versions are pinned below so the
// output is reproducible. Variable fonts (wght axis) are preferred where fontsource has them.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'packages/assets/fonts');
const argCache = process.argv.indexOf('--cache');
const CACHE = argCache > 0 ? process.argv[argCache + 1] : '/home/user/s47-cache/fontpack';

// [family, npm id, version, variable?, weights (static only), styles]
const SPEC = [
  ['Noto Sans Devanagari', 'noto-sans-devanagari', '5.3.2', true],
  ['Noto Serif Devanagari', 'noto-serif-devanagari', '5.3.1', true],
  ['Mukta', 'mukta', '5.3.1', false, [400, 600, 800]],
  ['Baloo 2', 'baloo-2', '5.3.1', true],
  ['Rozha One', 'rozha-one', '5.3.1', false, [400]],
  ['Kalam', 'kalam', '5.3.1', false, [400, 700]],
  ['Inter', 'inter', '5.3.2', true],
  ['Inter Tight', 'inter-tight', '5.3.1', true],
  ['Montserrat', 'montserrat', '5.3.1', true],
  ['Poppins', 'poppins', '5.3.1', false, [600, 800, 900]],
  ['Anton', 'anton', '5.3.1', false, [400]],
  ['Archivo Black', 'archivo-black', '5.3.1', false, [400]],
  ['Lilita One', 'lilita-one', '5.3.1', false, [400]],
  ['Bangers', 'bangers', '5.3.1', false, [400]],
  ['Fredoka', 'fredoka', '5.3.1', true],
  ['Lexend', 'lexend', '5.3.1', true],
  ['JetBrains Mono', 'jetbrains-mono', '5.3.1', true],
  ['Instrument Serif', 'instrument-serif', '5.3.1', false, [400], ['normal', 'italic']],
  ['Fraunces', 'fraunces', '5.3.2', true],
  ['Cormorant Garamond', 'cormorant-garamond', '5.3.1', true],
  ['IBM Plex Sans', 'ibm-plex-sans', '5.3.1', true],
  ['IBM Plex Mono', 'ibm-plex-mono', '5.3.2', false, [400, 700]],
  ['Roboto Condensed', 'roboto-condensed', '5.3.1', true],
  ['Bebas Neue', 'bebas-neue', '5.3.1', false, [400]],
  ['Gochi Hand', 'gochi-hand', '5.3.1', false, [400]],
  ['Permanent Marker', 'permanent-marker', '5.3.1', false, [400]],
  ['DM Sans', 'dm-sans', '5.3.1', true],
  ['Space Grotesk', 'space-grotesk', '5.3.1', true],
  ['Unbounded', 'unbounded', '5.3.1', true],
  ['Orbitron', 'orbitron', '5.3.1', true],
  ['Rubik Mono One', 'rubik-mono-one', '5.3.1', false, [400]],
  ['Nunito', 'nunito', '5.3.1', true],
  ['Archivo', 'archivo', '5.3.1', true],
];
const SUBSETS = ['latin', 'devanagari'];

function unpack(pkg, version) {
  const dir = path.join(CACHE, `${pkg.replace(/[@/]/g, '_')}-${version}`);
  if (fs.existsSync(path.join(dir, 'package/package.json'))) return path.join(dir, 'package');
  fs.mkdirSync(dir, { recursive: true });
  const out = execFileSync('npm', ['pack', `${pkg}@${version}`, '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim().split('\n').pop();
  execFileSync('tar', ['xzf', path.join(dir, out), '-C', dir]);
  return path.join(dir, 'package');
}

// Parse @font-face blocks from the package's CSS files: file -> {weight, style, unicodeRange}
function faces(pkgDir) {
  const map = new Map();
  for (const f of fs.readdirSync(pkgDir).filter((n) => n.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(pkgDir, f), 'utf8');
    for (const block of css.split('@font-face').slice(1)) {
      const url = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block);
      if (!url) continue;
      const w = /font-weight:\s*([^;]+);/.exec(block);
      const s = /font-style:\s*([^;]+);/.exec(block);
      const u = /unicode-range:\s*([^;]+);/.exec(block);
      const prev = map.get(url[1]);
      // Subset-only CSS files (latin.css ...) omit unicode-range; keep the fullest description.
      if (!prev || (!prev.unicodeRange && u)) map.set(url[1], { weight: w?.[1].trim(), style: s?.[1].trim(), unicodeRange: u?.[1].trim() });
    }
  }
  return map;
}

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.woff2')) fs.rmSync(path.join(OUT, f));

const entries = [];
const licenses = new Map();
for (const [family, id, version, variable, weights = [], styles = ['normal']] of SPEC) {
  const pkg = variable ? `@fontsource-variable/${id}` : `@fontsource/${id}`;
  const dir = unpack(pkg, version);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const css = faces(dir);
  const license = meta.license || 'OFL-1.1';
  const licText = fs.existsSync(path.join(dir, 'LICENSE')) ? fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8') : '';
  licenses.set(family, { pkg: `${pkg}@${version}`, license, text: licText });
  const variants = variable ? styles.map((st) => ['wght', st]) : weights.flatMap((w) => styles.map((st) => [String(w), st]));
  for (const [w, st] of variants) {
    for (const sub of SUBSETS) {
      const file = `${id}-${sub}-${w}-${st}.woff2`;
      const src = path.join(dir, 'files', file);
      if (!fs.existsSync(src)) continue;
      fs.copyFileSync(src, path.join(OUT, file));
      const face = css.get(file) || {};
      const weight = variable ? (face.weight || '100 900') : Number(w);
      entries.push({
        family, weight, style: st, file: `fonts/${file}`, subsets: [sub], license,
        variable: variable || undefined, unicodeRange: face.unicodeRange, bytes: fs.statSync(src).size,
        source: `npm:${pkg}@${version}`,
      });
    }
  }
  if (!entries.some((e) => e.family === family)) throw new Error(`no files copied for ${family}`);
}
entries.sort((a, b) => (a.family + a.file < b.family + b.file ? -1 : 1));
fs.writeFileSync(path.join(OUT, 'fonts.json'), JSON.stringify(entries, null, 2) + '\n');

const nonOfl = [...licenses].filter(([, l]) => l.license !== 'OFL-1.1').map(([f, l]) => `${f} (${l.license})`);
let md = '# Bundled fonts: licences\n\nThe fonts are taken from the npm [@fontsource](https://fontsource.org) packages listed below. They are under the SIL Open Font License 1.1 (OFL-1.1)' +
  (nonOfl.length ? `, except ${nonOfl.join(', ')}` : '') + '. Both licences allow bundling and redistribution. Only the latin and devanagari woff2 subsets are bundled.\n\n| Family | Package | Licence |\n|---|---|---|\n';
for (const [family, l] of licenses) md += `| ${family} | \`${l.pkg}\` | ${l.license} |\n`;
md += '\n## Licence texts\n';
for (const [family, l] of licenses) md += `\n### ${family}\n\n\`\`\`\n${l.text.trim()}\n\`\`\`\n`;
fs.writeFileSync(path.join(OUT, 'OFL-LICENSES.md'), md);

const total = entries.reduce((s, e) => s + e.bytes, 0);
console.log(`fonts: ${entries.length} files, ${(total / 1048576).toFixed(2)} MB, ${licenses.size} families`);
