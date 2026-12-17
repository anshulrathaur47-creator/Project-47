#!/usr/bin/env node
/**
 * Headless Electron smoke test on Linux (xvfb-run). Launches the app with a temp profile,
 * loads the placeholder page via s47://app/index.html?smoke=1, which calls IPC methods from
 * the renderer (test-web/smoke.js) and reports through the window title.
 *
 *   node scripts/electron-smoke.mjs [--packaged] [--asr]
 *     --packaged  run release/linux-unpacked (electron-builder --linux dir) instead of `electron .`
 *     --asr       also import the local model folder and run ASR through the utilityProcess
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packaged = process.argv.includes('--packaged');
const withAsr = process.argv.includes('--asr');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's47-smoke-'));
const media = path.join(root, 'test-out', 'toba_vo_20s.wav');
if (!fs.existsSync(media)) {
  fs.mkdirSync(path.dirname(media), { recursive: true });
  execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', path.resolve(root, '../../../../assets/music/tobatoba_v2_vo.mp3'), '-t', '20', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', media]);
}
const env = {
  ...process.env,
  S47_SMOKE: '1',
  S47_USER_DATA: path.join(tmp, 'userData'),
  S47_SMOKE_MEDIA: media,
  S47_SMOKE_ASR: withAsr ? (process.env.S47_ASR_DIR ?? '/home/user/s47-cache/omnilingual/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12') : '',
  S47_VAD: process.env.S47_VAD ?? '/home/user/s47-cache/vad/silero_vad.onnx',
  S47_FFMPEG: process.env.S47_FFMPEG ?? '/usr/bin/ffmpeg',
  S47_ALLOW_BASIC_TEXT_SECRETS: '1',
  ELECTRON_ENABLE_LOGGING: '0',
};
// A harmless-looking .txt symlink into the private profile: s47://media must still refuse it.
env.S47_SMOKE_LINK = path.join(tmp, 'innocent.txt');
fs.symlinkSync(path.join(env.S47_USER_DATA, 'secrets.json'), env.S47_SMOKE_LINK);
let bin, args;
if (packaged) {
  bin = path.join(root, 'release', 'linux-unpacked', 'studio47-desktop');
  args = [];
} else {
  bin = path.join(root, 'node_modules', '.bin', 'electron');
  args = ['.'];
}
// Running as root in a container: Chromium needs --no-sandbox; no keyring: basic password store.
const extra = ['--no-sandbox', '--password-store=basic', '--disable-gpu'];
// Own Xvfb (xvfb-run's cleanup is flaky here and changes the exit code).
let xvfb = null;
if (!process.env.DISPLAY && fs.existsSync('/usr/bin/Xvfb')) {
  const disp = ':' + (90 + Math.floor(Math.random() * 9));
  xvfb = spawn('/usr/bin/Xvfb', [disp, '-screen', '0', '1440x900x24', '-nolisten', 'tcp'], { stdio: 'ignore' });
  env.DISPLAY = disp;
  await new Promise((r) => setTimeout(r, 700));
}
const cmd = bin;
const cmdArgs = [...args, ...extra];
const t0 = Date.now();
const p = spawn(cmd, cmdArgs, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
let result = null;
p.stdout.on('data', (d) => {
  for (const line of d.toString().split('\n')) {
    if (line.startsWith('SMOKE_RESULT ')) result = JSON.parse(line.slice(13));
    else if (line.trim()) console.log(line);
  }
});
p.stderr.on('data', (d) => { const s = d.toString(); if (!/dbus|Fontconfig|GLib|libva|viz_main|gpu_init|sandbox/i.test(s)) process.stderr.write(s); });
p.on('close', (code) => {
  xvfb?.kill();
  const secretsFile = path.join(env.S47_USER_DATA, 'secrets.json');
  const secretsText = fs.existsSync(secretsFile) ? fs.readFileSync(secretsFile, 'utf8') : '';
  const encryptedOnDisk = secretsText.includes('smoke_persist') && !secretsText.includes('PLAINTEXT_MARKER_47');
  console.log(JSON.stringify({ exitCode: code, seconds: (Date.now() - t0) / 1000, packaged, encryptedOnDisk, result }, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
  const ok = code === 0 && result?.ok && encryptedOnDisk;
  console.log(ok ? 'ELECTRON SMOKE PASS' : 'ELECTRON SMOKE FAIL');
  process.exit(ok ? 0 : 1);
});
