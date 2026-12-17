#!/usr/bin/env node
/**
 * Put silero_vad.onnx (643,854 B, sha256-verified) into vendor/models/ so the installer can
 * ship it (it is tiny; the 292 MB ASR model is NOT bundled and is downloaded in-app).
 * Sources, in order: $S47_VAD, /home/user/s47-cache/vad/silero_vad.onnx, then the GitHub
 * release URL via curl. Idempotent.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx';
const BYTES = 643854;
const SHA = '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6';
const dest = path.join(__dirname, '..', 'vendor', 'models', 'silero_vad.onnx');

const good = (p) => {
  try {
    const b = fs.readFileSync(p);
    return b.length === BYTES && crypto.createHash('sha256').update(b).digest('hex') === SHA;
  } catch { return false; }
};

if (good(dest)) { console.log('[fetch-vad] ok', path.relative(process.cwd(), dest)); process.exit(0); }
fs.mkdirSync(path.dirname(dest), { recursive: true });
for (const src of [process.env.S47_VAD, '/home/user/s47-cache/vad/silero_vad.onnx']) {
  if (src && good(src)) { fs.copyFileSync(src, dest); console.log('[fetch-vad] copied from', src); process.exit(0); }
}
try {
  execFileSync('curl', ['-sSfL', '--retry', '3', '-o', dest + '.tmp', URL], { stdio: 'inherit' });
  if (!good(dest + '.tmp')) throw new Error('size/sha256 mismatch');
  fs.renameSync(dest + '.tmp', dest);
  console.log('[fetch-vad] downloaded', URL);
} catch (e) {
  fs.rmSync(dest + '.tmp', { force: true });
  console.error('[fetch-vad] ERROR:', e.message);
  process.exit(1);
}
