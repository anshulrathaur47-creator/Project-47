#!/usr/bin/env node
// Browser tests for @s47/media in real Chromium (Playwright) with real WebCodecs.
// 1. Bundles test/browser/index.html + main.ts with Vite (workers and `?url` ffmpeg assets included).
// 2. Serves the bundle and ../../../../fixtures (with HTTP Range support, so UrlSource is exercised).
// 3. Runs each test in the page and verifies results against ffmpeg/ffprobe on the Node side.
// Usage: npm run test:browser -w @s47/media   (env: ONLY=name1,name2 to run a subset, KEEP=1 to keep outputs)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, statSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = resolve(HERE, '../../../../fixtures');
const DIST = join(HERE, 'dist');
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
let failures = 0;
const check = (name, cond, detail = '') => {
  if (cond) console.log(`  ok   ${name}${detail ? `  (${detail})` : ''}`);
  else { failures++; console.log(`  FAIL ${name}${detail ? `  (${detail})` : ''}`); }
};

// ---------------------------------------------------------------- build
const { build } = await import('vite');
await build({
  root: HERE, logLevel: 'warn', configFile: false,
  build: { outDir: DIST, emptyOutDir: true, target: 'esnext', minify: false, sourcemap: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 100000 },
  worker: { format: 'es' },
});
log('bundled');
// Rotated fixture (display matrix 90°) generated from cuts.mp4 next to the bundle (no new binary fixture in git).
execFileSync('ffmpeg', ['-v', 'error', '-y', '-display_rotation', '90', '-i', join(FIX, 'cuts.mp4'), '-c', 'copy', join(DIST, 'rot90.mp4')]);

// ---------------------------------------------------------------- server (static + Range)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.json': 'application/json', '.css': 'text/css' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  const file = p.startsWith('/fixtures/') ? join(FIX, normalize(p.slice(10))) : join(DIST, normalize(p === '/' ? '/index.html' : p));
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  const size = statSync(file).size;
  const type = MIME[extname(file)] ?? 'application/octet-stream';
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const s = range[1] ? Number(range[1]) : size - Number(range[2]);
    const e = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { 'content-type': type, 'content-length': e - s + 1, 'content-range': `bytes ${s}-${e}/${size}`, 'accept-ranges': 'bytes' });
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(file, { start: s, end: e }).pipe(res);
    return;
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

