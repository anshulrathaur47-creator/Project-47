#!/usr/bin/env node
/**
 * Model store test under plain Node (same code main uses: out/models.js).
 * Serves the real omnilingual archive + silero_vad.onnx from a local HTTP server with Range
 * support, then checks:
 *   1. download interrupted partway (cancel) keeps the .part file,
 *   2. download resumes with Range (server sees `Range: bytes=N-`), sha256 verifies,
 *      pure-JS bz2+tar extraction (worker) installs model.int8.onnx + tokens.txt + VAD,
 *   3. a corrupted download is rejected with MODEL_VERIFY_FAILED and the bad file deleted,
 *   4. import from an extracted folder works, remove() cleans up.
 *
 *   node scripts/models-test.mjs [--archive path.tar.bz2] [--skip-extract]
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = require(path.join(root, 'out', 'models.js'));
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const ARCHIVE = opt('--archive', '/home/user/s47-cache/dl/dl/omni.tar.bz2');
const VAD = process.env.S47_VAD ?? '/home/user/s47-cache/vad/silero_vad.onnx';
const FOLDER = '/home/user/s47-cache/omnilingual/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12';

const files = { '/omni.tar.bz2': ARCHIVE, '/silero_vad.onnx': VAD, '/bad_vad.onnx': null };
const ranges = [];
let throttle = false;
const server = http.createServer((req, res) => {
  const f = files[req.url];
  if (req.url === '/bad_vad.onnx') {
    const buf = Buffer.alloc(M.SILERO_VAD.bytes, 7);
    res.writeHead(200, { 'Content-Length': buf.length }); res.end(buf); return;
  }
  if (!f) { res.writeHead(404); res.end(); return; }
  const size = fs.statSync(f).size;
  const m = /^bytes=(\d+)-$/.exec(req.headers.range ?? '');
  if (req.headers.range) ranges.push(req.headers.range);
  const start = m ? Number(m[1]) : 0;
  if (start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
  res.writeHead(m ? 206 : 200, { 'Content-Length': size - start, 'Accept-Ranges': 'bytes', ...(m ? { 'Content-Range': `bytes ${start}-${size - 1}/${size}` } : {}) });
  const s = fs.createReadStream(f, { start, highWaterMark: throttle ? 256 << 10 : 4 << 20 });
  if (throttle) s.on('data', () => { s.pause(); setTimeout(() => s.resume(), 5); });
  s.pipe(res);
  req.on('close', () => s.destroy());
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's47-models-'));
const results = {};
const fails = [];
const check = (name, ok, detail) => { results[name] = { ok, ...detail }; if (!ok) fails.push(name); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const mkStore = (rootDir, over = {}) => new M.ModelStore({
  root: rootDir, fetch: (u, i) => fetch(u, i), extractWorker: path.join(root, 'out', 'extract.worker.js'),
  bundledVad: null, forceJsExtract: true,
  archive: { ...M.ASR_ARCHIVE, url: `${base}/omni.tar.bz2` }, vad: { ...M.SILERO_VAD, url: `${base}/silero_vad.onnx` }, ...over,
});

try {
  // 1+2: cancel partway, then resume + verify + extract.
  const store = mkStore(path.join(tmp, 'a'));
  const st0 = (await store.status())[0];
  check('status.empty', !st0.installed && st0.downloadBytes === M.ASR_ARCHIVE.bytes + M.SILERO_VAD.bytes, { downloadBytes: st0.downloadBytes });
  throttle = true;
  const ac = new AbortController();
  let cancelErr = '';
  const t0 = Date.now();
  try {
    await store.download('asr', (p) => { if (p.phase === 'download' && p.received > 40e6) ac.abort(); }, ac.signal);
  } catch (e) { cancelErr = e.message; }
  const part = (await store.status())[0].partialBytes;
  check('download.cancel keeps .part', /^CANCELLED/.test(cancelErr) && part > 40e6 && part < M.ASR_ARCHIVE.bytes, { error: cancelErr, partialBytes: part });
  throttle = false;
  const phases = new Map();
  let lastDl = null;
  const t1 = Date.now();
  const st = await store.download('asr', (p) => { phases.set(p.phase, (phases.get(p.phase) ?? 0) + 1); if (p.phase === 'download') lastDl = p; });
  const ms = Date.now() - t1;
  const sizes = Object.fromEntries(['model.int8.onnx', 'tokens.txt', 'silero_vad.onnx', 'installed.json'].map((n) => [n, M.sizeOf(path.join(store.asrDir, n))]));
  check('download.resume+verify+extract', st.installed && ranges.some((r) => r.startsWith(`bytes=${part}-`)) && sizes['model.int8.onnx'] === 365352120
    && sizes['silero_vad.onnx'] === 643854 && !fs.existsSync(path.join(store.root, '.staging-asr')) && st.partialBytes === 0,
  { ranges, phases: Object.fromEntries(phases), lastDownload: lastDl, sizes, bytes: st.bytes, resumeAndInstallMs: ms, cancelPhaseMs: t1 - t0 });

  // 3: corrupt download rejected.
  const bad = mkStore(path.join(tmp, 'b'), { vad: { ...M.SILERO_VAD, url: `${base}/bad_vad.onnx` } });
  fs.mkdirSync(path.join(tmp, 'b', '.downloads'), { recursive: true });
  // Pretend the archive is already downloaded (copy-free: hardlink/symlink) so only the VAD is fetched.
  fs.symlinkSync(ARCHIVE, path.join(tmp, 'b', '.downloads', M.ASR_ARCHIVE.file + '.part'));
  let badErr = '';
  try { await bad.download('asr'); } catch (e) { badErr = e.message; }
  check('download.badSha rejected', /^MODEL_VERIFY_FAILED/.test(badErr) && !fs.existsSync(path.join(tmp, 'b', '.downloads', 'silero_vad.onnx.part')) && !(await bad.status())[0].installed,
    { error: badErr.slice(0, 120) });

  // 4: import extracted folder (+ separate VAD import), remove.
  const imp = mkStore(path.join(tmp, 'c'));
  let s1 = await imp.import('asr', FOLDER);
  const needVad = !s1.installed;
  s1 = await imp.import('asr', VAD);
  check('import.folder+vad', needVad && s1.installed && s1.bytes > 365e6, { installedAfterFolder: !needVad, bytes: s1.bytes });
  let wrong = '';
  try { await imp.import('asr', path.join(root, 'package.json')); } catch (e) { wrong = e.message; }
  check('import.rejects other files', /^INVALID_ARG/.test(wrong), { error: wrong.slice(0, 80) });
  await imp.remove('asr');
  check('remove', !(await imp.status())[0].installed && !fs.existsSync(imp.asrDir), {});
} finally {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fails.length ? `MODELS TEST FAIL ${fails.join(', ')}` : 'MODELS TEST PASS');
process.exit(fails.length ? 1 : 0);
