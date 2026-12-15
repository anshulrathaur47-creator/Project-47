// Builds the browser test page with Vite and runs it in the preinstalled Chromium via Playwright.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'dist');
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');

await build({
  root: here, logLevel: 'warn', configFile: false,
  build: { outDir, emptyOutDir: true, target: 'es2022', minify: false, sourcemap: false },
  worker: { format: 'es' },
});

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(outDir, u === '/' ? 'index.html' : u);
  if (!f.startsWith(outDir)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || process.env.VERBOSE) console.error('console:', m.text()); });
  page.on('requestfailed', (r) => console.error('requestfailed:', r.url()));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) console.error('HTTP', r.status(), r.url()); });
  await page.goto(`http://127.0.0.1:${port}/${process.env.PROFILE ? '?profile' : ''}`);
  let timedOut = false;
  await page.waitForFunction(() => window.__done === true, null, { timeout: 100000 }).catch(() => { timedOut = true; });
  const results = await page.evaluate(() => window.__results);
  if (timedOut) { failed++; console.log('TIMEOUT: the page did not finish (a test hung after the last result below)'); }
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  — ' + r.detail.split('\n')[0] : ''}`);
    if (!r.ok) { failed++; console.log(r.detail); }
  }
  console.log(`\n${results.length - failed}/${results.length} browser tests passed`);
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
