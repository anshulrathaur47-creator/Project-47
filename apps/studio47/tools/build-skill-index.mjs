#!/usr/bin/env node
// Build helper: scans the user's Claude skills and writes the Studio47 skill index.
//
//   node tools/build-skill-index.mjs [--skills <dir>]... [--out <dir>] [--catalog <file>]
//
// Defaults:
//   --skills ~/.claude/workspace/.claude/skills  (primary set, symlinks followed)
//   --skills ~/.claude/skills                    (entries not already in the primary set)
//   --out    packages/assets/skills
//   --catalog docs/research/catalog.json         (category / app_feature / priority merged by name)
//
// Writes (all deterministic, byte-identical for the same inputs):
//   skills-index.json  [{name, description, tags, category, appFeature, license, source, docFile?, ...}] sorted by name
//   skill-index.txt    one line per skill: `name | description | tags` (frozen cached system block for Claude)
//   docs/<name>.md     SKILL.md body (frontmatter stripped, capped at 12 KB) only when the licence allows
//                      redistribution (MIT / Apache / BSD / ISC / CC0 / CC-BY, or the user's own skills)
//   LICENSES.md        licence + copyright notice of every source whose docs are bundled
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = os.homedir();
const argv = process.argv.slice(2);
const multi = (flag) => argv.flatMap((a, i) => (a === flag ? [argv[i + 1]] : []));
const single = (flag, def) => multi(flag)[0] ?? def;

const SKILL_DIRS = multi('--skills').length ? multi('--skills') : [path.join(HOME, '.claude/workspace/.claude/skills'), path.join(HOME, '.claude/skills')];
const OUT = path.resolve(single('--out', path.join(ROOT, 'packages/assets/skills')));
const CATALOG = single('--catalog', path.join(ROOT, 'docs/research/catalog.json'));
const DOC_CAP = 12 * 1024;
const TXT_DESC_CAP = 240;

// Skills written by the user themselves (INDEX.md "our own"): bundled with licence "own".
const OWN = new Set(['openmontage', 'pro-editor', 'spotify-lyric-reel', 'story-3d-reel', 'style-ui-explainer', 'watch']);

