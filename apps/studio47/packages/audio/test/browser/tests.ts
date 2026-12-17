// In-browser tests (real WebAudio, OfflineAudioContext, Workers, RNNoise wasm).
import { createProject, type AudioSourceResolver, type MediaClip, type Project, type Track, type Asset } from '@s47/core';
import {
  buildOfflineMix, renderOfflineMix, buildLiveMix, renderPlanPcm, audioBufferToPcm, encodeWav, decodeWav, measureLoudness,
  denoise, createAudioWorker, AudioDecodeCache, analyzeAudio, type PcmAudio,
} from '../../src/index.ts';

declare const __FIXTURES__: string;
declare global { interface Window { __results: unknown[]; __done: boolean } }

type Result = { name: string; ok: boolean; ms: number; info?: string; error?: string };
const tests: { name: string; fn: (info: (s: string) => void) => Promise<void> }[] = [];
const test = (name: string, fn: (info: (s: string) => void) => Promise<void>) => tests.push({ name, fn });
function assert(cond: unknown, msg: string): asserts cond { if (!cond) throw new Error(msg); }
const near = (a: number, b: number, tol: number, msg: string) => assert(Math.abs(a - b) <= tol, `${msg}: ${a.toFixed(4)} vs ${b.toFixed(4)} (±${tol})`);

const fixture = async (name: string) => (await fetch(`/@fs${__FIXTURES__}/${name}`)).arrayBuffer();
const SR = 48000;
function tone(freq: number, dur: number, amp: number, sr = SR): Float32Array {
  const n = Math.round(dur * sr), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return x;
}
function rmsDb(x: Float32Array, sr: number, t0: number, t1: number): number {
  let s = 0, n = 0;
  for (let i = Math.max(0, Math.round(t0 * sr)); i < Math.min(x.length, Math.round(t1 * sr)); i++) { s += x[i] * x[i]; n++; }
  return 10 * Math.log10(s / Math.max(1, n) + 1e-20);
}
function project(): Project { return createProject({ name: 'browser', now: 0, id: 'p', withTracks: false, newId: (() => { let n = 0; return () => `i${++n}`; })() }); }
function asset(p: Project, id: string, duration: number, extra: Partial<Asset> = {}) { p.assets[id] = { id, kind: 'audio', name: id, uri: { scheme: 'blob', path: id }, duration, hasAudio: true, fingerprint: id, ...extra }; }
function track(p: Project, id: string, name: string, clips: Partial<MediaClip>[], extra: Partial<Track> = {}) {
  p.tracks.push({ id, kind: 'audio', name, ...extra, clips: clips.map((c, i) => ({ id: `${id}${i}`, type: 'media', start: 0, duration: 1, in: 0, speed: 1, effects: [], assetId: '', ...c }) as MediaClip) });
}
function resolver(files: Record<string, PcmAudio | ArrayBuffer>): AudioSourceResolver {
  return { sfxUrl: () => undefined, assetBlob: async (id) => { const f = files[id]; if (!f) throw new Error(`no ${id}`); return f instanceof ArrayBuffer ? f.slice(0) : encodeWav(f, { float: true }); } };
}

