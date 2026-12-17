// Node-side unit tests for @s47/media (pure logic). Browser behaviour (WebCodecs decode/encode,
// OffscreenCanvas, AudioContext) is covered by test/browser/run.mjs in real Chromium.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyCommands, createProject, sequentialIds, createRegistries, type Command, type Project } from '@s47/core';
import {
  LruMap, sha1Js, sha1Hex, toHex, fingerprint, FINGERPRINT_EDGE, snapFps, applyWrite, BlobSink, sinkToWritableStream, fileSystemWritableSink,
  videoLadder, planVideoEncoder, planAudioEncoder, alignUp, EXPORT_PRESETS, getPreset, listPresets, exportFilename, slugify, fitBitrateToSize,
  estimateBytes, resolveExportSettings, kWeightingFilters, measureLoudness, LoudnessMeter, blackRatio, detectBlackRuns, SilenceDetector,
  ClipDetector, checkSafeZones, checkHandle, PeakBuilder, computePeaks, downsamplePeaks, peaksToBuffer, peaksFromBuffer, peakIndexAt,
  WaveformCache, thumbTimes, conformPlanar, encodeWav, loadFfmpegWasm, pickNativeEncoder, nativeTranscodeArgs, parseFfmpegProgress,
  rateControlArgs, exposeWorker, RpcClient, inputName, readRange, inputSize, registerAll, assetFromProbe,
  exportEvalProject, isVfrTimestamps,
} from '../src/index.ts';
import { evaluate } from '@s47/core';

const FIX = join(dirname(fileURLToPath(import.meta.url)), '../../../fixtures');

describe('util', () => {
  it('sha1Js matches node crypto (incl. block boundaries)', async () => {
    for (const n of [0, 1, 55, 56, 63, 64, 65, 1000, 70_000]) {
      const d = new Uint8Array(n).map((_, i) => (i * 31 + 7) & 255);
      const ref = createHash('sha1').update(d).digest('hex');
      expect(toHex(sha1Js(d))).toBe(ref);
      expect(await sha1Hex(d)).toBe(ref);
    }
  });
  it('LruMap evicts least-recently-used and reports evictions', () => {
    const ev: number[] = [];
    const m = new LruMap<number, string>(2, (k) => ev.push(k));
    m.set(1, 'a').set(2, 'b'); m.get(1); m.set(3, 'c');
    expect([...m.entries()].map(([k]) => k)).toEqual([1, 3]);
    expect(ev).toEqual([2]);
    m.set(1, 'z'); expect(ev).toEqual([2, 1]); // replaced value is released
    m.clear(); expect(m.size).toBe(0);
    expect(() => new LruMap(0)).toThrow();
  });
  it('fingerprint = sha1(size u64 LE ‖ head 64 KB ‖ tail 64 KB)', async () => {
    const bytes = new Uint8Array(300_000).map((_, i) => (i * 13) & 255);
    const blob = new Blob([bytes]);
    const sz = new Uint8Array(8); new DataView(sz.buffer).setUint32(0, bytes.length, true);
    const ref = createHash('sha1').update(sz).update(bytes.subarray(0, FINGERPRINT_EDGE)).update(bytes.subarray(bytes.length - FINGERPRINT_EDGE)).digest('hex');
    expect(await fingerprint(blob)).toBe('s1:' + ref);
    expect(await fingerprint(bytes)).toBe('s1:' + ref);
    // small file: hashed whole
    const small = bytes.subarray(0, 100_000);
    const sz2 = new Uint8Array(8); new DataView(sz2.buffer).setUint32(0, small.length, true);
    expect(await fingerprint(small)).toBe('s1:' + createHash('sha1').update(sz2).update(small).digest('hex'));
    // real fixture is stable across Blob and bytes
    const f = readFileSync(join(FIX, 'cuts.mp4'));
    expect(await fingerprint(new Blob([f]))).toBe(await fingerprint(new Uint8Array(f)));
  });
  it('URL inputs use HEAD / Range', async () => {
    const data = new Uint8Array(1000).map((_, i) => i & 255);
    const fakeFetch = (async (_u: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') return new Response(null, { headers: { 'content-length': '1000' } });
      const m = String((init?.headers as Record<string, string>)?.Range ?? '').match(/bytes=(\d+)-(\d+)/);
      const s = Number(m![1]), e = Number(m![2]) + 1;
      return new Response(data.slice(s, e), { status: 206, headers: { 'content-range': `bytes ${s}-${e - 1}/1000` } });
    }) as typeof fetch;
    expect(await inputSize('http://x/a.mp4', fakeFetch)).toBe(1000);
    expect([...(await readRange('http://x/a.mp4', 10, 14, fakeFetch))]).toEqual([10, 11, 12, 13]);
    expect(inputName('http://x/dir/My%20Clip.mp4?x=1')).toBe('My Clip.mp4');
  });
  it('snapFps snaps NTSC rates', () => {
    expect(snapFps(29.97002997)).toBe(29.97);
    expect(snapFps(30.0004)).toBe(30);
    expect(snapFps(27.3)).toBe(27.3);
    expect(snapFps(0)).toBe(0);
  });
  it('assetFromProbe keeps only contract fields', () => {
    const a = assetFromProbe({ kind: 'video', name: 'x.mp4', size: 1, fingerprint: 's1:ab', duration: 5, width: 640, height: 360, fps: 30, hasAudio: true, codec: 'avc', rotation: 0 }, { id: 'a1', uri: { scheme: 'opfs', path: 'media/a1.mp4' } });
    expect(a).toEqual({ id: 'a1', kind: 'video', name: 'x.mp4', uri: { scheme: 'opfs', path: 'media/a1.mp4' }, fingerprint: 's1:ab', duration: 5, width: 640, height: 360, fps: 30, hasAudio: true });
  });
  it('registerAll registers nothing', () => {
    const r = createRegistries(); registerAll(r);
    expect(r.effects.list().length + r.transitions.list().length + r.captionStyles.list().length).toBe(0);
  });
});

