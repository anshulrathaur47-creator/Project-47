#!/usr/bin/env node
/**
 * Unit tests for the Electron-free main-process modules (plain Node, no model needed):
 * word grouping, VAD segment padding/merging, HTTP Range parsing, export sinks, secret store,
 * model download edge cases (wrong resume offset, stalled connection, serialised operations).
 *
 *   node test/unit.mjs
 * The TypeScript sources are bundled on the fly with esbuild into a temp folder.
 */
import { build } from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's47-unit-'));
await build({
  entryPoints: ['asr-core', 'httpRange', 'exportSink', 'secrets', 'models', 'fsutil'].map((n) => path.join(root, 'src', `${n}.ts`)),
  outdir: tmp, bundle: true, platform: 'node', format: 'cjs', target: 'node22', external: ['electron', 'sherpa-onnx-node'], logLevel: 'warning',
});
const load = (n) => require(path.join(tmp, `${n}.js`));
const { groupWords, padAndMerge, parseWav, SAMPLE_RATE } = load('asr-core');
const { parseRange } = load('httpRange');
const { ExportSinks, isReservedWindowsName } = load('exportSink');
const { SecretStore } = load('secrets');
const { ModelStore, rangeStart } = load('models');
const { safeName } = load('fsutil');

let fails = 0;
let n = 0;
const eq = (name, got, want) => {
  n++;
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`}`);
};
const rejects = async (name, p, re) => {
  let msg = '';
  try { await p; } catch (e) { msg = String(e.message); }
  eq(name, re.test(msg) ? 'rejected as expected' : `resolved/other: ${msg}`, 'rejected as expected');
};

/* ---- groupWords --------------------------------------------------------------------- */
eq('groupWords basic ▁ boundaries + offset + e = next t / seg end',
  groupWords(['▁एक', '▁व', 'क्त', '▁था'], [0.04, 0.2, 0.3, 0.46], 10, 11),
  [{ w: 'एक', t: 10.04, e: 10.2 }, { w: 'वक्त', t: 10.2, e: 10.46 }, { w: 'था', t: 10.46, e: 11 }]);
eq('groupWords space token splits, lone ▁ is a boundary with no text, empties dropped',
  groupWords(['ab', ' ', 'c', 'd', '▁', 'e', ' ', ' '], [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7], 0, 1),
  [{ w: 'ab', t: 0, e: 0.2 }, { w: 'cd', t: 0.2, e: 0.5 }, { w: 'e', t: 0.5, e: 1 }]);
eq('groupWords first token without ▁ still starts a word; t is first NON-empty token',
  groupWords(['▁', 'x', 'y'], [0.1, 0.25, 0.3], 0, 0.5), [{ w: 'xy', t: 0.25, e: 0.5 }]);
eq('groupWords empty', groupWords([], [], 0, 1), []);
eq('groupWords missing timestamps fall back to last one',
  groupWords(['▁a', '▁b'], [0.5], 0, 2), [{ w: 'a', t: 0.5, e: 0.5 }, { w: 'b', t: 0.5, e: 2 }]);

/* ---- padAndMerge -------------------------------------------------------------------- */
const S = SAMPLE_RATE;
eq('padAndMerge pads 0.2 s and clamps to [0,total]',
  padAndMerge([{ start: 0.1 * S, end: 2 * S }], 3 * S), [{ start: 0, end: 2.2 * S }]);
eq('padAndMerge merges overlapping padded segments',
  padAndMerge([{ start: 1 * S, end: 2 * S }, { start: 2.3 * S, end: 3 * S }], 10 * S), [{ start: 0.8 * S, end: 3.2 * S }]);
const big = padAndMerge([{ start: 0, end: 20 * S }, { start: 20.2 * S, end: 40 * S }], 60 * S);
eq('padAndMerge never exceeds 30 s and never overlaps',
  big.every((s, i) => s.end - s.start <= 30 * S && (i === 0 || s.start >= big[i - 1].end)), true);
eq('padAndMerge with no speech: 30 s windows over the whole input',
  padAndMerge([], 65 * S).map((s) => [s.start / S, s.end / S]), [[0, 30], [30, 60], [60, 65]]);