// ------------------------------------------------------------------------------------------
test('buildOfflineMix: 2 clips + fades + SFX cue → expected RMS envelope', async (info) => {
  const p = project();
  asset(p, 'a', 3); asset(p, 'b', 3);
  // clip A: 0..2 s, fade-in 0.5 s; clip B (other track): 2..4 s, −6 dB, fade-out 1 s
  track(p, 'ta', 'A', [{ assetId: 'a', start: 0, duration: 2, fadeIn: 0.5 }]);
  track(p, 'tb', 'B', [{ assetId: 'b', start: 2, duration: 2, gainDb: -6, fadeOut: 1 }]);
  const files = { a: { sampleRate: SR, channels: [tone(440, 3, 0.5)] }, b: { sampleRate: SR, channels: [tone(220, 3, 0.5)] } };
  const res = await renderOfflineMix(p, { sources: resolver(files), cues: [{ t: 4.2, sfxId: 'synth:ding', gain: 0.5 }], master: false, cache: new AudioDecodeCache() });
  const buf = res.buffer;
  assert(buf.numberOfChannels === 2 && buf.sampleRate === SR, 'stereo 48k');
  near(buf.duration, 4.2 + 1.6, 0.01, 'length runs to the end of the SFX');
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const sineDb = 20 * Math.log10(0.5 / Math.SQRT2);
  // envelope checkpoints (50 ms windows)
  const rows: string[] = [];
  const check = (t: number, expDb: number, tol: number) => { const got = rmsDb(L, SR, t - 0.025, t + 0.025); rows.push(`${t}s ${got.toFixed(2)}/${expDb.toFixed(2)}`); near(got, expDb, tol, `RMS at ${t}s`); };
  check(0.25, sineDb + 20 * Math.log10(0.5), 0.3); // halfway up the linear fade-in
  check(1.0, sineDb, 0.1);
  check(2.5, sineDb - 6, 0.15);                    // B at −6 dB
  check(3.5, sineDb - 6 + 20 * Math.log10(0.5), 0.3); // halfway down B's fade-out
  assert(rmsDb(L, SR, 4.05, 4.15) < -90, 'silence between B and the cue');
  assert(rmsDb(L, SR, 4.2, 4.4) > -30, 'SFX cue audible at 4.2 s');
  assert(rmsDb(L, SR, 4.1, 4.19) < -90, 'nothing before the cue');
  // mono sources land equally on both channels
  let d = 0; for (let i = 0; i < L.length; i += 97) d = Math.max(d, Math.abs(L[i] - R[i]));
  assert(d < 1e-6, 'mono → both channels');
  // sample-level agreement with the pure-JS reference renderer
  const srcs = new Map<string, PcmAudio>();
  for (const v of res.plan.voices) if (!srcs.has(v.key)) srcs.set(v.key, v.key.startsWith('sfx:') ? audioBufferToPcm((await new AudioDecodeCache().sfx(new OfflineAudioContext(1, 1, SR), 'synth:ding'))!.buffer) : files[v.key as 'a' | 'b']);
  const ref = renderPlanPcm(res.plan, srcs, { sampleRate: SR }).mix.channels[0];
  let maxErr = 0; for (let i = 0; i < L.length; i++) maxErr = Math.max(maxErr, Math.abs(L[i] - ref[i]));
  info(`${rows.join(', ')}; max |offline − PCM reference| = ${maxErr.toExponential(2)}`);
  assert(maxErr < 2e-3, `offline and PCM mixers agree (${maxErr})`);
});

test('speed, reverse, crossfade: WebAudio graph matches the PCM reference', async (info) => {
  const p = project();
  asset(p, 'a', 6); asset(p, 'b', 6);
  track(p, 't', 'Audio', [
    { assetId: 'a', start: 0, duration: 2, in: 0.5, speed: 1.5 },
    { assetId: 'b', start: 2, duration: 2, in: 1, reverse: true, transitionIn: { transitionId: 'crossfade', duration: 0.4, params: {}, sfx: 'none' } },
  ]);
  // chirp-like sources so position errors show up as level/phase errors
  const mk = (f0: number) => { const n = 6 * SR, x = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { ph += (2 * Math.PI * (f0 + 40 * i / SR)) / SR; x[i] = 0.4 * Math.sin(ph) * (0.6 + 0.4 * Math.sin(i / SR * 3)); } return x; };
  const files = { a: { sampleRate: SR, channels: [mk(300)] }, b: { sampleRate: SR, channels: [mk(500)] } };
  const res = await renderOfflineMix(p, { sources: resolver(files), cues: [], master: false, cache: new AudioDecodeCache() });
  const A = res.plan.voices[0], B = res.plan.voices[1];
  assert(Math.abs(A.end - 2.2) < 1e-9 && Math.abs(B.start - 1.8) < 1e-9, `crossfade extends both voices (${A.end}, ${B.start})`);
  const L = res.buffer.getChannelData(0);
  const ref = renderPlanPcm(res.plan, files, { sampleRate: SR }).mix.channels[0];
  let worst = 0;
  for (let t = 0.1; t < 3.9; t += 0.1) worst = Math.max(worst, Math.abs(rmsDb(L, SR, t, t + 0.1) - rmsDb(ref, SR, t, t + 0.1)));
  let maxErr = 0; for (let i = 0; i < L.length; i++) maxErr = Math.max(maxErr, Math.abs(L[i] - ref[i]));
  info(`worst 100 ms RMS difference ${worst.toFixed(3)} dB, max sample error ${maxErr.toExponential(2)}`);
  assert(worst < 0.25, 'RMS envelopes match within 0.25 dB');
  assert(maxErr < 0.02, 'samples match (WebAudio linear vs Hermite interpolation at 1.5×)');
});

