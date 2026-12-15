// Studio47 test shell: exercises the native plugins without the real UI.
(function () {
  const C = window.Capacitor;
  const $ = (id) => document.getElementById(id);
  const log = (...a) => { const s = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); $('log').textContent = s + '\n' + $('log').textContent; };
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) { log('Native platform nahi mila (browser mein khula hai?)'); return; }
  const Sherpa = C.registerPlugin('Sherpa');
  const Files = C.registerPlugin('S47Files');
  let picked = null; let exportPath = null; let jobId = null; let dlTick = 0;
  const prog = (f) => { $('prog').value = f; };
  Sherpa.addListener('modelProgress', (e) => { prog(e.fraction); if (e.phase !== 'download' || (++dlTick % 20) === 0) log('model', e.phase, (e.loaded / 1048576).toFixed(1) + '/' + (e.total / 1048576).toFixed(1) + ' MB', e.file); });
  Sherpa.addListener('asrProgress', (e) => { prog(e.fraction); log('asr', e.phase, (e.fraction * 100).toFixed(0) + '%', e.chunk ? e.chunk + '/' + e.chunks : '', e.words ? e.words.map((w) => w.w).join(' ') : ''); });
  const run = (name, fn) => async () => { try { const t0 = performance.now(); const r = await fn(); log(name, 'OK', ((performance.now() - t0) / 1000).toFixed(2) + ' s', r === undefined ? '' : r); } catch (e) { log(name, 'ERROR', e.code || '', e.message || String(e)); } };
  $('b-env').onclick = run('env', async () => {
    const info = await Files.deviceInfo();
    const major = Number((/Chrome\/(\d+)/.exec(navigator.userAgent) || [0, 0])[1]);
    let h264 = null;
    if ('VideoEncoder' in window) { try { h264 = (await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 8e6, framerate: 30 })).supported; } catch (e) { h264 = 'error ' + e.message; } }
    let aac = null;
    if ('AudioEncoder' in window) { try { aac = (await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported; } catch (e) { aac = 'error ' + e.message; } }
    return { webViewMajor: major, gateOk: major >= 94, videoEncoder: 'VideoEncoder' in window, h264_1080x1920: h264, aac, opfs: !!(navigator.storage && navigator.storage.getDirectory), crossOriginIsolated: self.crossOriginIsolated, info };
  });
  $('b-status').onclick = run('status', () => Sherpa.modelStatus());
  $('b-dl').onclick = run('download', () => Sherpa.downloadModel());
  $('b-cancel').onclick = run('cancel', async () => { await Sherpa.cancelModelJob(); await Sherpa.cancelTranscribe(jobId ? { jobId } : {}); });
  $('b-import').onclick = run('import', () => Sherpa.importModel());
  $('b-rm').onclick = run('remove', () => Sherpa.removeModel());
  $('b-pick').onclick = run('pick', async () => {
    const r = await Files.pickMedia({ types: ['video', 'audio'], multiple: false });
    picked = r.files[0] || null;
    if (picked) {
      $('vid').src = picked.url;
      // range probe: last 1 KB of the file must come back as 206 with the right length
      const res = await fetch(picked.url, { headers: { Range: 'bytes=-1024' } });
      const buf = await res.arrayBuffer();
      return { picked, rangeStatus: res.status, contentRange: res.headers.get('Content-Range'), got: buf.byteLength };
    }
    return 'kuch nahi chuna';
  });
  $('b-asr').onclick = run('asr', async () => {
    if (!picked) throw new Error('Pehle video/audio chuno');
    jobId = 'job-' + Date.now();
    const r = await Sherpa.transcribe({ uri: picked.uri, lang: 'hi', jobId });
    return { durationSec: r.durationSec, words: r.words.length, chunks: r.chunks, vad: r.vad, elapsedMs: r.elapsedMs, rtf: r.rtf, script: r.script, first: r.words.slice(0, 8), text: r.text.slice(0, 300) };
  });
  $('b-write').onclick = run('write50MB', async () => {
    const { path } = await Files.openWrite({ name: 'bench-' + Date.now() + '.mp4' });
    const chunk = new Uint8Array(1 << 20); for (let i = 0; i < chunk.length; i++) chunk[i] = (i * 31) & 255;
    let bin = ''; for (let i = 0; i < chunk.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.from(chunk.subarray(i, i + 0x8000)));
    const b64 = btoa(bin);
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) await Files.appendChunk({ path, data: b64 });
    const f = await Files.closeWrite({ path });
    const sec = (performance.now() - t0) / 1000;
    exportPath = f.path;
    return { path: f.path, size: f.size, seconds: sec.toFixed(2), MBps: (50 / sec).toFixed(1) };
  });
  $('b-gallery').onclick = run('gallery', async () => {
    const p = exportPath; if (!p) throw new Error('Pehle export likho');
    return Files.saveToGallery({ path: p, mimeType: 'video/mp4' });
  });
  $('b-share').onclick = run('share', async () => {
    if (exportPath) return Files.share({ path: exportPath, mimeType: 'video/mp4', title: 'Studio47 export' });
    if (picked) return Files.share({ uri: picked.uri });
    throw new Error('Share karne ko kuch nahi');
  });
  $('b-secret').onclick = run('secret', async () => {
    await Files.secretSet({ key: 'test', value: 'sk-test-' + Date.now() });
    const a = await Files.secretGet({ key: 'test' });
    await Files.secretDelete({ key: 'test' });
    const b = await Files.secretGet({ key: 'test' });
    return { roundTrip: !!a.value, afterDelete: b.value };
  });
  log('Studio47 test shell ready. UA: ' + navigator.userAgent);
})();