// ---------- minimal YAML frontmatter reader (top-level scalar keys only) ----------
function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const lines = m[1].split(/\r?\n/);
  const meta = {};
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    const [, key, rawVal] = kv;
    let val = rawVal.trim();
    const cont = [];
    while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) cont.push(lines[++i]);
    if (/^[>|][+-]?$/.test(val)) {
      const folded = val[0] === '>';
      const ind = Math.min(...cont.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
      const body = cont.map((l) => l.slice(ind));
      val = folded ? body.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ') : body.join('\n');
    } else if (val.startsWith('"')) {
      const joined = [val, ...cont.map((l) => l.trim())].join(' ');
      try { val = JSON.parse(joined); } catch { val = joined.replace(/^"|"$/g, ''); }
    } else if (val.startsWith("'")) {
      val = [val, ...cont.map((l) => l.trim())].join(' ').replace(/^'|'$/g, '').replace(/''/g, "'");
    } else if (val === '') {
      continue; // nested map / list: ignored
    } else {
      val = [val, ...cont.map((l) => l.trim())].join(' ');
    }
    meta[key] = String(val).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

// ---------- licence detection ----------
function classify(text) {
  const t = text.slice(0, 4000);
  if (/Attribution-NonCommercial|CC[- ]BY[- ]NC/i.test(t)) return 'CC-BY-NC';
  if (/GNU AFFERO/i.test(t)) return 'AGPL-3.0';
  if (/GNU GENERAL PUBLIC/i.test(t)) return 'GPL';
  if (/OpenRAIL/i.test(t)) return 'OpenRAIL';
  if (/^\s*MIT License|Permission is hereby granted, free of charge/im.test(t)) return 'MIT';
  if (/Apache License/i.test(t)) return 'Apache-2.0';
  if (/CC0|Creative Commons Zero|Public Domain Dedication/i.test(t)) return 'CC0-1.0';
  if (/Attribution 4\.0|CC[- ]BY/i.test(t)) return 'CC-BY-4.0';
  if (/Redistribution and use in source and binary forms/i.test(t)) return 'BSD';
  if (/Permission to use, copy, modify, and\/or distribute/i.test(t)) return 'ISC';
  return 'unknown';
}
const normLicense = (s) => {
  const v = s.trim();
  if (/^mit$/i.test(v)) return 'MIT';
  if (/apache/i.test(v)) return 'Apache-2.0';
  if (/cc0/i.test(v)) return 'CC0-1.0';
  if (/nc/i.test(v) && /cc/i.test(v)) return 'CC-BY-NC';
  if (/cc[- ]?by/i.test(v)) return 'CC-BY-4.0';
  if (/bsd/i.test(v)) return 'BSD';
  if (/isc/i.test(v)) return 'ISC';
  return v;
};
const REDISTRIBUTABLE = /^(MIT|Apache-2\.0|BSD|ISC|CC0-1\.0|CC-BY-4\.0|own)$/;

function findLicenseFile(real) {
  // Walk up only inside tools/external/<repo>; otherwise check the skill dir itself.
  const m = /^(.*\/tools\/external\/[^/]+)(\/.*)?$/.exec(real);
  const stop = m ? m[1] : real;
  for (let d = real; ; d = path.dirname(d)) {
    for (const f of fs.readdirSync(d).sort()) if (/^(licen[cs]e|copying)(\.(md|txt))?$/i.test(f)) return path.join(d, f);
    if (d === stop || d === path.dirname(d)) return null;
  }
}

function sourceOf(real) {
  const m = /\/tools\/external\/([^/]+)/.exec(real);
  if (m) {
    const repo = m[1];
    const u = repo.indexOf('_');
    return u > 0 ? `github:${repo.slice(0, u)}/${repo.slice(u + 1)}` : `vendored:${repo}`;
  }
  if (/\/\.agents\/skills\//.test(real)) return 'copy:.agents/skills';
  return 'workspace:skills';
}

// ---------- category + tags ----------
function inferCategory(name, desc) {
  if (/^(blender-|three-d-)|3d|cinematograph/.test(name)) return '3d/animation';
  if (/^yt-/.test(name)) return 'growth/youtube';
  if (/^ffmpeg-transitions/.test(name)) return 'transition';
  if (/^ffmpeg-color/.test(name)) return 'color-grade';
  if (/^ffmpeg-glitch/.test(name)) return 'effects';
  if (/^(captions|lower-thirds)$/.test(name)) return 'caption-style';
  if (/sound|music|real-music/.test(name)) return 'audio';
  if (/^(remotion-|hyperframes)|javascript-animation|p5-/.test(name)) return 'engine';
  if (/^(motion-|animated-|chart-|animation-)/.test(name)) return 'motion-graphics';
  if (/object-separation/.test(name)) return 'ai-analysis';
  if (/^(session-start-hook|pro-editor|brand-intake|model-showdown|prod-by-claude|reference-to-motion)$/.test(name)) return 'meta/docs';
  if (/reel-export/.test(name)) return 'workflow/pipeline';
  if (/caption|subtitle/i.test(desc) && /style/i.test(desc)) return 'caption-style';
  return 'template/format';
}

const TAG_RULES = [
  ['3d', /\b3d\b|three\.?js|blender|r3f/i], ['blender', /blender/i], ['remotion', /remotion/i], ['hyperframes', /hyperframes/i],
  ['captions', /caption|subtitle|srt\b/i], ['lyrics', /lyric/i], ['music', /\bmusic|song|beat\b|\bmv\b/i], ['sfx', /sound effect|\bsfx\b|sound design|foley/i],
  ['transitions', /transition|whip|wipe/i], ['color', /colou?r grad|\blut\b|grade/i], ['talking-head', /talking[- ]head|speaker|to-camera/i],
  ['b-roll', /b-roll|broll/i], ['animation', /animat/i], ['motion-graphics', /motion graphic|kinetic|infographic|lower third/i],
  ['explainer', /explainer/i], ['news', /\bnews\b/i], ['youtube', /youtube/i], ['shorts', /short|reel|tiktok|vertical|9:16/i],
  ['podcast', /podcast/i], ['wedding', /wedding|shaadi/i], ['hindi', /hindi|devanagari|hinglish/i], ['story', /story|narrat/i],
  ['ad', /\b[Aa]ds?\b|UGC|ugc|advert/], ['product', /product|saas|launch/i], ['chart', /chart|graph|data/i], ['map', /\bmaps?\b|route/i],
  ['character', /character|rig|pose/i], ['voiceover', /voice ?over|\bvo\b|tts|narration/i], ['transcribe', /transcri|whisper|word timing/i],
  ['matte', /matte|cutout|segment|behind the|separat/i], ['retention', /retention|hook/i], ['thumbnail', /thumbnail/i], ['seo', /\bseo\b|youtube (title|description|tags)|keywords/i],
  ['travel', /travel/i], ['fitness', /fitness|workout/i], ['food', /recipe|food/i], ['kids', /kids|children/i], ['devotional', /devotional|bhajan/i],
  ['painted', /watercolou?r|paint/i], ['retro', /vhs|y2k|retro|ps1|n64/i], ['minimal', /minimal/i], ['typography', /typograph|type\b|kinetic text/i],
];
const STOP = new Set(['and', 'the', 'for', 'with', 'pro', 'kit', 'video', 'skill', 'skills', 'style', 'com', 'ai']);
function tagsFor(name, desc, category) {
  const out = [];
  const add = (t) => { if (t && !out.includes(t)) out.push(t); };
  add(category.split('/')[0]);
  const hay = `${name} ${desc}`;
  for (const [tag, re] of TAG_RULES) if (re.test(hay)) add(tag);
  for (const w of name.split('-')) if (w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)) add(w);
  return out.slice(0, 10);
}

// ---------- scan ----------
const catalog = new Map();
if (fs.existsSync(CATALOG)) for (const c of JSON.parse(fs.readFileSync(CATALOG, 'utf8'))) catalog.set(c.name, c);

const seen = new Map();
for (const dir of SKILL_DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.startsWith('.') || seen.has(name)) continue;
    let real;
    try { real = fs.realpathSync(path.join(dir, name)); } catch { continue; }
    if (!fs.statSync(real).isDirectory() || !fs.existsSync(path.join(real, 'SKILL.md'))) continue;
    seen.set(name, real);
  }
}
if (seen.size === 0) throw new Error(`no skills found in ${SKILL_DIRS.join(', ')}`);