/* ---- parseRange --------------------------------------------------------------------- */
eq('range a-b', parseRange('bytes=100-199', 1000), { start: 100, end: 199 });
eq('range open-ended a-', parseRange('bytes=100-', 1000), { start: 100, end: 999 });
eq('range suffix -n', parseRange('bytes=-7', 1000), { start: 993, end: 999 });
eq('range suffix larger than file', parseRange('bytes=-5000', 1000), { start: 0, end: 999 });
eq('range end clamped', parseRange('bytes=900-5000', 1000), { start: 900, end: 999 });
eq('range start past end -> 416', parseRange('bytes=1000-', 1000), 'invalid');
eq('range -0 -> 416', parseRange('bytes=-0', 1000), 'invalid');
eq('range on empty file -> 416', parseRange('bytes=0-', 0), 'invalid');
eq('no range -> 200', parseRange(null, 1000), null);
eq('multi-range ignored -> 200', parseRange('bytes=0-1,5-6', 1000), null);
eq('malformed ignored -> 200', parseRange('items=0-1', 1000), null);
eq('last<first ignored -> 200', parseRange('bytes=5-3', 1000), null);
eq('Content-Range start parse', [rangeStart('bytes 100-999/1000'), rangeStart('bytes */1000'), rangeStart(null)], [100, -1, -1]);

/* ---- safeName / reserved names ------------------------------------------------------ */
const bad = ['..', '.x', 'x.', 'a/b', 'CON', 'nul.json', 'com1', 'LPT9', '', 'x'.repeat(65)];
eq('safeName rejects traversal and Windows device names', bad.filter((b) => { try { safeName(b); return true; } catch { return false; } }), []);
eq('safeName accepts normal ids', ['proj_01', 'a.b-c', 'console'].map((s) => safeName(s)), ['proj_01', 'a.b-c', 'console']);
eq('isReservedWindowsName', ['CON.mp4', 'aux', 'Con1.mp4', 'video.mp4'].map(isReservedWindowsName), [true, true, false, false]);

/* ---- ExportSinks -------------------------------------------------------------------- */
{
  const dir = path.join(tmp, 'exports');
  const sinks = new ExportSinks(() => dir);
  const id = await sinks.create('out.mp4');
  await Promise.all([sinks.write(id, 3, Buffer.from('DEF')), sinks.write(id, 0, Buffer.from('ABC'))]);
  const p = await sinks.close(id);
  eq('sink out-of-order writes + close', [path.basename(p), fs.readFileSync(p, 'utf8'), fs.existsSync(p + '.part')], ['out.mp4', 'ABCDEF', false]);
  const id2 = await sinks.create('out.mp4');
  eq('sink unique name', path.basename(await sinks.close(id2)), 'out (2).mp4');
  await rejects('sink rejects CON.mp4', sinks.create('CON.mp4'), /^INVALID_ARG/);
  await rejects('sink rejects trailing dot', sinks.create('x.mp4.'), /^INVALID_ARG/);
  await rejects('sink rejects relative dir', sinks.create('y.mp4', 'rel/dir'), /^INVALID_ARG/);
  await rejects('sink rejects executable extension (.bat)', sinks.create('evil.bat'), /^INVALID_ARG: export extension/);
  await rejects('sink rejects .lnk', sinks.create('x.LNK'), /^INVALID_ARG: export extension/);
  await rejects('sink rejects no extension', sinks.create('noext'), /^INVALID_ARG: export extension/);
  eq('sink accepts .srt/.json/.MP4', [await sinks.create('a.srt'), await sinks.create('b.json'), await sinks.create('c.MP4')].every((x) => /^sink_/.test(x)), true);
  // A failed write poisons the sink: close must not publish a file with a hole.
  const id3 = await sinks.create('broken.mp4');
  await sinks.write(id3, 0, Buffer.from('ok'));
  await sinks.sinks.get(id3).fh.close(); // simulate the disk/handle failing under us
  await rejects('sink write failure -> IO', sinks.write(id3, 2, Buffer.from('xx')), /^IO: /);
  await rejects('sink later writes rejected', sinks.write(id3, 4, Buffer.from('yy')), /^IO: /);
  await rejects('sink close after failure -> IO', sinks.close(id3), /^IO: /);
  eq('sink failed export leaves no file', [fs.existsSync(path.join(dir, 'broken.mp4')), fs.existsSync(path.join(dir, 'broken.mp4.part'))], [false, false]);
  const id4 = await sinks.create('twice.mp4');
  const c1 = sinks.close(id4);
  await rejects('sink double close rejected', sinks.close(id4), /^(INVALID_ARG|NOT_FOUND)/);
  await c1;
  await rejects('sink unknown id', sinks.write('nope', 0, Buffer.from('x')), /^NOT_FOUND/);
}