// ---------------------------------------------------------------- helpers (Node side)
const TMP = mkdtempSync(join(tmpdir(), 's47-media-'));
function ffprobe(file, extra = []) {
  const j = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', ...extra, file]).toString());
  return { v: j.streams.find((s) => s.codec_type === 'video'), a: j.streams.find((s) => s.codec_type === 'audio'), format: j.format };
}
function rawFrames(file, w, h, vf = '') {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `${vf}scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
  const n = w * h * 3, out = [];
  for (let o = 0; o + n <= buf.length; o += n) out.push(buf.subarray(o, o + n));
  return out;
}
function rawAudio(file) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}
const mad = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const fromB64 = (s) => Buffer.from(s, 'base64');
const REF = rawFrames(join(FIX, 'cuts.mp4'), 160, 90);
/**
 * Which reference frame(s) best match `rgb`; ok when the expected frame is (one of) the best and close.
 * The absolute floor (~7–12 mean abs diff) comes from Chromium vs ffmpeg YUV→RGB matrices and scalers on
 * untagged SD H.264; different shots differ by 40+, neighbouring frames of an animated shot by 1–5,
 * so "expected is the arg-min" is what proves frame exactness.
 */
function matchFrame(rgb, expected) {
  const d = REF.map((f) => mad(f, rgb));
  const best = d.indexOf(Math.min(...d));
  return { ok: d[expected] <= d[best] + 0.25 && d[expected] < 16, best, dExp: +d[expected].toFixed(2), dBest: +d[best].toFixed(2) };
}
const frameAt = (t) => Math.min(149, Math.max(0, Math.floor(t * 30 + 1e-6)));
const meanRgb = (b) => { let r = 0, g = 0, bl = 0; const n = b.length / 3; for (let i = 0; i < b.length; i += 3) { r += b[i]; g += b[i + 1]; bl += b[i + 2]; } return [r / n, g / n, bl / n].map(Math.round); };

// ---------------------------------------------------------------- browser
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));
await page.goto(base);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 });
log('page ready', await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]));
const run = async (name) => {
  const s = Date.now();
  try { const r = await page.evaluate((n) => window.__tests[n](), name); log(`${name} ran in ${Date.now() - s} ms`); return r; }
  catch (e) { failures++; log(`FAIL ${name} threw: ${String(e.message ?? e).split('\n')[0]}`); return null; }
};
const ONLY = process.env.ONLY?.split(',');
const want = (n) => !ONLY || ONLY.includes(n);

// ---- capabilities
if (want('capabilities')) {
  const c = await run('capabilities');
  if (c) {
    console.log('  capabilities:', JSON.stringify({ webcodecs: c.webcodecs, avc: c.avc1080x1920 && `${c.avc1080x1920.width}x${c.avc1080x1920.height} ${c.avc1080x1920.hardwareAcceleration}`, aacNative: c.aacNative, opus: c.opus, hevc: c.hevc1080x1920 }));
    check('WebCodecs present and AVC 1080x1920 encodable', c.webcodecs && !!c.avc1080x1920);
  }
}

// ---- export 2 s reel → ffprobe
async function verifyExport(name, r, exp) {
  if (!r) return;
  const file = join(TMP, `${name}.mp4`);
  writeFileSync(file, fromB64(r.mp4));
  const { v, a, format } = ffprobe(file);
  console.log(`  ${name}: ${r.size} bytes, video ${v?.codec_name} ${v?.width}x${v?.height} ${v?.r_frame_rate} frames=${v?.nb_read_frames}, audio ${a?.codec_name} ${a?.sample_rate} ch=${a?.channels}, encoders: ${JSON.stringify({ v: r.result.video.encoder ?? r.result.video.hardwareAcceleration, a: r.result.audio?.encoder })}`);
  check(`${name}: h264 ${exp.w}x${exp.h}`, v?.codec_name === 'h264' && v.width === exp.w && v.height === exp.h);
  check(`${name}: 30/1 fps, ${exp.frames} frames`, v?.r_frame_rate === '30/1' && Number(v.nb_read_frames) === exp.frames, `r=${v?.r_frame_rate} n=${v?.nb_read_frames}`);
  check(`${name}: aac 48 kHz stereo`, a?.codec_name === 'aac' && a.sample_rate === '48000' && a.channels === 2);
  check(`${name}: duration ≈ ${exp.frames / 30} s`, Math.abs(Number(format.duration) - exp.frames / 30) < 0.1, `${format.duration}`);
  check(`${name}: progress monotonic, ends at 1`, r.monotonic && r.lastProgress === 1 && r.progressCalls >= exp.frames);
  // Pixels: blue band on top, pink body, yellow text present.
  const fr = rawFrames(file, 54, 96, 'select=eq(n\\,' + Math.floor(exp.frames / 2) + '),')[0];
  const px = (x, y) => [fr[(y * 54 + x) * 3], fr[(y * 54 + x) * 3 + 1], fr[(y * 54 + x) * 3 + 2]];
  const near = (p, q, tol = 24) => p.every((c, i) => Math.abs(c - q[i]) <= tol);
  check(`${name}: image pixels (pink body, blue band)`, near(px(27, 80), [0xe0, 0x45, 0x7b]) && near(px(27, 5), [0x20, 0x50, 0xff], 30), `body=${px(27, 80)} top=${px(27, 5)}`);
  // Audio: tone at ~0.25 amplitude per channel (RMS ≈ 0.177).
  const pcm = rawAudio(file);
  let sl = 0, sr = 0; const n = pcm.length / 2;
  for (let i = 0; i < pcm.length; i += 2) { sl += pcm[i] * pcm[i]; sr += pcm[i + 1] * pcm[i + 1]; }
  const rl = Math.sqrt(sl / n), rr = Math.sqrt(sr / n);
  check(`${name}: audio tone RMS ≈ 0.177 both channels`, Math.abs(rl - 0.177) < 0.03 && Math.abs(rr - 0.177) < 0.03, `L=${rl.toFixed(3)} R=${rr.toFixed(3)}`);
  return { v, a };
}
if (want('exportReel')) {
  const r = await run('exportReel');
  await verifyExport('exportReel', r, { w: 1080, h: 1920, frames: 60 });
  if (r) check('exportReel: warnings', true, JSON.stringify(r.result.warnings));
}
if (want('exportAacFallback')) {
  const r = await run('exportAacFallback');
  if (r) check('AAC fallback: plan uses WASM AAC when native AAC is forced off', r.plan?.encoder === 'wasm' && r.result.audio?.encoder === 'wasm' && r.wasmRegistered, JSON.stringify({ plan: r.plan?.encoder, used: r.result.audio?.encoder }));
  await verifyExport('exportAacFallback', r, { w: 360, h: 640, frames: 60 });
}
if (want('exportFfmpegWasm')) {
  const r = await run('exportFfmpegWasm');
  if (r) check('ffmpeg.wasm fallback used (local core files)', r.result.video.encoder === 'ffmpeg-wasm');
  await verifyExport('exportFfmpegWasm', r, { w: 360, h: 640, frames: 30 });
}
if (want('exportCancel')) {
  const r = await run('exportCancel');
  if (r) check('export cancel → AbortError + sink.abort()', r.err === 'AbortError' && r.aborted, JSON.stringify(r));
}

// ---- probe
if (want('probe')) {
  const r = await run('probe');
  if (r) {
    const fp = r.viaBlob;
    console.log('  probe:', JSON.stringify({ ...fp, fingerprint: fp.fingerprint.slice(0, 14) + '…' }));
    check('probe cuts.mp4: video avc 640x360 30 fps 5 s, audio, rotation 0', fp.kind === 'video' && fp.codec === 'avc' && fp.width === 640 && fp.height === 360 && fp.fps === 30 && Math.abs(fp.duration - 5) < 0.05 && fp.hasAudio && fp.rotation === 0 && fp.canDecode && fp.vfr === false);
    const { createHash } = await import('node:crypto');
    const { readFileSync } = await import('node:fs');
    const bytes = readFileSync(join(FIX, 'cuts.mp4'));
    const sz = Buffer.alloc(8); sz.writeUInt32LE(bytes.length, 0);
    const ref = 's1:' + createHash('sha1').update(sz).update(bytes.subarray(0, 65536)).update(bytes.subarray(bytes.length - 65536)).digest('hex');
    check('fingerprint = sha1(size ‖ first/last 64 KB), Blob and URL agree', fp.fingerprint === ref && r.viaUrl.fingerprint === ref);
    check('probe via UrlSource (HTTP Range) matches Blob', r.viaUrl.duration === fp.duration && r.viaUrl.width === 640 && r.viaUrl.name === 'cuts.mp4');
    check('probe beat120.wav: audio pcm 44.1 kHz 8 s', r.wav.kind === 'audio' && r.wav.sampleRate === 44100 && Math.abs(r.wav.duration - 8) < 0.01 && /pcm/.test(r.wav.codec), JSON.stringify({ codec: r.wav.codec, d: r.wav.duration }));
    check('probe png: image 30x20', r.png.kind === 'image' && r.png.width === 30 && r.png.height === 20);
  }
}

// ---- frame provider
if (want('frameProvider')) {
  const r = await run('frameProvider');
  if (r) {
    const expectedMean = { 0.5: 'testsrc2', 1.5: 'smptebars', 3: 'mandelbrot', 4.5: 'pink grid' };
    for (const t of [0.5, 1.5, 3, 4.5]) {
      for (const mode of ['export', 'preview']) {
        const rgb = fromB64(r[`${mode}@${t}`]);
        const m = matchFrame(rgb, frameAt(t));
        check(`${mode} frame @${t}s is ${expectedMean[t]} (frame ${frameAt(t)})`, m.ok, `mean rgb ${meanRgb(rgb)} vs ref ${meanRgb(REF[frameAt(t)])}, d=${m.dExp}, best=${m.best}`);
      }
    }
    for (const { t, rgb } of r.exact) {
      const k = frameAt(t);
      const m = matchFrame(fromB64(rgb), k);
      check(`exact export frame t=${t.toFixed(4)} → #${k}`, m.ok, `d=${m.dExp} best=#${m.best} (${m.dBest})`);
    }
    const walkBad = r.walk.map((rgb, i) => ({ i: 40 + i, m: matchFrame(fromB64(rgb), 40 + i) })).filter((x) => !x.m.ok);
    check('sequential export walk frames 40..70 all exact', walkBad.length === 0, walkBad.map((x) => `#${x.i}→${x.m.best}`).join(' '));
    const playBad = r.play.map((rgb, i) => ({ k: frameAt(3 + (i * 15) / 30 * 0.5), m: null, rgb })).map((x) => ({ ...x, m: matchFrame(fromB64(x.rgb), x.k) })).filter((x) => !x.m.ok);
    check('preview playback frames correct', playBad.length === 0, playBad.map((x) => `#${x.k}→${x.m.best}`).join(' '));
    check('preview playback reuses one iterator (no per-frame seeks)', r.playStats.iteratorStarts <= 1 && r.playStats.seeks <= 1, JSON.stringify(r.playStats));
    const sl = matchFrame(fromB64(r.scrub.last.rgb), frameAt(r.scrub.last.t));
    check('scrub: 30 concurrent requests resolve, newest is exact, stale ones skipped', r.scrub.allResolved && sl.ok && r.scrub.stale > 0, `stale=${r.scrub.stale}`);
    const ig = [...fromB64(r.image.rgb)];
    check('image asset → ImageBitmap (green), missing → null', r.image.isBitmap && ig[1] > 240 && ig[0] < 10 && r.image.missing === null);
    console.log('  stats:', JSON.stringify(r.stats));
  }
}