const oneLine = (s) => s.replace(/\s+/g, ' ').trim();
const skills = [];
const sources = new Map(); // licence file -> {source, license}
for (const name of [...seen.keys()].sort()) {
  const real = seen.get(name);
  const { meta, body } = frontmatter(fs.readFileSync(path.join(real, 'SKILL.md'), 'utf8'));
  const description = oneLine(meta.description || body.split('\n').find((l) => l.trim() && !l.startsWith('#')) || name);
  const source = sourceOf(real);
  const licFile = findLicenseFile(real);
  let license = meta.license ? normLicense(meta.license) : licFile ? classify(fs.readFileSync(licFile, 'utf8')) : 'unknown';
  if (license === 'unknown' && OWN.has(name)) license = 'own';
  const cat = catalog.get(name);
  const category = cat?.category ?? inferCategory(name, description);
  const entry = {
    name,
    description,
    tags: tagsFor(name, description, category),
    category,
    appFeature: cat?.app_feature ?? null,
    license,
    source,
  };
  if (meta.name && meta.name !== name) entry.alias = meta.name;
  if (cat) { entry.priority = cat.priority; entry.offlineOk = cat.offline_ok; }
  if (REDISTRIBUTABLE.test(license)) {
    let doc = body.replace(/^\s+/, '');
    if (Buffer.byteLength(doc) > DOC_CAP) {
      // The note counts toward the cap, so every bundled doc is <= 12 KB in total.
      const note = `\n\n> [Truncated by Studio47 at 12 KB. The full skill is in ${source}.]\n`;
      const room = DOC_CAP - Buffer.byteLength(note);
      let cut = new TextDecoder('utf-8', { fatal: false }).decode(Buffer.from(doc).subarray(0, room)).replace(/\uFFFD+$/, '');
      while (Buffer.byteLength(cut) > room) cut = cut.slice(0, -1);
      const nl = cut.lastIndexOf('\n');
      if (nl > room * 0.8) cut = cut.slice(0, nl);
      doc = `${cut.trimEnd()}${note}`;
    }
    entry.docFile = `docs/${name}.md`;
    entry._doc = doc;
    if (licFile && license !== 'own') sources.set(licFile, { source, license });
  }
  skills.push(entry);
}

// ---------- write ----------
fs.mkdirSync(path.join(OUT, 'docs'), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, 'docs'))) fs.rmSync(path.join(OUT, 'docs', f));
for (const s of skills) if (s._doc) fs.writeFileSync(path.join(OUT, s.docFile), s._doc);
const json = skills.map(({ _doc, ...rest }) => rest);
fs.writeFileSync(path.join(OUT, 'skills-index.json'), JSON.stringify(json, null, 1) + '\n');

const cap = (s) => (s.length > TXT_DESC_CAP ? s.slice(0, TXT_DESC_CAP - 1).trimEnd() + '…' : s);
const txt = json.map((s) => `${s.name} | ${cap(s.description.replace(/\|/g, '/'))} | ${s.tags.join(', ')}`).join('\n') + '\n';
fs.writeFileSync(path.join(OUT, 'skill-index.txt'), txt);

let lic = '# Skill docs: licences\n\nThe `docs/*.md` files are SKILL.md bodies from the repos below, bundled under their licences. Skills marked `own` were written by the Studio47 user. Skills with other or unknown licences are indexed by description only.\n';
const bySource = [...sources.entries()].sort((a, b) => (a[1].source < b[1].source ? -1 : a[1].source > b[1].source ? 1 : a[0] < b[0] ? -1 : 1));
const done = new Set();
for (const [file, { source, license }] of bySource) {
  const text = fs.readFileSync(file, 'utf8').trim();
  const key = `${source}\n${text}`;
  if (done.has(key)) continue;
  done.add(key);
  lic += `\n## ${source} (${license})\n\n\`\`\`\n${license === 'Apache-2.0' ? text.split('\n').slice(0, 3).join('\n') + '\n... (full text: https://www.apache.org/licenses/LICENSE-2.0)' : text}\n\`\`\`\n`;
}
fs.writeFileSync(path.join(OUT, 'LICENSES.md'), lic);

const counts = {};
for (const s of json) counts[s.license] = (counts[s.license] || 0) + 1;
console.log(`skills: ${json.length} indexed, ${json.filter((s) => s.docFile).length} docs, licences ${JSON.stringify(counts)}`);
