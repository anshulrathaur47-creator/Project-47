// Bundle src/ into ONE self-contained HTML page (fonts embedded) that renders any frame with renderAt(t).
// usage: node build.mjs [--audio]   -> build/claude-editing.html   (--audio embeds build/audio.wav for live preview)
import { build } from 'esbuild';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { execFileSync } from 'child_process';

mkdirSync('build', { recursive: true });
const res = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', loader: { '.json': 'json' }, logLevel: 'warning' });
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const b64 = f => readFileSync(f).toString('base64');
let css = '';
for (const [w, f] of [[600, 'Poppins-SemiBold'], [700, 'Poppins-Bold'], [800, 'Poppins-ExtraBold'], [900, 'Poppins-Black']])
  css += `@font-face{font-family:'Poppins';font-weight:${w};src:url(data:font/ttf;base64,${b64(`fonts/${f}.ttf`)}) format('truetype')}`;
for (const w of [400, 500, 600, 700, 800])
  css += `@font-face{font-family:'Inter';font-weight:${w};src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff2`)}) format('woff2')}`;
css += `@font-face{font-family:'JBMono';font-weight:100 800;src:url(data:font/ttf;base64,${b64('fonts/JetBrainsMono-VF.ttf')}) format('truetype')}`;
let audio = '';
if (process.argv.includes('--audio') && existsSync('build/audio.wav')) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'build/audio.wav', '-c:a', 'aac', '-b:a', '128k', 'build/audio.m4a']);
  audio = `<audio id="snd" preload="auto" src="data:audio/mp4;base64,${b64('build/audio.m4a')}"></audio>`;
}
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Claude se Video Editing</title>
<style>${css}html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh;object-fit:contain}
#ui{position:fixed;left:12px;bottom:10px;font:12px system-ui;color:#bbb}</style></head>
<body><canvas id="c" width="1920" height="1080"></canvas><div id="ui"></div>${audio}<script>${js}</script></body></html>`;
writeFileSync('build/claude-editing.html', html);
console.log(`built build/claude-editing.html ${(html.length / 1048576).toFixed(1)} MB`);

// sound cue list for audio/mix.py, taken from the same scene timings as the picture
const sc = await build({ entryPoints: ['src/scenes.js'], bundle: true, format: 'esm', platform: 'node', write: false, loader: { '.json': 'json' }, logLevel: 'warning' });
const mod = await import('data:text/javascript;base64,' + Buffer.from(sc.outputFiles[0].text).toString('base64'));
const ev = [...mod.SFX].sort((a, b) => a.t - b.t);
writeFileSync('build/sfx.json', JSON.stringify({ duration: mod.DURATION, events: ev, music: mod.MUSIC }, null, 0));
console.log(`sfx cues: ${ev.length}, duration ${mod.DURATION.toFixed(1)} s`);
