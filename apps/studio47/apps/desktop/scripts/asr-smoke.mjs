#!/usr/bin/env node
/**
 * ASR smoke test: runs the SAME module the Electron utilityProcess uses (out/asr-core.js)
 * under plain Node on Linux (sherpa-onnx-linux-x64 addon).
 *
 *   node scripts/asr-smoke.mjs [input.wav] [--ref ref.words.json] [--out words.json]
 *
 * Env: S47_ASR_DIR (folder with model.int8.onnx + tokens.txt), S47_VAD (silero_vad.onnx).
 * Defaults point at /home/user/s47-cache. If the default wav is missing it is cut from the
 * Toba Toba VO mp3 (first 20 s, 16 kHz mono) with ffmpeg.
 * Pass criteria: >= 30 Devanagari words, monotonic timestamps, total time < 15 s.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = require(path.join(root, 'out', 'asr-core.js'));

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i >= 0 ? argv.splice(i, 2)[1] : def; };
const MP3 = path.resolve(root, '../../../../assets/music/tobatoba_v2_vo.mp3');
const ref = opt('--ref', MP3.replace(/\.mp3$/, '.words.json'));
const testDir = path.join(root, 'test-out');
fs.mkdirSync(testDir, { recursive: true });
const outJson = opt('--out', path.join(testDir, 'toba_vo_20s.words.json'));
let wav = argv[0] ?? path.join(testDir, 'toba_vo_20s.wav');
if (!fs.existsSync(wav)) {
  if (argv[0]) throw new Error(`missing ${wav}`);
  execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', MP3, '-t', '20', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
  console.log('made', wav);
}
const modelDir = process.env.S47_ASR_DIR ?? '/home/user/s47-cache/omnilingual/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12';
const paths = { ...core.modelPathsIn(modelDir), vad: process.env.S47_VAD ?? '/home/user/s47-cache/vad/silero_vad.onnx' };

const T0 = performance.now();
const engine = await core.loadEngine(paths);
const pcm = await core.loadInput({ path: wav }, null);
const res = await core.transcribePcm(engine, pcm, {
  onProgress: (p) => { if (p.phase !== 'transcribing') console.log('progress', JSON.stringify(p)); else console.log(`progress transcribing ${(p.fraction * 100).toFixed(0)}% seg ${p.segment + 1}/${p.segments} +${p.words.length} words`); },
});
const totalMs = performance.now() - T0;
fs.writeFileSync(outJson, JSON.stringify(res.words, null, 1));

const deva = res.words.filter((w) => /[ऀ-ॿ]/.test(w.w));
let monotonic = true;
for (let i = 0; i < res.words.length; i++) {
  const w = res.words[i];
  if (!(w.e >= w.t)) monotonic = false;
  if (i && w.t < res.words[i - 1].t) monotonic = false;
  if (i && res.words[i - 1].e > w.t + 1e-6) monotonic = false;
}

// Compare with the Whisper reference timings: same word text within +-1.5 s, else nearest start.
let median = null, medianNearest = null, matched = 0;
if (fs.existsSync(ref)) {
  const R = JSON.parse(fs.readFileSync(ref, 'utf8'));
  const rw = (R.segments ?? []).flatMap((s) => s.words ?? []).map((w) => ({ w: String(w.word).trim(), t: w.start }))
    .filter((w) => w.t < res.durationSec + 1);
  const d = [], dn = [];
  for (const w of res.words) {
    const near = rw.filter((r) => Math.abs(r.t - w.t) <= 1.5);
    if (near.length) dn.push(Math.min(...near.map((r) => Math.abs(r.t - w.t))));
    const same = near.filter((r) => r.w === w.w);
    if (same.length) { matched++; d.push(Math.min(...same.map((r) => Math.abs(r.t - w.t)))); }
  }
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  median = med(d); medianNearest = med(dn);
}

const report = {
  input: wav, audioSec: +res.durationSec.toFixed(2), segments: res.segments.length,
  words: res.words.length, devanagariWords: deva.length, monotonic,
  loadMs: Math.round(engine.loadMs), decodeMs: res.elapsedMs, totalMs: Math.round(totalMs),
  ref: fs.existsSync(ref) ? ref : null, sameTextMatches: matched,
  medianAbsDtSameWordSec: median, medianAbsDtNearestSec: medianNearest,
  wordsJson: outJson, text: res.text,
};
console.log(JSON.stringify(report, null, 1));
// Resampling + stereo downmix path (LinearResampler): the same speech as a 44.1 kHz stereo float WAV.
const wav44 = path.join(testDir, 'toba_vo_20s_44k_stereo.wav');
if (!fs.existsSync(wav44)) execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', wav, '-ac', '2', '-ar', '44100', '-c:a', 'pcm_f32le', wav44]);
const pcm44 = await core.loadInput({ path: wav44 }, null);
const res44 = await core.transcribePcm(engine, pcm44);
const deva44 = res44.words.filter((w) => /[ऀ-ॿ]/.test(w.w)).length;
const resampleOk = Math.abs(pcm44.length - pcm.length) <= 16 && deva44 >= 30 && Math.abs(res44.words.length - res.words.length) <= 3;
console.log(JSON.stringify({ resample44kStereo: { samples16k: pcm44.length, expected: pcm.length, words: res44.words.length, devanagari: deva44, ok: resampleOk } }));

const ok = deva.length >= 30 && monotonic && totalMs < 15000 && resampleOk;
console.log(ok ? 'ASR SMOKE PASS' : 'ASR SMOKE FAIL');
process.exit(ok ? 0 : 1);