test('pan: clip pan + track pan (mono and stereo sources) match the PCM reference', async (info) => {
  const p = project();
  asset(p, 'm', 2); asset(p, 's', 2);
  track(p, 'tm', 'Mono', [{ assetId: 'm', start: 0, duration: 2, meta: { pan: -0.4 } }], { pan: -0.3 } as Partial<Track>);
  track(p, 'ts', 'Stereo', [{ assetId: 's', start: 0, duration: 2, meta: { pan: 0.5 } }], { pan: 0.2 } as Partial<Track>);
  const files = { m: { sampleRate: SR, channels: [tone(440, 2, 0.3)] }, s: { sampleRate: SR, channels: [tone(660, 2, 0.3), tone(880, 2, 0.2)] } };
  const res = await renderOfflineMix(p, { sources: resolver(files), cues: [], master: false, ducking: false, cache: new AudioDecodeCache() });
  const ref = renderPlanPcm(res.plan, files, { sampleRate: SR }).mix;
  let maxErr = 0;
  for (let c = 0; c < 2; c++) { const a = res.buffer.getChannelData(c), b = ref.channels[c]; for (let i = 0; i < a.length; i++) maxErr = Math.max(maxErr, Math.abs(a[i] - b[i])); }
  const l = rmsDb(res.buffer.getChannelData(0), SR, 0.5, 1.5), r = rmsDb(res.buffer.getChannelData(1), SR, 0.5, 1.5);
  info(`max |graph − PCM| = ${maxErr.toExponential(2)}, L ${l.toFixed(2)} dB, R ${r.toFixed(2)} dB`);
  assert(maxErr < 1e-4, 'graph and PCM reference pan identically');
});

test('ducking in the WebAudio export: music −12 dB under VO words', async (info) => {
  const p = project();
  asset(p, 'm', 6); asset(p, 'vo', 6);
  track(p, 'tm', 'Music', [{ assetId: 'm', duration: 6 }]);
  track(p, 'tv', 'VO', [{ assetId: 'vo', duration: 6 }]);
  p.analysis.vo = { words: [{ w: 'aaj', t: 2, e: 2.5 }, { w: 'hum', t: 2.6, e: 3.5 }] };
  const files = { m: { sampleRate: SR, channels: [tone(330, 6, 0.4)] }, vo: { sampleRate: SR, channels: [new Float32Array(6 * SR)] } };
  const buf = await buildOfflineMix(p, { sources: resolver(files), cues: [], master: false, cache: new AudioDecodeCache() });
  const L = buf.getChannelData(0);
  const dd = rmsDb(L, SR, 2.1, 3.4) - rmsDb(L, SR, 0.5, 1.5);
  info(`music level change during speech ${dd.toFixed(2)} dB`);
  near(dd, -12, 1, 'ducking depth');
  near(rmsDb(L, SR, 4.5, 5.5), rmsDb(L, SR, 0.5, 1.5), 0.1, 'released after speech');
});

