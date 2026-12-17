#!/usr/bin/env node
/**
 * Vendor the Windows x64 native addon of sherpa-onnx-node into vendor/sherpa-onnx-win-x64.
 *
 * Why: sherpa-onnx-node pulls its native binary through platform-specific optionalDependencies.
 * On a Linux build machine npm installs only sherpa-onnx-linux-x64, so `electron-builder --win`
 * would ship an app without sherpa-onnx.node / onnxruntime.dll. The electron-builder config
 * copies this vendored folder to node_modules/sherpa-onnx-win-x64 inside the Windows app
 * (asar-unpacked), where sherpa-onnx-node's loader finds it (`../sherpa-onnx-win-x64/...`).
 *
 * Uses `npm pack` (npm verifies the registry integrity hash), then extracts with tar.
 * Idempotent. `--strict` makes failures fatal (used by scripts/build-win.sh); in postinstall
 * a failure (e.g. offline) only prints a warning.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const strict = process.argv.includes('--strict');
const root = path.join(__dirname, '..');
const NAME = 'sherpa-onnx-win-x64';
const REQUIRED = ['sherpa-onnx.node', 'onnxruntime.dll', 'sherpa-onnx-c-api.dll', 'onnxruntime_providers_shared.dll', 'package.json'];

function wantedVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'node_modules', 'sherpa-onnx-node', 'package.json'), 'utf8'));
    return (pkg.optionalDependencies && pkg.optionalDependencies[NAME]) || pkg.version;
  } catch {
    return '2.0.4';
  }
}

function fail(msg) {
  if (strict) { console.error('[ensure-win-native] ERROR:', msg); process.exit(1); }
  console.warn('[ensure-win-native] warning:', msg, '(run again with --strict before building for Windows)');
  process.exit(0);
}

const version = wantedVersion();
const dest = path.join(root, 'vendor', NAME);
const ok = () => {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(dest, 'package.json'), 'utf8')).version;
    return v === version && REQUIRED.every((f) => fs.existsSync(path.join(dest, f)));
  } catch { return false; }
};

if (ok()) {
  console.log(`[ensure-win-native] ${NAME}@${version} already vendored`);
  process.exit(0);
}

const packDir = path.join(root, 'vendor', 'npm');
fs.mkdirSync(packDir, { recursive: true });
const tgz = path.join(packDir, `${NAME}-${version}.tgz`);
try {
  if (!fs.existsSync(tgz)) {
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['pack', `${NAME}@${version}`, '--pack-destination', packDir, '--silent'], {
      cwd: root, stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32',
    });
  }
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  execFileSync('tar', ['-xzf', tgz, '-C', dest, '--strip-components=1'], { stdio: 'inherit' });
} catch (e) {
  fail(`could not fetch ${NAME}@${version}: ${e.message}`);
}
if (!ok()) fail(`vendored ${NAME} is incomplete (need ${REQUIRED.join(', ')})`);
console.log(`[ensure-win-native] vendored ${NAME}@${version} -> ${path.relative(root, dest)}`);
