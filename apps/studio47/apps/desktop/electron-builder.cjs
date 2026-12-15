/**
 * electron-builder config (BRIEF §3.3, with the "small installer" decision: no ASR model inside).
 * Env:
 *   S47_WEB_DIST  web UI dist folder to ship as resources/web (default ../web/dist if it has an
 *                 index.html, else the placeholder test-web/).
 * The Windows native addon of sherpa-onnx comes from vendor/sherpa-onnx-win-x64
 * (tools/ensure-win-native.cjs), because npm on Linux only installs the linux optional dep.
 */
const fs = require('fs');
const path = require('path');

function webDist() {
  if (process.env.S47_WEB_DIST) {
    const d = path.resolve(process.env.S47_WEB_DIST);
    if (!fs.existsSync(path.join(d, 'index.html'))) throw new Error(`S47_WEB_DIST=${d} has no index.html`);
    return d;
  }
  const real = path.resolve(__dirname, '..', 'web', 'dist');
  if (fs.existsSync(path.join(real, 'index.html'))) return real;
  console.warn('[electron-builder.config] ../web/dist not built: packaging the placeholder test-web/');
  return path.resolve(__dirname, 'test-web');
}

const extraResources = [{ from: webDist(), to: 'web', filter: ['**/*'] }];
if (fs.existsSync(path.join(__dirname, 'vendor', 'models', 'silero_vad.onnx'))) {
  extraResources.push({ from: 'vendor/models', to: 'models', filter: ['silero_vad.onnx'] });
}
// Optional: ship ffmpeg inside the installer only when vendor/ffmpeg-win exists (off by default,
// installers stay small; users can add ffmpeg later in-app via ffmpeg.install()).
if (process.env.S47_BUNDLE_FFMPEG === '1' && fs.existsSync(path.join(__dirname, 'vendor', 'ffmpeg-win'))) {
  extraResources.push({ from: 'vendor/ffmpeg-win', to: 'ffmpeg', filter: ['**/*', '!**/ffplay*'] });
}

/** App files inside app.asar (no source maps, no test-only bundles). */
const APP_FILES = ['package.json', 'out/**/*', '!out/**/*.map', '!out/asr-core.js', '!out/models.js', 'build/icon.png'];

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.anshul.studio47',
  productName: 'Studio47',
  copyright: 'Copyright (c) 2026 Anshul Rathaur',
  directories: { output: 'release', buildResources: 'build' },
  files: APP_FILES,
  // asarUnpack is matched against SOURCE paths, so the vendored Windows addon is listed by its
  // vendor/ path (it is copied to node_modules/sherpa-onnx-win-x64 by win.files below).
  asarUnpack: ['**/node_modules/sherpa-onnx-node/**', '**/node_modules/sherpa-onnx-*/**', 'vendor/sherpa-onnx-win-x64/**', 'out/extract.worker.js'],
  extraResources,
  npmRebuild: false, // sherpa-onnx-node is a prebuilt N-API addon
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }, { target: 'portable', arch: ['x64'] }],
    icon: 'build/icon.ico',
    signAndEditExecutable: true,
    // Platform `files` replace the top-level list, so repeat it here.
    files: [
      ...APP_FILES,
      { from: 'vendor/sherpa-onnx-win-x64', to: 'node_modules/sherpa-onnx-win-x64', filter: ['**/*'] },
      '!**/node_modules/sherpa-onnx-linux-*/**',
    ],
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    perMachine: false,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: 'Studio47',
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
    artifactName: '${productName} Setup ${version}.${ext}',
  },
  portable: { artifactName: '${productName} ${version}.${ext}' },
  linux: { target: ['dir'], icon: 'build/icon.png', category: 'AudioVideo' },
  // Required by the NSIS target (null provider crash otherwise). Never used for auto-update.
  publish: [{ provider: 'generic', url: 'https://updates.invalid/' }],
};
