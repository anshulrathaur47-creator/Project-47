#!/usr/bin/env node
// Build helper: re-encodes the user's CC0 SFX library and generated music beds to Opus
// and writes packages/assets/sfx/manifest.json + packages/assets/music/manifest.json.
//
//   node tools/build-audio.mjs [--src <workspace root>]
//
// Source (default ~/.claude/workspace):
//   assets/sfx/generated/*.wav     code-made SFX (tools/make_sfx.py), CC0
//   assets/sfx/kenney/impact/*.ogg Kenney "Impact Sounds", CC0
//   assets/sfx/kenney/interface/*.ogg Kenney "Interface Sounds", CC0
//   assets/music/generated/*.mp3   code-made beds, CC0
// SFX: mono 48 kHz Opus 28 kbps, leading/trailing silence trimmed (not for loops).
// Music: stereo 48 kHz Opus 64 kbps.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ai = process.argv.indexOf('--src');
const SRC = ai > 0 ? process.argv[ai + 1] : path.join(os.homedir(), '.claude/workspace');
const SFX_OUT = path.join(ROOT, 'packages/assets/sfx');
const MUSIC_OUT = path.join(ROOT, 'packages/assets/music');

// Stable ids for the code-made SFX. key = source file stem.
const GENERATED = {
  'whip-pan': { id: 'whip-pan', category: 'transition', tags: ['whip', 'pan', 'whoosh', 'fast', 'swish', 'jhatka', 'transition'] },
  'whoosh-deep': { id: 'whoosh-deep', category: 'transition', tags: ['whoosh', 'deep', 'bass', 'zoom', 'swoosh', 'hawa', 'transition'] },
  'whoosh-fast': { id: 'whoosh-fast', category: 'transition', tags: ['whoosh', 'fast', 'quick', 'swish', 'swoosh', 'tez', 'hawa', 'transition'] },
  'whoosh-soft': { id: 'whoosh-soft', category: 'transition', tags: ['whoosh', 'soft', 'gentle', 'swipe', 'swoosh', 'halka', 'hawa', 'transition'] },
  'swoosh-reverse': { id: 'swoosh-reverse', category: 'transition', tags: ['swoosh', 'reverse', 'whoosh', 'suck', 'ulta', 'light-leak', 'transition'] },
  'boom-hit': { id: 'boom', category: 'impact', tags: ['boom', 'hit', 'impact', 'bass', 'drop', 'blast', 'dhamaka', 'dhamaaka', 'dhoom', 'dhishoom', 'dhad'] },
  'punch-hit': { id: 'punch-hit', category: 'impact', tags: ['punch', 'hit', 'impact', 'fight', 'maar', 'mukka', 'ghoonsa', 'dhishoom'] },
  'camera-shutter': { id: 'camera-shutter', category: 'transition', tags: ['camera', 'shutter', 'photo', 'snap', 'click', 'tasveer', 'iris'] },
  sparkle: { id: 'sparkle', category: 'accent', tags: ['sparkle', 'magic', 'twinkle', 'shine', 'glitter', 'chamak', 'jadoo', 'chamatkar'] },
  pop: { id: 'pop', category: 'accent', tags: ['pop', 'bubble', 'pop-in', 'flash', 'tap', 'phat', 'sticker'] },
  glitch: { id: 'glitch', category: 'transition', tags: ['glitch', 'digital', 'error', 'static', 'tech', 'kharab', 'gadbad'] },
  ding: { id: 'ding', category: 'accent', tags: ['ding', 'bell', 'notification', 'correct', 'ghanti', 'sahi', 'tring'] },
  riser: { id: 'riser', category: 'riser', tags: ['riser', 'build', 'buildup', 'tension', 'rise', 'suspense', 'upar', 'chadhna'] },
  downlifter: { id: 'downlifter', category: 'riser', tags: ['downlifter', 'drop', 'fall', 'down', 'release', 'neeche', 'girna'] },
  heartbeat: { id: 'heartbeat', category: 'emotion', tags: ['heartbeat', 'heart', 'pulse', 'tension', 'dil', 'dhadkan', 'dhak-dhak'] },
  'heart-break': { id: 'heart-break', category: 'emotion', tags: ['heart', 'break', 'heartbreak', 'sad', 'crack', 'dil', 'toota', 'dard', 'dukh'] },
  typing: { id: 'typing', category: 'ui', tags: ['typing', 'keyboard', 'type', 'keys', 'computer', 'likhna', 'terminal'] },
  click: { id: 'key-click', category: 'ui', tags: ['click', 'key', 'keyboard', 'tick', 'tap', 'button', 'terminal', 'khatak'] },
  'rain-loop': { id: 'rain-loop', category: 'ambience', loop: true, tags: ['rain', 'loop', 'ambience', 'weather', 'storm', 'baarish', 'barish', 'paani', 'mausam'] },
  'wind-loop': { id: 'wind-loop', category: 'ambience', loop: true, tags: ['wind', 'loop', 'ambience', 'air', 'storm', 'hawa', 'aandhi', 'toofan'] },
};

