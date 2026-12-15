const sherpa = require('sherpa-onnx-node');
const { planChunks, groupTokens, mergeChunks } = require('./ref.js');
const fs = require('fs');
const [wavPath, modelDir, vadPath, outPath] = process.argv.slice(2);
const wave = sherpa.readWave(wavPath);
const sr = wave.sampleRate; const samples = wave.samples;
const vad = new sherpa.Vad({ sileroVad: { model: vadPath, threshold: 0.5, minSpeechDuration: 0.25, minSilenceDuration: 0.25, windowSize: 512, maxSpeechDuration: 28 }, sampleRate: sr, numThreads: 1, debug: false }, 60);
const segments = [];
const win = 512;
for (let i = 0; i < samples.length; i += win) {
  vad.acceptWaveform(samples.subarray(i, Math.min(samples.length, i + win)));
  while (!vad.isEmpty()) { const s = vad.front(false); segments.push({ start: s.start, n: s.samples.length }); vad.pop(); }
}
vad.flush();
while (!vad.isEmpty()) { const s = vad.front(false); segments.push({ start: s.start, n: s.samples.length }); vad.pop(); }
const chunks = planChunks(segments, samples.length, sr);
const rec = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { omnilingual: { model: modelDir + '/model.int8.onnx' }, tokens: modelDir + '/tokens.txt', numThreads: 4, provider: 'cpu', debug: 0 } });
const t0 = Date.now();
const raw = [];
for (const c of chunks) {
  const st = rec.createStream();
  st.acceptWaveform({ sampleRate: sr, samples: samples.subarray(c.start, c.end) });
  rec.decode(st);
  const r = rec.getResult(st);
  raw.push({ ...c, offsetSec: c.start / sr, speechEndSec: c.speechEnd / sr, text: r.text, tokens: r.tokens, timestamps: Array.from(r.timestamps) });
}
const ms = Date.now() - t0;
const lists = raw.map(c => groupTokens(c.tokens, c.timestamps, c.offsetSec, c.speechEndSec));
const words = mergeChunks(lists);
const fixture = { source: 'tobatoba_v2_vo.mp3 first 20 s, 16 kHz mono; sherpa-onnx-node 2.0.4 + omnilingual 300M ctc int8 + silero_vad', sampleRate: sr, totalSamples: samples.length,
  vadSegments: segments, chunks: raw, expectedWords: words, decodeMs: ms };
fs.writeFileSync(outPath, JSON.stringify(fixture, null, 1));
console.log('segments', segments.length, 'chunks', chunks.length, 'words', words.length, 'decodeMs', ms);
console.log(JSON.stringify(raw[0].tokens.slice(0, 20)), JSON.stringify(raw[0].timestamps.slice(0,5)));
console.log(words.slice(0, 12).map(w => `${w.w}@${w.t}-${w.e}`).join(' '));
