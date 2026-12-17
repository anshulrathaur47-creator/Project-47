// Browser tests for @s47/ai: bundles test/browser with Vite, serves it with local MediaPipe wasm,
// models and fixtures, runs it in the preinstalled Chromium and checks the results.
// Offline guard: any request to a non-local host fails the run.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '../..');
const root = path.resolve(pkg, '../..');
const outDir = path.join(root, 'node_modules/.cache/s47-ai-browser');
const modelsDir = path.join(root, 'models');
const wasmDir = path.join(root, 'node_modules/@mediapipe/tasks-vision/wasm');

if (!fs.existsSync(path.join(modelsDir, 'blaze_face_short_range.tflite'))) {
  console.log('models missing: running tools/fetch-models.sh');
  execFileSync('bash', [path.join(root, 'tools/fetch-models.sh')], { stdio: 'inherit' });
}

const { build } = await import(path.join(root, 'node_modules/vite/dist/node/index.js'));
await build({ root: here, logLevel: 'warn', base: '/', build: { outDir, emptyOutDir: true, target: 'es2022', minify: false }, worker: { format: 'es' } });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.mp4': 'video/mp4', '.tflite': 'application/octet-stream', '.task': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file;
  if (u.startsWith('/wasm/')) file = path.join(wasmDir, u.slice(6));
  else if (u.startsWith('/models/')) file = path.join(modelsDir, u.slice(8));
  else if (u.startsWith('/fixtures/')) file = path.join(root, 'fixtures', u.slice(10));
  else file = path.join(outDir, u === '/' ? 'index.html' : u);
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  const data = fs.readFileSync(file);
  const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
  const head = { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes' };
  if (range) {
    const a = +range[1], b = range[2] ? +range[2] : data.length - 1;
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${data.length}`, 'Content-Length': b - a + 1 }); res.end(data.subarray(a, b + 1));
  } else { res.writeHead(200, { ...head, 'Content-Length': data.length }); res.end(data); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const { chromium } = require('/opt/node-tools/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const external = [];
page.on('request', (r) => { const h = new URL(r.url()).host; if (!r.url().startsWith(origin) && !/^(data|blob):/.test(r.url())) external.push(r.url()); void h; });
page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
let failed = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); if (!cond) failed++; };
try {
  await page.goto(origin + '/');
  await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
  const res = await page.evaluate(() => window.runTests());
  const by = Object.fromEntries(res.map((r) => [r.name, r]));
  console.log(JSON.stringify(res, (k, v) => (typeof v === 'number' ? Math.round(v * 10000) / 10000 : v), 1));
  check(by.load.ok && by.load.pose, `MediaPipe FaceDetector + PoseLandmarker load from local files (delegate ${by.load.delegate}, ${by.load.loadMs} ms)`);
  const r = by.reframe;
  check(r.ok, 'reframe commands apply to the fixture project');
  check(r.stats && r.stats.withFace / r.stats.samples >= 0.9, `faces detected on ${r.stats?.withFace}/${r.stats?.samples} sampled frames (pose fallback ${r.stats?.fromPose})`);
  check(r.detMeanErr < 0.03, `detected face centre vs ground truth: mean |err| ${r.detMeanErr?.toFixed(4)} of W`);
  check(r.insideFrac >= 0.95, `face centre inside the middle 40% of the crop in ${(r.insideFrac * 100).toFixed(1)}% of frames (>= 95%)`);
  check(r.meanAbsDx < 0.005, `crop jitter mean |dx| ${(r.meanAbsDx * 100).toFixed(3)}% W (< 0.5%)`);
  const s = by.segment;
  check(s.ok && s.frames >= 25, `segmentation ran on ${s.frames} frames`);
  check(s.nonZeroFrac > 0.02 && s.centre > 128, `person mask non-empty (${(s.nonZeroFrac * 100).toFixed(1)}% person, centre alpha ${s.centre}), bitmap ${s.bitmap}`);
  const w = by.worker;
  check(w.ok && w.faces?.length >= 1 && w.maskCoverage > 0.02, `vision.worker: ${w.faces?.length} face(s), mask coverage ${(w.maskCoverage * 100).toFixed(1)}% (delegate ${w.delegate})`);
  check(external.length === 0, `no network requests outside the local server (${external.length})`);
  if (external.length) console.log(external);
} finally {
  await browser.close();
  server.close();
}
if (failed) { console.log(`${failed} browser check(s) failed`); process.exit(1); }
console.log('all browser checks passed');