describe('sinks', () => {
  it('applyWrite merges overlapping positional writes (later wins)', () => {
    const segs: { start: number; data: Uint8Array }[] = [];
    applyWrite(segs, 0, new Uint8Array([1, 1, 1, 1]));
    applyWrite(segs, 4, new Uint8Array([2, 2, 2, 2]));
    applyWrite(segs, 2, new Uint8Array([9, 9, 9])); // patch across the boundary (moov rewrite)
    const flat: number[] = [];
    for (const s of segs) flat.push(...s.data);
    expect(flat).toEqual([1, 1, 9, 9, 9, 2, 2, 2]);
  });
  it('BlobSink builds the file and zero-fills gaps', async () => {
    const s = new BlobSink();
    s.write(0, new Uint8Array([1, 2])); s.write(4, new Uint8Array([5])); s.write(1, new Uint8Array([7]));
    expect(s.size).toBe(5);
    s.close();
    expect([...new Uint8Array(await s.blob.arrayBuffer())]).toEqual([1, 7, 0, 0, 5]);
    const a = new BlobSink(); a.abort(); expect(() => a.blob).toThrow(/aborted/);
  });
  it('sinkToWritableStream forwards writes and counts bytes', async () => {
    const got: [number, number][] = [];
    let end = 0;
    const ws = sinkToWritableStream({ write: (p, c) => { got.push([p, c.length]); }, close: () => {} }, (e) => { end = e; });
    const w = ws.getWriter();
    await w.write({ type: 'write', position: 0, data: new Uint8Array(10) });
    await w.write({ type: 'write', position: 2, data: new Uint8Array(3) });
    await w.close();
    expect(got).toEqual([[0, 10], [2, 3]]);
    expect(end).toBe(10);
  });
  it('fileSystemWritableSink adapts OPFS streams', async () => {
    const calls: unknown[] = [];
    const s = fileSystemWritableSink({ write: async (d) => { calls.push(d.position); }, close: async () => { calls.push('close'); } });
    await s.write(42, new Uint8Array(1)); await s.close();
    expect(calls).toEqual([42, 'close']);
  });
});

