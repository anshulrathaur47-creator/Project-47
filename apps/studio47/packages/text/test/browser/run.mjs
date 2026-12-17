// Playwright runner for the @s47/text browser test: builds test/browser with Vite, serves it, opens
// it in the preinstalled Chromium, asserts the results and writes the contact sheet to test/out/.
import { build } from 'vite';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = resolve(here, '../..');
const dist = join(here, '.dist');
const out = join(pkg, 'test/out');
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');

const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); };

await build({ root: here, base: './', logLevel: 'warn', build: { outDir: dist, emptyOutDir: true, assetsInlineLimit: 0, target: 'es2022', minify: false } });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css', '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    const p = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const body = await readFile(p.endsWith('/') ? join(p, 'index.html') : p);
    res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--disable-gpu'] });
try {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction(() => window.__result, null, { timeout: 90_000 });
  const r = await page.evaluate(() => window.__result);
  if (!r.ok) throw new Error(r.error + '\n' + logs.join('\n'));
  await mkdir(join(out, 'styles'), { recursive: true });
  const sheetPath = join(out, 'contact-sheet.png');
  await writeFile(sheetPath, Buffer.from(r.sheetPng.split(',')[1], 'base64'));
  for (const s of r.results) await writeFile(join(out, 'styles', `${s.id}.png`), Buffer.from(s.png.split(',')[1], 'base64'));

  // ---- assertions
  const sh = r.shaping;
  check(sh.fontLoaded, 'Noto Sans Devanagari not loaded');
  check(Math.abs(sh.ratio - 1) < 0.02, `वक्त canvas width ${sh.canvasW} vs DOM ${sh.domW}`);
  check(sh.canvasW < sh.unshapedW * 0.92, `वक्त looks unshaped: ${sh.canvasW} vs per-codepoint ${sh.unshapedW}`);
  check(sh.ink > 500, 'वक्त rendered no ink');
  // news-desk's ticker is a full-width strip by design; everything else stays left of the right 130 px.
  const FULL_WIDTH = new Set(['news-desk']);
  for (const s of r.results) {
    check(s.box !== null, `${s.id}: no caption box`);
    check(s.inBox > 400, `${s.id}: only ${s.inBox} px inside the caption box`);
    check(s.bottomZone === 0, `${s.id}: ${s.bottomZone} px in IG bottom 420 px`);
    if (!FULL_WIDTH.has(s.id)) check(s.rightZone === 0, `${s.id}: ${s.rightZone} px in the right 130 px strip`);
    if (s.box) {
      check(s.box.y + s.box.h <= 1500 + 0.5, `${s.id}: box bottom ${s.box.y + s.box.h} below the safe line`);
      check(s.box.y >= 220 - 0.5, `${s.id}: box top ${s.box.y} above the safe line`);
      check(s.box.x + s.box.w <= 950 + 0.5, `${s.id}: box right ${s.box.x + s.box.w} past the right safe line`);
    }
  }
  console.log(`fonts loaded in ${Math.round(r.fontMs)} ms; वक्त canvas ${sh.canvasW.toFixed(1)} px, DOM ${sh.domW.toFixed(1)} px, unshaped ${sh.unshapedW.toFixed(1)} px`);
  for (const s of r.results) console.log(`${s.id.padEnd(18)} box ${s.box ? `${Math.round(s.box.x)},${Math.round(s.box.y)} ${Math.round(s.box.w)}x${Math.round(s.box.h)}` : '-'}  inBox ${s.inBox}  total ${s.total}  bottom ${s.bottomZone}  right ${s.rightZone}  ${s.ms.toFixed(1)} ms`);
  console.log(`contact sheet: ${sheetPath}`);
  if (logs.some((l) => l.startsWith('pageerror'))) failures.push(...logs.filter((l) => l.startsWith('pageerror')));
} finally {
  await browser.close();
  server.close();
}
if (failures.length) { console.error('FAIL\n' + failures.join('\n')); process.exit(1); }
console.log('browser test: PASS');