/* ---- SecretStore -------------------------------------------------------------------- */
{
  const key = crypto.randomBytes(32);
  const fake = {
    isEncryptionAvailable: () => true,
    encryptString: (v) => { const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv); const b = Buffer.concat([c.update(v, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]); },
    decryptString: (b) => { const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); },
  };
  const file = path.join(tmp, 'secrets.json');
  const st = new SecretStore(file, fake);
  await Promise.all(Array.from({ length: 20 }, (_, i) => st.set(`k${i}`, `PLAIN-${i}-सीक्रेट`)));
  const got = await Promise.all(Array.from({ length: 20 }, (_, i) => st.get(`k${i}`)));
  eq('secrets: 20 concurrent sets all kept', got.every((v, i) => v === `PLAIN-${i}-सीक्रेट`), true);
  eq('secrets: no plain text on disk', fs.readFileSync(file, 'utf8').includes('PLAIN-'), false);
  const dels = await Promise.all([st.delete('k1'), st.delete('k2'), st.delete('k1')]);
  eq('secrets: concurrent deletes', [dels.filter(Boolean).length, await st.get('k1'), await st.get('k2'), await st.get('k3')], [2, null, null, 'PLAIN-3-सीक्रेट']);
  const off = new SecretStore(path.join(tmp, 's2.json'), { ...fake, isEncryptionAvailable: () => false });
  await rejects('secrets: no OS encryption -> ENCRYPTION_UNAVAILABLE (never plain text)', off.set('a', 'b'), /^ENCRYPTION_UNAVAILABLE/);
  eq('secrets: nothing written without encryption', fs.existsSync(path.join(tmp, 's2.json')), false);
  await rejects('secrets: bad name', st.set('../x', 'v'), /^INVALID_ARG/);
  // Ciphertext from another user/PC (DPAPI cannot decrypt) -> coded error, not a raw crash.
  const other = new SecretStore(file, { ...fake, decryptString: () => { throw new Error('Error while decrypting the ciphertext'); } });
  await rejects('secrets: undecryptable -> ENCRYPTION_UNAVAILABLE', other.get('k3'), /^ENCRYPTION_UNAVAILABLE: cannot decrypt/);
}

/* ---- parseWav ----------------------------------------------------------------------- */
{
  const wav = (fmt, ch, rate, bits, align, frames) => {
    const data = Buffer.alloc(frames * Math.max(align, 1));
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
    h.writeUInt16LE(fmt, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * align, 28); h.writeUInt16LE(align, 32); h.writeUInt16LE(bits, 34);
    h.write('data', 36); h.writeUInt32LE(data.length, 40);
    return { buf: Buffer.concat([h, data]), data };
  };
  const ok = wav(1, 2, 48000, 16, 4, 10);
  ok.data.writeInt16LE(16384, 0); ok.data.writeInt16LE(-16384, 2); ok.data.writeInt16LE(16384, 4); ok.data.writeInt16LE(16384, 6);
  const okBuf = Buffer.concat([ok.buf.subarray(0, 44), ok.data]);
  const r = parseWav(okBuf);
  eq('parseWav stereo 16-bit -> mono average', [r.sampleRate, r.samples.length, r.samples[0], r.samples[1]], [48000, 10, 0, 0.5]);
  let msg = '';
  try { parseWav(wav(1, 1, 16000, 16, 0, 4).buf); } catch (e) { msg = e.message; }
  eq('parseWav block align 0 -> INVALID_ARG (no infinite loop / crash)', /^INVALID_ARG: bad WAV header/.test(msg), true);
  msg = '';
  try { parseWav(wav(1, 0, 16000, 16, 2, 4).buf); } catch (e) { msg = e.message; }
  eq('parseWav 0 channels -> INVALID_ARG', /^INVALID_ARG/.test(msg), true);
}

/* ---- ModelStore: a queued second download does not fetch again ---------------------- */
{
  const r = path.join(tmp, 'm-installed');
  fs.mkdirSync(path.join(r, 'asr'), { recursive: true });
  for (const f of ['model.int8.onnx', 'tokens.txt', 'silero_vad.onnx', 'installed.json']) fs.writeFileSync(path.join(r, 'asr', f), 'x');
  let fetches = 0;
  const st = new ModelStore({ root: r, fetch: async () => { fetches++; throw new Error('offline'); }, extractWorker: '/nonexistent' });
  const res = await st.download('asr');
  eq('models: download when installed -> no network, installed status', [res.installed, fetches], [true, 0]);
}