describe('capabilities ladder', () => {
  it('ladder: prefer-hardware → no-preference → 1088 aligned', () => {
    expect(videoLadder({ width: 1080, height: 1920 }).map((s) => `${s.width}x${s.height}:${s.hardwareAcceleration}`)).toEqual([
      '1080x1920:prefer-hardware', '1080x1920:no-preference', '1088x1920:prefer-hardware', '1088x1920:no-preference',
    ]);
    expect(videoLadder({ width: 1088, height: 1920 })).toHaveLength(2);
    expect(alignUp(1080)).toBe(1088);
  });
  it('retries with alignment when 1080 is rejected', async () => {
    const plan = await planVideoEncoder({ codec: 'avc', width: 1080, height: 1920, fps: 30, bitrate: 1e7 }, async (_c, o) => o.width % 16 === 0);
    expect(plan).toMatchObject({ width: 1088, height: 1920, aligned: true, step: 2, hardwareAcceleration: 'prefer-hardware' });
    expect(plan!.attempts.map((a) => a.ok)).toEqual([false, false, true]);
    expect(await planVideoEncoder({ codec: 'avc', width: 1080, height: 1920, fps: 30, bitrate: 1e7 }, async () => { throw new Error('x'); })).toBeNull();
  });
  it('audio: native AAC, else WASM AAC is registered, else Opus', async () => {
    let reg = 0;
    expect((await planAudioEncoder({}, { probe: async () => true, registerAac: () => reg++ }))!.encoder).toBe('native');
    expect(reg).toBe(0);
    const wasm = await planAudioEncoder({}, { probe: async () => false, registerAac: () => reg++, verify: async (c) => c === 'aac' });
    expect(wasm).toMatchObject({ codec: 'aac', encoder: 'wasm' });
    expect(reg).toBe(1);
    expect((await planAudioEncoder({}, { probe: async () => false, registerAac: () => {}, verify: async (c) => c === 'opus' }))!.codec).toBe('opus');
    expect(await planAudioEncoder({}, { probe: async () => false, registerAac: () => {}, verify: async () => false })).toBeNull();
  });
});

describe('presets', () => {
  it('has the BRIEF presets with the reels default at 10/14 Mbps', () => {
    const r = getPreset('reels_1080x1920_30')!;
    expect([r.width, r.height, r.fps, r.videoBitrate, r.maxBitrate, r.codec]).toEqual([1080, 1920, 30, 10_000_000, 14_000_000, 'avc']);
    for (const id of ['whatsapp_status', 'yt_1080p', 'square_1080', '4x5_1080x1350', 'shorts']) expect(EXPORT_PRESETS[id]).toBeTruthy();
    expect(getPreset('yt_1080p')).toMatchObject({ width: 1920, height: 1080, aspect: '16:9' });
    expect(getPreset('4x5_1080x1350')).toMatchObject({ width: 1080, height: 1350 });
    expect(listPresets().every((p) => p.width % 2 === 0 && p.height % 2 === 0 && p.maxBitrate >= p.videoBitrate)).toBe(true);
    // 60 s reel ≈ 80 MB, under 100 MB
    expect(estimateBytes(r, 60) / 1e6).toBeGreaterThan(70);
    expect(estimateBytes(r, 60)).toBeLessThan(100 * 1024 * 1024);
  });
  it('fits WhatsApp Status under 16 MB', () => {
    const w = getPreset('whatsapp_status')!;
    const f = fitBitrateToSize(w, 30, w.maxBytes);
    expect(estimateBytes(f, 30)).toBeLessThanOrEqual(16 * 1024 * 1024);
    const long = fitBitrateToSize(getPreset('reels_1080x1920_30')!, 120, 100 * 1024 * 1024);
    expect(long.videoBitrate).toBeLessThan(10_000_000);
    expect(estimateBytes(long, 120)).toBeLessThanOrEqual(100 * 1024 * 1024);
  });
  it('file name YYYY-MM-DD_<slug>_vN.mp4', () => {
    const d = new Date(2026, 11, 5);
    expect(exportFilename({ name: 'Toba Toba Reel!', version: 2 }, d)).toBe('2026-12-05_toba-toba-reel_v3.mp4');
    expect(exportFilename('Café  Nights', d, 1)).toBe('2026-12-05_cafe-nights_v1.mp4');
    expect(slugify('दिल का दर्द')).toBe('दिल-का-दर्द');
    expect(slugify('***')).toBe('project');
  });
  it('resolveExportSettings: id, project defaults, overrides', () => {
    const p = createProject({ name: 'x' });
    expect(resolveExportSettings(p).width).toBe(1080);
    expect(resolveExportSettings(p, 'square_1080').height).toBe(1080);
    expect(resolveExportSettings(p, { fps: 60 }).fps).toBe(60);
    expect(() => resolveExportSettings(p, 'nope')).toThrow();
  });
});