// ---- rotated source
if (want('rotated')) {
  const r = await run('rotated');
  if (r) {
    const ROT = rawFrames(join(DIST, 'rot90.mp4'), 90, 160); // ffmpeg autorotates
    const best = (rgb) => { const d = ROT.map((f) => mad(f, rgb)); const b = d.indexOf(Math.min(...d)); return { b, d: d.map((x) => +x.toFixed(1)) }; };
    check('rotated probe: display 360x640, rotation 90/270', r.probe.width === 360 && r.probe.height === 640 && (r.probe.rotation === 90 || r.probe.rotation === 270), JSON.stringify(r.probe));
    check('rotated export frame upright 360x640', r.exportDims[0] === 360 && r.exportDims[1] === 640, JSON.stringify(r.exportDims));
    const e = best(fromB64(r.export)), h = best(fromB64(r.heldIntact)), p = best(fromB64(r.preview));
    const ok = (m, k) => m.d[k] <= m.d[m.b] + 0.25 && m.d[k] < 16;
    check('rotated export frame #17 matches ffmpeg (autorotated)', ok(e, 17) && e.b === 17, `best=#${e.b} d17=${e.d[17]}`);
    check('rotated export: frame held 5 calls ago still intact (#12)', ok(h, 12) && h.b === 12, `best=#${h.b} d12=${h.d[12]}`);
    check('rotated preview frame upright and matches #20', r.previewDims[0] === 360 && r.previewDims[1] === 640 && ok(p, 20), `dims=${r.previewDims} best=#${p.b} d20=${p.d[20]}`);
  }
}

