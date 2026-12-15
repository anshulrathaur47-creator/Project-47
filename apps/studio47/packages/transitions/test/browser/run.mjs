// Browser test runner for @s47/transitions: serves test/browser/ with Vite, opens it in the preinstalled
// Chromium via Playwright, waits for the harness result, writes test/out/contact-sheet.png and
// test/out/browser-report.json, prints a summary and exits non-zero on any failure.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = resolve(here, '../..');
const repo = resolve(pkg, '../..');
const out = join(pkg, 'test/out');
const sfxDir = join(repo, 'packages/assets/sfx');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? '/opt/node-tools/node_modules/playwright');

const started = Date.now();
const server = await createServer({
  root: here, configFile: false, logLevel: 'error', clearScreen: false,
  server: { port: 0, host: '127.0.0.1', fs: { allow: [repo] }, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
await server.listen();
const addr = server.httpServer.address();
const url = `http://127.0.0.1:${addr.port}/index.html?sfx=${encodeURIComponent(`/@fs${sfxDir}`)}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
let failed = true;
try {
  const page = await browser.newPage();
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e)));
  await page.goto(url);
  await page.waitForFunction(() => window.__result || window.__error, null, { timeout: 90_000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(`harness crashed: ${err}\n${consoleErrors.join('\n')}`);
  const r = await page.evaluate(() => window.__result);
  mkdirSync(out, { recursive: true });
  const png = Buffer.from(r.sheet.split(',')[1], 'base64');
  const sheetPath = join(out, 'contact-sheet.png');
  writeFileSync(sheetPath, png);
  const { sheet: _s, ...report } = r;
  writeFileSync(join(out, 'browser-report.json'), JSON.stringify(report, null, 2));

  console.log(`renderer: ${r.renderer}`);
  console.log('id               compiled  p0 diff   p1 diff   mid diff  ms');
  for (const s of r.shaders) {
    console.log(`${s.id.padEnd(16)} ${String(s.compiled).padEnd(9)} ${(s.d0 * 100).toFixed(3).padStart(6)}%  ${(s.d1 * 100).toFixed(3).padStart(6)}%  ${(s.mid * 100).toFixed(1).padStart(6)}%  ${s.ms}`);
  }
  const worstCpu = r.cpu.reduce((m, c) => Math.max(m, c.maxDiff), 0);
  console.log(`CPU vs GPU: ${r.cpu.length} comparisons, worst max diff ${(worstCpu * 255).toFixed(2)}/255`);
  console.log(`determinism: identical=${r.determinism.identical}, glitch seeds differ=${r.determinism.glitchSeedsDiffer}`);
  for (const s of r.sfx) console.log(`sfx ${s.id.padEnd(15)} peak ${s.peak.toFixed(3)}s (SFX_TIMING ${s.expectPeak}s)  onset ${s.onset.toFixed(3)}s (${s.expectOnset}s)`);
  console.log(`contact sheet: ${sheetPath}`);
  if (consoleErrors.length) console.log(`console errors:\n${consoleErrors.join('\n')}`);
  if (!r.ok) { console.error(`FAILED:\n${r.errors.join('\n')}`); }
  else { console.log(`PASS (${r.shaders.length} shaders) in ${((Date.now() - started) / 1000).toFixed(1)} s`); failed = false; }
} catch (e) {
  console.error(e);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
