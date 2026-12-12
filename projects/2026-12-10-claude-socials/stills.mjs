// usage: node stills.mjs <prefix> <frame> [frame...]   (bundles once, one browser, writes out/<prefix>_<frame>.jpg at half size)
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [prefix, ...frames] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browser = await openBrowser("chrome", { browserExecutable: "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", chromiumOptions: { gl: "swangle" } });
const composition = await selectComposition({ serveUrl, id: "Socials", puppeteerInstance: browser });
for (const f of frames) {
  await renderStill({ composition, serveUrl, frame: Number(f), output: `out/${prefix}_${String(f).padStart(4, "0")}.jpg`, imageFormat: "jpeg", jpegQuality: 80, scale: 0.5, puppeteerInstance: browser });
  process.stdout.write(`${f} `);
}
await browser.close({ silent: true });
console.log("done");