// ---- export fps ≠ project fps
if (want('exportFps60')) {
  const r = await run('exportFps60');
  if (r) check('60 fps preset on a 30 fps project: every frame evaluated at its own time (no duplicates)', r.frames === 30 && r.distinctTimes === 30, JSON.stringify(r));
}

// ---- thumbs
if (want('thumbs')) {
  const r = await run('thumbs');
  if (r) {
    check('thumbs strip of cuts.mp4 = 10 frames at 160x90 (worker)', r.count === 10 && r.width === 160 && r.height === 90 && r.bitmapSizes.every(([w, h]) => w === 160 && h === 90), `${r.ms.toFixed(0)} ms`);
    const bad = r.rgb.map((rgb, i) => ({ t: r.times[i], m: matchFrame(fromB64(rgb), frameAt(r.times[i])) })).filter((x) => !x.m.ok);
    check('each thumb shows the frame at its bucket centre', bad.length === 0, bad.map((x) => `${x.t}→#${x.m.best}`).join(' '));
    check('direct (non-worker) thumbs', r.direct.count === 4 && r.direct.h === 48);
  }
}

// ---- waveform
if (want('waveform')) {
  const r = await run('waveform');
  if (r) {
    const beats = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5];
    const amp = (a, b) => { let m = 0; for (let i = Math.floor(a * 100); i < Math.ceil(b * 100); i++) m = Math.max(m, r.max[i] ?? 0, -(r.min[i] ?? 0)); return m; };
    const onBeat = beats.map((b) => amp(b, b + 0.06)), offBeat = beats.map((b) => amp(b + 0.32, b + 0.47));
    check('waveform: 100 buckets/s over 8 s at 44.1 kHz', r.buckets === 800 && r.sampleRate === 44100 && Math.abs(r.duration - 8) < 0.01);
    check('waveform: a peak at every beat, quiet between beats', onBeat.every((x) => x > 0.4) && offBeat.every((x) => x < 0.1), `on=${onBeat.map((x) => x.toFixed(2)).join(',')}`);
    check('waveform: downbeats (accented) are louder', [0, 4, 8, 12].every((i) => onBeat[i] > 1.3 * onBeat[i + 1]));
    // Onsets from the envelope line up with beats (±20 ms)
    const env = r.max.map((x, i) => Math.max(x, -r.min[i]));
    const onsets = []; for (let i = 0; i < env.length; i++) if (env[i] > 0.3 && (i === 0 || env[i - 1] <= 0.3) && (!onsets.length || i / 100 - onsets[onsets.length - 1] > 0.1)) onsets.push(i / 100);
    const { readFileSync } = await import('node:fs');
    const gold = JSON.parse(readFileSync(join(FIX, 'beat120.json'), 'utf8'));
    const hits = [...gold.beats, ...gold.hats].sort((a, b) => a - b);
    check('waveform: envelope onsets = the 16 kicks + 16 hats of beat120.json (±20 ms)', onsets.length === hits.length && onsets.every((o, i) => Math.abs(o - hits[i]) <= 0.02), `${onsets.length} onsets`);
    check('waveform: worker equals direct decode; progress reported', r.sameAsDirect && r.progressCalls > 0 && Math.abs(r.lastProgress - 1) < 1e-6);
    check('decodeAudioData fallback gives the same RMS envelope (resampled to 48 kHz)', Math.abs(r.webAudio.buckets - 800) <= 1 && r.webAudio.maxDiff < 0.05, JSON.stringify(r.webAudio));
    check('waveform of a video file (AAC track)', Math.abs(r.videoAudio.duration - 5) < 0.03 && r.videoAudio.peak > 0.02 && r.videoAudio.peak < 0.03, JSON.stringify(r.videoAudio));
  }
}

