// Browser tests for @s47/platform: Vite dev server + Playwright Chromium (preinstalled).
// Real OPFS (50 MB export sink in 1 MB chunks), real IndexedDB, OfflineAudioContext PCM decode and a
// .s47 archive round trip whose bytes are validated with `unzip -l` / `unzip -t` on the host.
// Run: npm run test:browser -w @s47/platform
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../../..'); // apps/studio47
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');

const server = await createServer({
  root: here, logLevel: 'error', configFile: false,
  server: { port: 0, host: '127.0.0.1', fs: { allow: [root] } },
  optimizeDeps: { noDiscovery: true, include: [] },
});
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const tmp = mkdtempSync(resolve(tmpdir(), 's47-platform-'));
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  // the page hands over archive bytes; the host checks them with the system unzip
  await page.exposeFunction('__unzip', (name, b64) => {
    const f = resolve(tmp, name.replace(/[^a-z0-9._-]/gi, '_'));
    writeFileSync(f, Buffer.from(b64, 'base64'));
    const list = execFileSync('unzip', ['-l', f], { encoding: 'utf8' });
    const test = execFileSync('unzip', ['-t', f], { encoding: 'utf8' });
    return { list, test };
  });
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.__done === true, null, { timeout: 115_000, polling: 250 });
  const results = await page.evaluate(() => window.__results);
  for (const r of results) {
    if (!r.ok) failed++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} (${r.ms} ms)${r.info ? `\n     ${r.info}` : ''}${r.error ? `\n     ${r.error}` : ''}`);
  }
  if (!results.length) failed++;
  console.log(`\n${results.length - failed}/${results.length} browser tests passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) {
  failed++;
  console.error(e);
} finally {
  await browser.close();
  await server.close();
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
