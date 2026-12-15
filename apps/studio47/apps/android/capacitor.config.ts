import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Studio47 Android shell.
 * webDir defaults to the real web build (../web/dist). scripts/build-apk.sh sets
 * S47_WEB_DIR=test-web when the web app has not been built yet, so packaging can be
 * tested with the placeholder page.
 */
const webDir = process.env.S47_WEB_DIR || '../web/dist';

const config: CapacitorConfig = {
  appId: 'com.anshul.studio47',
  appName: 'Studio47',
  webDir,
  backgroundColor: '#0b0614',
  server: {
    androidScheme: 'https',
  },
  android: {
    // WebCodecs needs Chromium 94+. Capacitor shows its error page on older WebViews.
    minWebViewVersion: 94,
    backgroundColor: '#0b0614',
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: process.env.S47_WEBVIEW_DEBUG === '1',
  },
};

export default config;
