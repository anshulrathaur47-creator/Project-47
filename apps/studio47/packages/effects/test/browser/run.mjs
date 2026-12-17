// Browser tests for @s47/effects: Vite dev server + Playwright Chromium (preinstalled).
// Compiles every shader in a standalone WebGL2 harness, checks identities, LUTs, skin protect,
// element drawing/determinism, and writes contact sheets to test/out/.
// Run: npm run test:browser -w @s47/effects
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..'); // apps/studio47
const outDir = resolve(here, '../out');
mkdirSync(outDir, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');

const server = await createServer({
  root: here, logLevel: 'error', configFile: false,
  server: { port: 0, host: '127.0.0.1', fs: { allow: [root] } },
  optimizeDeps: { noDiscovery: true, include: [] },
});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.exposeFunction('__saveFile', (name, dataUrl) => {
    const b64 = String(dataUrl).split(',')[1];
    const golden = name.startsWith('golden/');
    const dir = golden ? resolve(here, '../golden') : outDir;
    mkdirSync(dir, { recursive: true });
    const p = resolve(dir, name.replace(/^golden\//, '').replace(/[^a-z0-9._-]/gi, '_'));
    writeFileSync(p, Buffer.from(b64, 'base64'));
    return p;
  });
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__done === true, null, { timeout: 115_000, polling: 250 });
  const results = await page.evaluate(() => window.__results);
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} (${r.ms} ms)${r.info ? `\n     ${r.info}` : ''}${r.error ? `\n     ${r.error}` : ''}`);
  }
  console.log(`\n${results.length - failed}/${results.length} browser tests passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`contact sheets: ${outDir}`);
} catch (e) {
  failed++;
  console.error(e);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
