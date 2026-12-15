#!/usr/bin/env node
/**
 * Patch electron-builder so `--win nsis` works on Linux WITHOUT Wine.
 *
 * electron-builder runs the freshly built installer under Wine to extract the uninstaller.
 * It already ships a pure-JS extractor (UninstallerReader) that it only uses on macOS
 * Catalina. This enables it when EB_NSIS_NO_WINE=1 (see BRIEF §3.3 / research.json).
 *
 * Idempotent: running it twice changes nothing. Exits 0 if electron-builder is not installed
 * (e.g. `npm ci --omit=dev`), and fails loudly if the expected code is not found.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'node_modules', 'app-builder-lib', 'out', 'targets', 'nsis', 'NsisTarget.js');
const ORIGINAL = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
const PATCHED = 'if (process.env.EB_NSIS_NO_WINE === "1" || (0, macosVersion_1.isMacOsCatalina)()) {';

if (!fs.existsSync(target)) {
  console.log('[patch-nsis] app-builder-lib not installed, skipping');
  process.exit(0);
}
const src = fs.readFileSync(target, 'utf8');
if (src.includes(PATCHED)) {
  console.log('[patch-nsis] already patched');
  process.exit(0);
}
const count = src.split(ORIGINAL).length - 1;
if (count !== 1) {
  console.error(`[patch-nsis] expected exactly 1 occurrence of the Catalina check, found ${count}. electron-builder changed: re-check the patch.`);
  process.exit(1);
}
fs.writeFileSync(target, src.replace(ORIGINAL, PATCHED));
console.log('[patch-nsis] patched', path.relative(process.cwd(), target));
