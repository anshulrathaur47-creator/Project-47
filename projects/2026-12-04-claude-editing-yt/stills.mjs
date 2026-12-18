// Bundle once, render many preview stills: node stills.mjs <prefix> <frame> [frame...]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";

const [prefix, ...frames] = process.argv.slice(2);
const browserExecutable = process.env.REMOTION_BROWSER || "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), enableCaching: true, rspack: true });
const composition = await selectComposition({ serveUrl, id: "ClaudeYT", browserExecutable });
for (const f of frames) {
  await renderStill({ serveUrl, composition, frame: Number(f), output: `out/${prefix}_${f}.jpg`, imageFormat: "jpeg", jpegQuality: 80, browserExecutable, chromiumOptions: { gl: "angle" }, scale: 0.5 });
  process.stdout.write(`${f} `);
}
console.log("done");