// ---- QC
if (want('qc')) {
  const r = await run('qc');
  if (r) {
    const br = r.black.stats.blackRuns;
    check('QC flags black1s.mp4 black segment ≈ 2.0–3.0 s', br.length === 1 && Math.abs(br[0][0] - 2) <= 0.04 && Math.abs(br[0][1] - 3) <= 0.04 && r.black.issues.some((i) => i.kind === 'black'), JSON.stringify(br));
    check('QC: cuts.mp4 has no black runs', r.cuts.stats.blackRuns.length === 0);
    const L = r.black.stats.loudness;
    const ff = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', join(FIX, 'black1s.mp4'), '-af', 'ebur128', '-f', 'null', '-']).stderr.toString();
    const refI = Number(ff.split('Integrated loudness:')[1]?.match(/I:\s+(-?[\d.]+)/)?.[1]);
    check('QC loudness (BS.1770) matches ffmpeg ebur128 within 0.3 LU', L && Math.abs(L.integrated - refI) < 0.3, L && `${L.integrated.toFixed(2)} LUFS vs ffmpeg ${refI}`);
    check('QC: no silence/clipping in fixture audio', r.black.stats.silenceRuns.length === 0 && r.black.stats.clipRuns === 0);
    console.log('  qc issues:', r.black.issues.map((i) => `${i.kind}:${i.message}`).join(' | '));
  }
}

await browser.close();
server.close();
if (!process.env.KEEP) rmSync(TMP, { recursive: true, force: true }); else log('outputs kept in', TMP);
const relevantErrors = consoleErrors.filter((e) => !/favicon/.test(e));
if (relevantErrors.length) console.log('page console errors:', relevantErrors.slice(0, 5));
log(failures ? `${failures} FAILED` : 'all browser tests passed');
process.exit(failures ? 1 : 0);
