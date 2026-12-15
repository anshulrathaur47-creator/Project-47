#!/usr/bin/env node
// Bundle the Electron main/preload/utility code with esbuild into out/ (CommonJS, Node target).
// Native and Electron modules stay external: sherpa-onnx-node is required at runtime from
// node_modules (asar-unpacked in the packaged app).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entries = ['main', 'preload', 'asr.utility', 'extract.worker', 'asr-core', 'models']
  .map((n) => path.join(root, 'src', `${n}.ts`))
  .filter((f) => fs.existsSync(f));

fs.rmSync(path.join(root, 'out'), { recursive: true, force: true });
const t0 = Date.now();
await build({
  entryPoints: entries,
  outdir: path.join(root, 'out'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: 'linked',
  external: ['electron', 'sherpa-onnx-node'],
  logLevel: 'warning',
  legalComments: 'none',
});
console.log(`[build] ${entries.length} entries -> out/ in ${Date.now() - t0} ms`);