test('master: normalised to the project target (−14 LUFS), true peak ≤ −1 dBTP', async (info) => {
  const p = project();
  asset(p, 'beat', 8);
  track(p, 't', 'Music', [{ assetId: 'beat', duration: 8 }]);
  const res = await renderOfflineMix(p, { sources: resolver({ beat: await fixture('beat120.wav') }), cues: [], cache: new AudioDecodeCache() });
  const l = measureLoudness(audioBufferToPcm(res.buffer));
  info(`integrated ${l.integrated.toFixed(2)} LUFS, true peak ${l.truePeakDb.toFixed(2)} dBTP, gain ${res.master?.normalize?.gainDb.toFixed(2)} dB`);
  near(l.integrated, -14, 0.5, 'integrated loudness');
  assert(l.truePeakDb <= -0.95, `true peak ${l.truePeakDb}`);
});

test('range export: sample 0 = range start, bundled SFX file fetched and decoded', async (info) => {
  const p = project();
  asset(p, 'a', 10);
  track(p, 't', 'A', [{ assetId: 'a', start: 0, duration: 10 }]);
  const ramp = new Float32Array(10 * SR); for (let i = 0; i < ramp.length; i++) ramp[i] = (i / ramp.length) * 0.5;
  const res = await renderOfflineMix(p, { sources: resolver({ a: { sampleRate: SR, channels: [ramp] } }), range: [4, 6], cues: [{ t: 5, sfxId: 'pop', gain: 0.3 }], master: false, cache: new AudioDecodeCache(), autoFade: 0 });
  assert(res.buffer.length === 2 * SR, 'range length');
  const L = res.buffer.getChannelData(0);
  near(L[100], (4 * SR + 100) / ramp.length * 0.5, 1e-3, 'ramp value at range start');
  assert(res.warnings.length === 0, `warnings: ${res.warnings.join('; ')}`);
  const popVoice = res.plan.voices.find((v) => v.kind === 'sfx');
  assert(popVoice && popVoice.end - popVoice.start < 1, 'pop placed from the decoded bundled file duration');
  info(`pop duration ${(popVoice.end - popVoice.start).toFixed(3)} s`);
});

test('live mix: play / position / seek / mute / pause / ended on a running AudioContext', async (info) => {
  const ctx = new AudioContext({ sampleRate: SR });
  await ctx.resume();
  const p = project();
  asset(p, 'a', 1.2);
  track(p, 't', 'Music', [{ assetId: 'a', duration: 1.2 }]);
  let ended = false;
  const live = await buildLiveMix(ctx, p, { sources: resolver({ a: { sampleRate: SR, channels: [tone(440, 1.2, 0.5)] } }), cues: [], cache: new AudioDecodeCache(), onEnded: () => { ended = true; } });
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  live.play(0);
  await sleep(300);
  const pos = live.position();
  const m1 = live.meter();
  live.setTrackMute('t', true);
  await sleep(150);
  const m2 = live.meter();
  live.setTrackMute('t', false);
  live.seek(0.2);
  const afterSeek = live.position();
  const paused = live.pause();
  assert(!live.playing, 'paused');
  live.play();
  await sleep(1300);
  info(`position after 300 ms ${pos.toFixed(3)} s; level ${m1.rmsDb.toFixed(1)} dBFS → muted ${m2.rmsDb.toFixed(1)}; paused at ${paused.toFixed(3)}; ended ${ended}`);
  assert(pos > 0.1 && pos < 0.6, 'position advances in real time');
  assert(m1.rmsDb > -12, 'playing signal on the meter');
  assert(m2.rmsDb < -60, 'mute silences the track');
  assert(Math.abs(afterSeek - 0.2) < 0.06, 'seek moves the playhead');
  assert(ended && !live.playing, 'onEnded fired at the end');
  live.dispose();
  await ctx.close();
});