describe('loudness (BS.1770)', () => {
  const sine = (sr: number, f: number, amp: number, secs: number) => Float32Array.from({ length: Math.round(sr * secs) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / sr));
  it('K-weighting matches the spec coefficients at 48 kHz', () => {
    const [s, h] = kWeightingFilters(48000);
    expect(s.b0).toBeCloseTo(1.53512485958697, 9); expect(s.b1).toBeCloseTo(-2.69169618940638, 9); expect(s.b2).toBeCloseTo(1.19839281085285, 9);
    expect(s.a1).toBeCloseTo(-1.69065929318241, 9); expect(s.a2).toBeCloseTo(0.73248077421585, 9);
    expect(h.a1).toBeCloseTo(-1.99004745483398, 9); expect(h.a2).toBeCloseTo(0.99007225036621, 9);
  });
  it('997 Hz sine at −20 dBFS in both channels reads −20.0 LUFS (EBU 3341 style)', () => {
    for (const sr of [48000, 44100]) {
      const a = Math.pow(10, -20 / 20);
      const r = measureLoudness([sine(sr, 997, a, 10), sine(sr, 997, a, 10)], sr);
      expect(r.integrated).toBeCloseTo(-20, 1);
      expect(r.samplePeakDb).toBeCloseTo(-20, 1);
    }
  });
  it('gating ignores silence; streaming equals one-shot', () => {
    const sr = 48000, a = 0.1;
    const tone = sine(sr, 1000, a, 5);
    const withSilence = new Float32Array(sr * 15); withSilence.set(tone, sr * 5);
    const r1 = measureLoudness([tone], sr), r2 = measureLoudness([withSilence], sr);
    // Ungated, 10 s of silence would pull it down by 4.8 LU; gated, only the edge blocks differ.
    expect(Math.abs(r2.integrated - r1.integrated)).toBeLessThan(0.5);
    const m = new LoudnessMeter(sr, 1);
    for (let i = 0; i < withSilence.length; i += 4321) m.push([withSilence.subarray(i, i + 4321)]);
    expect(m.result().integrated).toBeCloseTo(r2.integrated, 6);
    expect(measureLoudness([new Float32Array(sr)], sr).integrated).toBe(-Infinity);
  });
});