/* ---- ModelStore edge cases (tiny fake archive, local HTTP server) ------------------- */
{
  const payload = crypto.randomBytes(200_000);
  const remote = { url: '', file: 'fake.tar.bz2', bytes: payload.length, sha256: crypto.createHash('sha256').update(payload).digest('hex') };
  let mode = 'normal';
  const server = http.createServer((req, res) => {
    const m = /^bytes=(\d+)-$/.exec(req.headers.range ?? '');
    const start = m ? Number(m[1]) : 0;
    if (mode === 'wrong-offset' && m) {
      res.writeHead(206, { 'Content-Range': `bytes 0-${payload.length - 1}/${payload.length}`, 'Content-Length': payload.length });
      res.end(payload); return;
    }
    if (mode === 'stall') {
      res.writeHead(m ? 206 : 200, { 'Content-Length': payload.length - start, ...(m ? { 'Content-Range': `bytes ${start}-${payload.length - 1}/${payload.length}` } : {}) });
      res.write(payload.subarray(start, start + 1000)); // then hang forever
      return;
    }
    res.writeHead(m ? 206 : 200, { 'Content-Length': payload.length - start, ...(m ? { 'Content-Range': `bytes ${start}-${payload.length - 1}/${payload.length}` } : {}) });
    res.end(payload.subarray(start));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  remote.url = `http://127.0.0.1:${server.address().port}/fake.tar.bz2`;
  const mk = (dir) => new ModelStore({
    root: dir, fetch: (u, i) => fetch(u, i), extractWorker: path.join(root, 'out', 'extract.worker.js'),
    bundledVad: path.join(tmp, 'vad.onnx'), archive: remote, vad: remote, forceJsExtract: true, stallTimeoutMs: 400,
  });
  fs.writeFileSync(path.join(tmp, 'vad.onnx'), 'x');
  const store = mk(path.join(tmp, 'm1'));
  const part = path.join(store.root, '.downloads', 'fake.tar.bz2.part');
  fs.mkdirSync(path.dirname(part), { recursive: true });

  // Wrong resume offset: must not append the whole file after our 5000 bytes.
  fs.writeFileSync(part, payload.subarray(0, 5000));
  mode = 'wrong-offset';
  await rejects('models: 206 at wrong offset -> NETWORK', store.download('asr'), /^NETWORK: .*wrong offset/);
  eq('models: wrong-offset partial discarded', fs.existsSync(part), false);

  // Stalled connection: fails with NETWORK, keeps the bytes received for resume.
  mode = 'stall';
  const t0 = Date.now();
  await rejects('models: stalled download -> NETWORK', store.download('asr'), /^NETWORK: .*stalled/);
  eq('models: stall detected quickly and partial kept', [Date.now() - t0 < 5000, fs.statSync(part).size], [true, 1000]);

  // Operations are serialised: remove() waits for the running download to finish.
  const order = [];
  const d = store.download('asr').then(() => order.push('download-ok'), (e) => order.push(`download:${e.message.split(':')[0]}`));
  const r = store.remove('asr').then(() => order.push('remove'));
  await Promise.all([d, r]);
  eq('models: remove waits for running download', order, ['download:NETWORK', 'remove']);

  // Resume works after the stall: normal server, verify passes, extraction then fails (fake archive) with IO.
  mode = 'normal';
  fs.mkdirSync(path.dirname(part), { recursive: true });
  fs.writeFileSync(part, payload.subarray(0, 1000));
  await rejects('models: resume + sha256 ok, fake archive fails at extract with IO', store.download('asr'), /^IO: extract failed/);
  eq('models: verified archive kept for retry (no re-download)', fs.statSync(part).size, payload.length);
  await rejects('models: unknown id', store.download('nope'), /^INVALID_ARG/);
  await rejects('models: relative import path', store.import('asr', 'rel/model'), /^INVALID_ARG/);
  server.closeAllConnections?.();
  server.close();
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `UNIT FAIL ${fails}/${n}` : `UNIT PASS ${n}/${n}`);
process.exit(fails ? 1 : 0);