test('RNNoise denoise: −≥10 dB noise in pauses, speech kept, output aligned', async (info) => {
  const vo = decodeWav(await fixture('toba_vo_20s.wav'));
  const sr = vo.sampleRate, clean = vo.channels[0].subarray(0, Math.min(vo.channels[0].length, 8 * sr));
  let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296) * 2 - 1;
  const noisy = new Float32Array(clean.length);
  for (let i = 0; i < noisy.length; i++) noisy[i] = clean[i] + 0.02 * rnd();
  const t0 = performance.now();
  const out = await denoise({ sampleRate: sr, channels: [noisy] });
  const ms = performance.now() - t0;
  const y = out.pcm.channels[0];
  assert(y.length === noisy.length && out.pcm.sampleRate === sr, 'same length and rate');
  // quiet frames of the clean signal = pauses
  const win = Math.round(0.05 * sr);
  let nIn = 0, nOut = 0, sIn = 0, sOut = 0, cntN = 0, cntS = 0;
  for (let i = 0; i + win < clean.length; i += win) {
    let ce = 0, ne = 0, oe = 0;
    for (let k = i; k < i + win; k++) { ce += clean[k] ** 2; ne += noisy[k] ** 2; oe += y[k] ** 2; }
    if (Math.sqrt(ce / win) < 0.002) { nIn += ne; nOut += oe; cntN++; }
    else if (Math.sqrt(ce / win) > 0.05) { sIn += ce; sOut += oe; cntS++; }
  }
  const noiseRed = 10 * Math.log10(nOut / nIn), speechChange = 10 * Math.log10(sOut / sIn);
  // alignment: lag of the cross-correlation peak between clean and output (±5 ms)
  let bestLag = 0, best = -Infinity;
  const maxLag = Math.round(0.005 * sr);
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = maxLag; i < clean.length - maxLag; i += 3) s += clean[i] * y[i + lag];
    if (s > best) { best = s; bestLag = lag; }
  }
  info(`${(clean.length / sr).toFixed(1)} s @ ${sr} Hz in ${ms.toFixed(0)} ms; noise in pauses ${noiseRed.toFixed(1)} dB (${cntN} frames), speech level ${speechChange.toFixed(1)} dB (${cntS}), lag ${bestLag} samples`);
  assert(cntN > 5 && cntS > 5, 'fixture has pauses and speech');
  assert(noiseRed < -10, 'noise reduced by ≥ 10 dB in pauses');
  assert(speechChange > -4, 'speech level kept');
  assert(Math.abs(bestLag) <= 2, 'output aligned with input');
});

test('analysis worker: beat120.wav → 120 BPM off the main thread', async (info) => {
  const client = createAudioWorker();
  try {
    const pcm = await client.run('decode', { bytes: await fixture('beat120.wav') });
    let progress = 0;
    const a = await client.run('analyze', { pcm }, { onProgress: (p) => { progress = p; } });
    info(`bpm ${a.bpm}, ${a.beats.length} beats, ${a.downbeats.length} downbeats, LUFS ${a.loudnessLUFS?.toFixed(1)}, last progress ${progress}`);
    near(a.bpm!, 120, 1, 'bpm');
    assert(a.beats.length >= 15, 'beats');
    const main = analyzeAudio(decodeWav(await fixture('beat120.wav')), undefined, { peaks: false });
    assert(JSON.stringify(main.beats) === JSON.stringify(a.beats), 'worker result equals main-thread result (deterministic)');
  } finally { client.terminate(); }
});

// ------------------------------------------------------------------------------------------
(async () => {
  const results: Result[] = [];
  for (const t of tests) {
    const s = performance.now();
    const notes: string[] = [];
    try { await t.fn((x) => notes.push(x)); results.push({ name: t.name, ok: true, ms: Math.round(performance.now() - s), info: notes.join(' | ') }); }
    catch (e) { results.push({ name: t.name, ok: false, ms: Math.round(performance.now() - s), info: notes.join(' | '), error: (e as Error)?.stack ?? String(e) }); }
    document.getElementById('log')!.textContent += `${results[results.length - 1].ok ? 'PASS' : 'FAIL'} ${t.name}\n`;
  }
  window.__results = results;
  window.__done = true;
})();