// Tags for Kenney file-name words (english + hinglish).
const WORD_TAGS = {
  impact: ['impact', 'hit', 'takkar'], footstep: ['footstep', 'step', 'walk', 'kadam', 'chalna', 'pair'],
  glass: ['glass', 'shatter', 'kaanch', 'toota'], metal: ['metal', 'clang', 'loha'], wood: ['wood', 'knock', 'lakdi', 'thak'],
  plank: ['wood', 'plank', 'lakdi', 'thak'], plate: ['plate', 'dish', 'clang', 'bartan'], tin: ['tin', 'can', 'clang', 'dabba'],
  mining: ['mining', 'pickaxe', 'rock', 'pathar'], soft: ['soft', 'thud', 'dhap'], punch: ['punch', 'fight', 'maar', 'mukka', 'dhishoom'],
  bell: ['bell', 'ding', 'ghanti', 'mandir'], generic: ['hit', 'tap'], heavy: ['heavy', 'bhaari'], light: ['light', 'halka'], medium: ['medium'],
  carpet: ['carpet', 'indoor', 'ghar'], concrete: ['concrete', 'road', 'sadak'], grass: ['grass', 'ghaas', 'park'], snow: ['snow', 'baraf'],
  back: ['back', 'ui', 'button', 'peeche'], bong: ['bong', 'bell', 'ghanti'], click: ['click', 'tap', 'button', 'ui'], close: ['close', 'ui', 'band'],
  confirmation: ['confirmation', 'success', 'done', 'ok', 'sahi', 'ho-gaya'], drop: ['drop', 'ui', 'gira'], error: ['error', 'wrong', 'fail', 'galat'],
  glitch: ['glitch', 'digital', 'error', 'kharab'], maximize: ['maximize', 'open', 'ui', 'bada'], minimize: ['minimize', 'close', 'ui', 'chhota'],
  open: ['open', 'ui', 'khol'], pluck: ['pluck', 'string', 'note'], question: ['question', 'sawaal', 'kya', 'hmm'], scratch: ['scratch', 'record', 'khrr'],
  scroll: ['scroll', 'ui', 'list'], select: ['select', 'ui', 'chuno'], switch: ['switch', 'toggle', 'ui'], tick: ['tick', 'clock', 'ghadi', 'tik'],
  toggle: ['toggle', 'switch', 'ui'],
};

// Exact playable length: decode and count samples. ffprobe's container duration for Ogg Opus
// includes end padding (e.g. 12.0065 s for a 12.000 s loop), which would put a gap in loops.
function decodedDuration(f) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', '48000', '-'], { maxBuffer: 1 << 30 });
  return pcm.length / 2 / 48000;
}

function encode(src, dst, { stereo = false, kbps = 28, trim = true } = {}) {
  const trimF = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.01,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.03,areverse';
  const args = ['-y', '-v', 'error', '-i', src, '-map_metadata', '-1', '-vn', '-ac', stereo ? '2' : '1', '-ar', '48000'];
  if (trim) args.push('-af', trimF);
  args.push('-c:a', 'libopus', '-b:a', `${kbps}k`, '-vbr', 'on', '-application', 'audio', '-fflags', '+bitexact', dst);
  execFileSync('ffmpeg', args);
  return Math.round(decodedDuration(dst) * 1000) / 1000;
}

function clean(dir, ext) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.endsWith(ext)) fs.rmSync(path.join(dir, f));
}