describe('QC detectors', () => {
  it('blackRatio + detectBlackRuns', () => {
    const black = new Uint8ClampedArray(64 * 4).fill(0); for (let i = 3; i < black.length; i += 4) black[i] = 255;
    const grey = new Uint8ClampedArray(64 * 4).fill(128);
    expect(blackRatio(black).ratio).toBe(1); expect(blackRatio(grey).ratio).toBe(0);
    const fps = 30, ratios: number[] = [], times: number[] = [];
    for (let i = 0; i < 150; i++) { times.push(i / fps); ratios.push(i >= 60 && i < 90 ? 1 : 0.1); }
    expect(detectBlackRuns(ratios, times, 1 / fps)).toEqual([[2, 3]]);
    ratios.fill(0.1); ratios[10] = 1; // single black frame is ignored (< 0.5 s)
    expect(detectBlackRuns(ratios, times, 1 / fps)).toEqual([]);
    ratios.fill(1, 140); // black tail runs to the end
    expect(detectBlackRuns(ratios, times, 1 / fps, { minDuration: 0.2 })).toEqual([[4.667, 5]]);
  });
  it('SilenceDetector finds a 2 s gap; ClipDetector counts runs', () => {
    const sr = 8000, x = new Float32Array(sr * 6);
    for (let i = 0; i < x.length; i++) x[i] = i >= 2 * sr && i < 4 * sr ? 0 : 0.3 * Math.sin(i / 3);
    const s = new SilenceDetector(sr); s.push([x.subarray(0, 12345)]); s.push([x.subarray(12345)]);
    const runs = s.finish();
    expect(runs).toHaveLength(1);
    expect(runs[0][0]).toBeCloseTo(2, 1); expect(runs[0][1]).toBeCloseTo(4, 1);
    const c = new ClipDetector(sr); const y = new Float32Array(100); y.fill(1, 10, 15); y.fill(-1, 50, 52);
    c.push([y]);
    expect(c.clipped).toBe(7); expect(c.runs).toBe(1);
  });
  it('safe zones and handle check', () => {
    const ids = sequentialIds('q');
    let p = createProject({ name: 'qc', now: 0, newId: ids });
    const text = p.tracks.find((t) => t.kind === 'text')!;
    const cmds: Command[] = [
      { type: 'clip.add', label: '', payload: { trackId: text.id, start: 0, clip: { type: 'text', duration: 2, text: 'low', styleId: 'x', effects: [], transform: { x: 0.5, y: 0.95, scale: 1, rotation: 0 } } } },
      { type: 'clip.add', label: '', payload: { trackId: text.id, start: 2, clip: { type: 'text', duration: 2, text: 'ok', styleId: 'x', effects: [], transform: { x: 0.5, y: 0.6, scale: 1, rotation: 0 } } } },
      { type: 'clip.add', label: '', payload: { trackId: text.id, start: 4, clip: { type: 'text', duration: 2, text: 'drifts up', styleId: 'x', effects: [], transform: { x: 0.5, y: { kf: [{ t: 0, v: 0.5, ease: 'linear' }, { t: 2, v: 0.02, ease: 'linear' }] }, scale: 1, rotation: 0 } } } },
    ];
    const r = applyCommands(p, cmds, { now: 0, newId: ids });
    expect(r.result.ok).toBe(true);
    p = r.project as Project;
    const issues = checkSafeZones(p);
    expect(issues).toHaveLength(2);
    expect(issues[0].message).toMatch(/neeche/);
    expect(issues[1].message).toMatch(/upar/);
    // with a measurer, a centred box whose bottom pokes into the caption zone is flagged
    const measured = checkSafeZones(p, { measure: (c) => (c.type === 'text' && c.text === 'ok' ? { x: 0.2, y: 0.6, w: 0.6, h: 0.25 } : { x: 0.3, y: 0.5, w: 0.4, h: 0.05 }) });
    expect(measured.map((i) => i.message)).toEqual([expect.stringMatching(/neeche/)]);
    expect(checkHandle(p)).toHaveLength(1);
    const withHandle = applyCommands(p, [{ type: 'clip.add', label: '', payload: { trackId: text.id, start: 6, clip: { type: 'text', duration: 1, text: '@anshul_rathaur47', styleId: 'x', effects: [] } } }], { now: 0, newId: ids });
    expect(checkHandle(withHandle.project)).toHaveLength(0);
  });
});

