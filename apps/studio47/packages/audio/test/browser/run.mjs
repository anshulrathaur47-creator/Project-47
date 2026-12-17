// Browser tests for @s47/audio: Vite dev server + Playwright Chromium (preinstalled).
// Run: npm run test:browser -w @s47/audio
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..'); // apps/studio47
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');

const server = await createServer({
  root: here, logLevel: 'error', configFile: false,
  server: { port: 0, host: '127.0.0.1', fs: { allow: [root] } },
  define: { __FIXTURES__: JSON.stringify(resolve(root, 'fixtures')) },
  optimizeDeps: { noDiscovery: true, include: [] },
});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('requestfinished', async (r) => { const s = (await r.response())?.status(); if (s >= 400) console.error('[http]', s, r.url()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__done === true, null, { timeout: 110_000 });
  const results = await page.evaluate(() => window.__results);
  for (const r of results) {
    const mark = r.ok ? 'PASS' : 'FAIL';
    if (!r.ok) failed++;
    console.log(`${mark} ${r.name} (${r.ms} ms)${r.info ? `\n     ${r.info}` : ''}${r.error ? `\n     ${r.error}` : ''}`);
  }
  console.log(`\n${results.length - failed}/${results.length} browser tests passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) {
  failed++;
  console.error(e);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