// ---------- SFX ----------
clean(SFX_OUT, '.ogg');
const sfx = [];
const gdir = path.join(SRC, 'assets/sfx/generated');
for (const f of fs.readdirSync(gdir).filter((n) => n.endsWith('.wav')).sort()) {
  const stem = f.replace(/\.wav$/, '');
  const meta = GENERATED[stem];
  if (!meta) throw new Error(`no id mapping for generated SFX ${f}`);
  const file = `${meta.id}.ogg`;
  const duration = encode(path.join(gdir, f), path.join(SFX_OUT, file), { trim: !meta.loop });
  sfx.push({ id: meta.id, file: `sfx/${file}`, duration, tags: meta.tags, category: meta.category, loop: meta.loop || undefined, license: 'CC0', source: `studio-generated (tools/make_sfx.py: ${f})` });
}
for (const [pack, prefix, cat, credit] of [
  ['impact', '', 'impact', 'Kenney "Impact Sounds" (kenney.nl)'],
  ['interface', 'ui-', 'ui', 'Kenney "Interface Sounds" (kenney.nl)'],
]) {
  const dir = path.join(SRC, 'assets/sfx/kenney', pack);
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.ogg')).sort()) {
    const words = f.replace(/\.ogg$/, '').split('_');
    const num = String(Number(words.pop()));
    const id = `${prefix}${words.join('-')}-${num}`;
    const file = `${id}.ogg`;
    const duration = encode(path.join(dir, f), path.join(SFX_OUT, file));
    const tags = [...new Set([...words, ...words.flatMap((w) => WORD_TAGS[w] || [])])];
    const category = words[0] === 'footstep' ? 'foley' : cat;
    sfx.push({ id, file: `sfx/${file}`, duration, tags, category, license: 'CC0', source: `${credit}, CC0 1.0: ${pack}/${f}` });
  }
}
sfx.sort((a, b) => (a.id < b.id ? -1 : 1));
fs.writeFileSync(path.join(SFX_OUT, 'manifest.json'), JSON.stringify(sfx, null, 1) + '\n');

// ---------- Music ----------
clean(MUSIC_OUT, '.ogg');
const MOODS = {
  'sad-piano-70bpm': { id: 'sad-piano', title: 'Sad piano', bpm: 70, mood: 'sad', tags: ['sad', 'piano', 'emotional', 'slow', 'dukh', 'udaas', 'dard', 'emotional'] },
  'lofi-chill-82bpm': { id: 'lofi-chill', title: 'Lofi chill', bpm: 82, mood: 'chill', tags: ['lofi', 'chill', 'calm', 'study', 'relax', 'sukoon', 'aaram'] },
  'masti-upbeat-120bpm': { id: 'masti-upbeat', title: 'Masti upbeat', bpm: 120, mood: 'upbeat', tags: ['upbeat', 'happy', 'fun', 'energetic', 'masti', 'khushi', 'dance', 'party'] },
};
const music = [];
const mdir = path.join(SRC, 'assets/music/generated');
for (const f of fs.readdirSync(mdir).filter((n) => n.endsWith('.mp3')).sort()) {
  const m = MOODS[f.replace(/\.mp3$/, '')];
  if (!m) throw new Error(`no metadata for music bed ${f}`);
  const file = `${m.id}.ogg`;
  const duration = encode(path.join(mdir, f), path.join(MUSIC_OUT, file), { stereo: true, kbps: 64, trim: false });
  music.push({ id: m.id, title: m.title, file: `music/${file}`, bpm: m.bpm, mood: m.mood, duration, tags: [...new Set(m.tags)], loop: true, license: 'CC0', source: `studio-generated (tools/make_sfx.py: ${f})` });
}
fs.writeFileSync(path.join(MUSIC_OUT, 'manifest.json'), JSON.stringify(music, null, 1) + '\n');

const size = (d) => fs.readdirSync(d).filter((n) => n.endsWith('.ogg')).reduce((s, n) => s + fs.statSync(path.join(d, n)).size, 0);
console.log(`sfx: ${sfx.length} files, ${(size(SFX_OUT) / 1048576).toFixed(2)} MB; music: ${music.length} beds, ${(size(MUSIC_OUT) / 1048576).toFixed(2)} MB`);