describe('waveform peaks', () => {
  it('PeakBuilder streams identically to one-shot and keeps min/max', () => {
    const sr = 1000, n = 2500;
    const l = Float32Array.from({ length: n }, (_, i) => Math.sin(i / 7)), r = Float32Array.from({ length: n }, (_, i) => 0.5 * Math.cos(i / 5));
    const one = computePeaks([l, r], sr, { bucketsPerSecond: 10 });
    const b = new PeakBuilder(sr, 100, 2);
    for (let i = 0; i < n; i += 333) b.push([l.subarray(i, i + 333), r.subarray(i, i + 333)]);
    const st = b.finish();
    expect(one.min.length).toBe(25);
    expect([...st.max]).toEqual([...one.max]);
    expect([...st.rms]).toEqual([...one.rms]);
    expect(Math.max(...one.max)).toBeLessThanOrEqual(1);
    expect(one.duration).toBe(2.5);
    const d = downsamplePeaks(one, 5);
    expect(d.min.length).toBe(5); expect(d.bucketsPerSecond).toBe(2);
    expect(d.max[0]).toBe(Math.max(...one.max.subarray(0, 5)));
    expect(peakIndexAt(one, 1.05)).toBe(10);
  });
  it('serialises and caches', async () => {
    const p = computePeaks([Float32Array.from({ length: 480 }, (_, i) => (i % 10) / 10)], 48000, { bucketsPerSecond: 1000 });
    const q = peaksFromBuffer(peaksToBuffer(p))!;
    expect([...q.max]).toEqual([...p.max]); expect(q.sampleRate).toBe(48000);
    expect(peaksFromBuffer(new ArrayBuffer(40))).toBeUndefined();
    const store = new Map<string, unknown>();
    const kv = { get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => { store.set(k, v); } };
    let computed = 0;
    const c1 = new WaveformCache(kv);
    const key = WaveformCache.key('s1:abc');
    const [a, b] = await Promise.all([c1.get(key, async () => { computed++; return p; }), c1.get(key, async () => { computed++; return p; })]);
    expect(a).toBe(b); expect(computed).toBe(1);
    const c2 = new WaveformCache(kv); // new session: served from the KV
    expect((await c2.get(key, async () => { computed++; return p; })).max.length).toBe(p.max.length);
    expect(computed).toBe(1);
  });
  it('thumbTimes are bucket centres', () => {
    expect(thumbTimes(0, 5, 10)).toEqual([0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25, 3.75, 4.25, 4.75]);
  });
});

describe('audio conform + WAV', () => {
  it('pads/trims, duplicates mono, resamples 44.1 → 48 kHz preserving a tone', () => {
    const out = conformPlanar({ sampleRate: 48000, channels: [new Float32Array([1, 2, 3])] }, 48000, 2, 5);
    expect([...out[0]]).toEqual([1, 2, 3, 0, 0]); expect([...out[1]]).toEqual([1, 2, 3, 0, 0]);
    const sr = 44100, f = 1000;
    const tone = Float32Array.from({ length: sr }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / sr));
    const [rs] = conformPlanar({ sampleRate: sr, channels: [tone] }, 48000, 1, 48000);
    let err = 0;
    for (let i = 1000; i < 47000; i++) err = Math.max(err, Math.abs(rs[i] - 0.5 * Math.sin((2 * Math.PI * f * i) / 48000)));
    expect(err).toBeLessThan(5e-3);
  });
  it('encodeWav writes a valid 16-bit header', () => {
    const w = encodeWav({ sampleRate: 48000, channels: [new Float32Array([0, 1]), new Float32Array([-1, 0.5])] });
    const dv = new DataView(w.buffer);
    expect(String.fromCharCode(...w.subarray(0, 4))).toBe('RIFF');
    expect(dv.getUint16(22, true)).toBe(2); expect(dv.getUint32(24, true)).toBe(48000); expect(dv.getUint32(40, true)).toBe(8);
    expect([dv.getInt16(44, true), dv.getInt16(46, true), dv.getInt16(48, true), dv.getInt16(50, true)]).toEqual([0, -32768, 32767, 16384]);
  });
});

describe('ffmpeg', () => {
  it('ffmpeg.wasm refuses CDN URLs and missing assets', async () => {
    await expect(loadFfmpegWasm({ coreURL: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core/dist/esm/ffmpeg-core.js', wasmURL: '/x.wasm' })).rejects.toThrow(/CDN/);
    await expect(loadFfmpegWasm({ coreURL: '', wasmURL: '' })).rejects.toThrow(/local/);
  });
  it('native encoder pick + args', () => {
    expect(pickNativeEncoder('avc', ['libx264', 'h264_qsv'])).toBe('h264_qsv');
    expect(pickNativeEncoder('hevc', ['libx264'])).toBeUndefined();
    const s = { width: 1080, height: 1920, fps: 30, videoBitrate: 10e6, maxBitrate: 14e6, audioBitrate: 192e3 };
    const args = nativeTranscodeArgs({ input: 'in.mp4', output: 'out.mp4', settings: s, encoder: 'h264_nvenc' });
    expect(args).toContain('h264_nvenc'); expect(args).toContain('+faststart');
    expect(args.join(' ')).toContain('-maxrate 14000000');
    expect(rateControlArgs('libx264', s)).toContain('high');
    expect(nativeTranscodeArgs({ input: 'a', output: 'b.mov', settings: s, encoder: 'prores_ks' })).toContain('pcm_s16le');
  });
  it('parses -progress blocks', () => {
    expect(parseFfmpegProgress('frame=120\nout_time_us=4000000\nspeed=2.5x\nprogress=continue')).toEqual({ outTimeSec: 4, frame: 120, speed: 2.5, done: false });
    expect(parseFfmpegProgress('out_time=00:01:02.50\nprogress=end').outTimeSec).toBeCloseTo(62.5);
    expect(parseFfmpegProgress('progress=end').done).toBe(true);
  });
});

describe('worker RPC', () => {
  function pair() {
    const a: ((e: MessageEvent) => void)[] = [], b: ((e: MessageEvent) => void)[] = [];
    const worker = { addEventListener: (_: 'message', f: (e: MessageEvent) => void) => a.push(f), postMessage: (m: unknown) => queueMicrotask(() => b.forEach((f) => f({ data: m } as MessageEvent))), terminate() {} };
    const scope = { addEventListener: (_: 'message', f: (e: MessageEvent) => void) => b.push(f), postMessage: (m: unknown) => queueMicrotask(() => a.forEach((f) => f({ data: m } as MessageEvent))) };
    return { worker, scope };
  }
  it('calls, reports progress, propagates errors and cancels', async () => {
    const { worker, scope } = pair();
    let sawAbort = false;
    exposeWorker({
      async add(args, { progress }) { progress(0.5); return { result: (args[0] as number) + (args[1] as number) }; },
      async fail() { throw new TypeError('bad'); },
      async slow(_a, { signal }) { await new Promise((r) => setTimeout(r, 30)); sawAbort = signal.aborted; return { result: 1 }; },
    }, scope);
    const c = new RpcClient(worker);
    const prog: number[] = [];
    expect(await c.call<number>('add', [2, 3], { onProgress: (p) => prog.push(p) })).toBe(5);
    expect(prog).toEqual([0.5]);
    await expect(c.call('fail', [])).rejects.toMatchObject({ name: 'TypeError', message: 'bad' });
    await expect(c.call('nope', [])).rejects.toThrow(/Unknown op/);
    const ac = new AbortController();
    const pr = c.call('slow', [], { signal: ac.signal });
    setTimeout(() => ac.abort(), 5);
    await expect(pr).rejects.toMatchObject({ name: 'AbortError' });
    await new Promise((r) => setTimeout(r, 50));
    expect(sawAbort).toBe(true);
  });
});

describe('review fixes', () => {
  it('exportEvalProject: a 60 fps export of a 30 fps project evaluates every frame at its own time', () => {
    const p = createProject({ name: 'fps', now: 0, newId: sequentialIds('f') });
    expect(p.format.fps).toBe(30);
    expect(evaluate(p, 1 / 60).t).toBe(0); // core snaps to the project fps: the bug the helper avoids
    const v = exportEvalProject(p, 60);
    expect(evaluate(v, 1 / 60).t).toBeCloseTo(1 / 60, 9);
    expect(exportEvalProject(p, 30)).toBe(p); // same object → shares the editor's evaluate cache
    expect(p.format.fps).toBe(30); // never mutates the project
  });
  it('isVfrTimestamps: CFR with a 1 ms timescale is not VFR; real VFR is', () => {
    const ms = Array.from({ length: 120 }, (_, i) => Math.round((i * 1000) / 30) / 1000); // 33/33/34 ms
    expect(isVfrTimestamps(ms)).toBe(false);
    const exact = Array.from({ length: 120 }, (_, i) => i / 30);
    expect(isVfrTimestamps(exact)).toBe(false);
    const vfr = exact.map((t, i) => (i > 60 ? t + (i - 60) / 60 : t)); // drops to 20 fps mid-way
    expect(isVfrTimestamps(vfr)).toBe(true);
    expect(isVfrTimestamps([0, 1 / 30])).toBe(false);
  });
});
