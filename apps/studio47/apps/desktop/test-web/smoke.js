// Desktop IPC self-test, loaded by app.js when the page URL has ?smoke=1.
// Reports through document.title = 'SMOKE:' + JSON (main prints it and exits).
(async () => {
  const api = window.s47desktop;
  const q = new URLSearchParams(location.search);
  const media = q.get('media') || '';
  const asrDir = q.get('asr') || '';
  const link = q.get('link') || '';
  const results = {};
  const fails = [];
  const check = (name, cond, detail) => { results[name] = detail ?? cond; if (!cond) fails.push(name); console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${JSON.stringify(detail ?? '')}`); };
  const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e && e.message || e)); } };
  const t0 = performance.now();

  await step('info', async () => {
    const info = await api.info();
    check('info', info.platform === 'linux' || info.platform === 'windows', { platform: info.platform, electron: info.versions.electron, packaged: info.packaged, userData: info.paths.userData });
    results.paths = info.paths;
  });
  check('crossOriginIsolated', self.crossOriginIsolated === true && typeof SharedArrayBuffer === 'function', { crossOriginIsolated: self.crossOriginIsolated });

  await step('secrets', async () => {
    const avail = await api.secrets.available();
    const value = 'sk-test-सीक्रेट-' + Date.now();
    await api.secrets.set('smoke_key', value);
    const got = await api.secrets.get('smoke_key');
    const del = await api.secrets.delete('smoke_key');
    const after = await api.secrets.get('smoke_key');
    await api.secrets.set('smoke_persist', 'PLAINTEXT_MARKER_47');
    check('secrets', avail && got === value && del === true && after === null, { available: avail, roundTrip: got === value, deleted: del, afterDelete: after });
  });

  await step('projects', async () => {
    const proj = { schema: 1, id: 'smoke01', name: 'Smoke टेस्ट', updatedAt: 1765800000000, tracks: [] };
    const json = JSON.stringify(proj);
    await api.fs.writeProjectJson('smoke01', json, { snapshot: 'v001' });
    await api.fs.writeProjectJson('smoke01', JSON.stringify({ ...proj, updatedAt: 1765800000001 }));
    const back = await api.fs.readProjectJson('smoke01');
    const snap = await api.fs.readProjectJson('smoke01', { snapshot: 'v001' });
    const list = await api.fs.listProjects();
    let notFound = '';
    try { await api.fs.readProjectJson('nope42'); } catch (e) { notFound = String(e.message); }
    let bad = '';
    try { await api.fs.readProjectJson('../x'); } catch (e) { bad = String(e.message); }
    const entry = list.find((p) => p.id === 'smoke01');
    check('projects', JSON.parse(back).updatedAt === 1765800000001 && snap === json && entry && entry.name === 'Smoke टेस्ट' && entry.snapshots[0] === 'v001'
      && /^NOT_FOUND: /.test(notFound) && /^INVALID_ARG/.test(bad),
    { listed: entry, notFound: notFound.slice(0, 40), traversal: bad.slice(0, 40) });
    const del = await api.fs.deleteProject('smoke01');
    check('projects.delete', del === true && !(await api.fs.listProjects()).some((p) => p.id === 'smoke01'));
  });

  await step('cache', async () => {
    const v = new Uint8Array([1, 2, 3, 250]);
    await api.fs.cacheSet('peaks:abc', v);
    const g = await api.fs.cacheGet('peaks:abc');
    await api.fs.cacheSet('peaks:abc', null);
    const g2 = await api.fs.cacheGet('peaks:abc');
    check('cache', g instanceof Uint8Array && g.length === 4 && g[3] === 250 && g2 === null);
  });

  await step('exportSink', async () => {
    const dir = results.paths.userData + '/exports-test';
    const id = await api.export.createExportSink('smoke-export.mp4', dir);
    const a = new Uint8Array(1 << 20).fill(65);
    const b = new TextEncoder().encode('TAIL-47');
    await Promise.all([api.export.write(id, 1 << 20, b), api.export.write(id, 0, a)]);
    await api.export.write(id, 4, new TextEncoder().encode('moov'));
    const finalPath = await api.export.close(id);
    const st = await api.media.stat(finalPath);
    const r = await fetch(api.media.toUrl(finalPath), { headers: { Range: 'bytes=0-7' } });
    const head = new TextDecoder().decode(await r.arrayBuffer());
    const r2 = await fetch(api.media.toUrl(finalPath), { headers: { Range: `bytes=-7` } });
    const tail = new TextDecoder().decode(await r2.arrayBuffer());
    const id2 = await api.export.createExportSink('smoke-export.mp4', dir);
    const p2 = await api.export.close(id2);
    let reserved = '';
    try { await api.export.createExportSink('CON.mp4', dir); } catch (e) { reserved = String(e.message); }
    check('exportSink.reservedName', /^INVALID_ARG/.test(reserved), { error: reserved.slice(0, 50) });
    check('exportSink', st.size === (1 << 20) + 7 && head === 'AAAAmoov' && tail === 'TAIL-47' && / \(2\)\.mp4$/.test(p2),
      { finalPath, size: st.size, head, tail, second: p2 });
  });

  if (media) {
    await step('mediaRange', async () => {
      const url = api.media.toUrl(media);
      const st = await api.media.stat(media);
      const r = await fetch(url, { headers: { Range: 'bytes=100-199' } });
      const buf = await r.arrayBuffer();
      const full = await fetch(url);
      const fullLen = (await full.arrayBuffer()).byteLength;
      const bad = await fetch(url, { headers: { Range: `bytes=${st.size + 10}-` } });
      const forbidden = await fetch(api.media.toUrl(results.paths.userData + '/secrets.json'));
      const open = await fetch(url, { headers: { Range: `bytes=${st.size - 50}-` } });
      const openLen = (await open.arrayBuffer()).byteLength;
      const multi = await fetch(url, { headers: { Range: 'bytes=0-1,5-6' } });
      const multiLen = (await multi.arrayBuffer()).byteLength;
      const head = await fetch(url, { method: 'HEAD' });
      check('mediaRange.extra', open.status === 206 && openLen === 50 && open.headers.get('content-range') === `bytes ${st.size - 50}-${st.size - 1}/${st.size}`
        && multi.status === 200 && multiLen === st.size && head.status === 200 && head.headers.get('accept-ranges') === 'bytes' && head.headers.get('content-length') === String(st.size),
      { openEnded: open.status, openLen, contentRange: open.headers.get('content-range'), multiRange: multi.status, head: head.status });
      check('mediaRange', r.status === 206 && buf.byteLength === 100 && r.headers.get('content-range') === `bytes 100-199/${st.size}`
        && r.headers.get('content-type') === 'audio/wav' && full.status === 200 && fullLen === st.size && bad.status === 416 && forbidden.status === 403,
      { status: r.status, contentRange: r.headers.get('content-range'), type: r.headers.get('content-type'), bytes: buf.byteLength, full: full.status, fullLen, rangeNotSatisfiable: bad.status, secretsJson: forbidden.status, fromUrl: api.media.fromUrl(url) === media });
    });
    if (link) {
      await step('media.symlinkIntoProfile', async () => {
        const r = await fetch(api.media.toUrl(link));
        check('media.symlinkIntoProfile', r.status === 403, { status: r.status });
      });
    }
    await step('mediaElement', async () => {
      const el = document.createElement('audio');
      el.preload = 'metadata';
      el.src = api.media.toUrl(media);
      const dur = await new Promise((res, rej) => { el.onloadedmetadata = () => res(el.duration); el.onerror = () => rej(new Error('audio error ' + (el.error && el.error.code))); setTimeout(() => rej(new Error('timeout')), 10000); });
      check('mediaElement', Math.abs(dur - 20) < 0.5, { duration: dur });
    });
  }

  await step('models.status', async () => {
    const s = await api.models.status();
    check('models.status', Array.isArray(s) && s[0].id === 'asr', s[0]);
  });

  await step('ffmpeg', async () => {
    const info = await api.ffmpeg.available();
    if (!info.available) { check('ffmpeg', true, { available: false }); return; }
    const enc = await api.ffmpeg.encoders();
    const out = results.paths.userData + '/exports-test/ff.mp4';
    const prog = [];
    const job = api.ffmpeg.run(['-y', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:r=30:d=2', '-c:v', enc.h264[enc.h264.length - 1] || 'mpeg4', '-pix_fmt', 'yuv420p', out], (p) => prog.push(p), { durationSec: 2 });
    const code = await job.result;
    check('ffmpeg', code === 0 && prog.length > 0 && enc.h264.length > 0, { version: info.version, source: info.source, h264: enc.h264, hevc: enc.hevc, aac: enc.aac, exit: code, progressEvents: prog.length, last: prog[prog.length - 1] });
  });

  if (asrDir && media) {
    await step('asr', async () => {
      const ev = [];
      const imp = api.models.import('asr', asrDir, (p) => ev.push(p.phase));
      const st = await imp.result;
      check('models.import', st.installed === true, { installed: st.installed, bytes: st.bytes, progressEvents: ev.length });
      const prog = [];
      const t = performance.now();
      const job = api.asr.transcribe({ path: media, lang: 'hi' }, (p) => prog.push(p.phase));
      const res = await job.result;
      const deva = res.words.filter((w) => /[ऀ-ॿ]/.test(w.w)).length;
      const mono = res.words.every((w, i) => w.e >= w.t && (i === 0 || w.t >= res.words[i - 1].t));
      check('asr.transcribe(path)', deva >= 30 && mono, { words: res.words.length, devanagari: deva, monotonic: mono, ms: Math.round(performance.now() - t), progress: [...new Set(prog)], first: res.words.slice(0, 4), text: res.text.slice(0, 60) });

      // Renderer-decoded PCM path (what the UI does for mp4/mp3 when ffmpeg is not installed).
      const ab = await (await fetch(api.media.toUrl(media))).arrayBuffer();
      const ctx = new OfflineAudioContext(1, 16000 * 20, 16000);
      const decoded = await ctx.decodeAudioData(ab);
      const src = ctx.createBufferSource(); src.buffer = decoded; src.connect(ctx.destination); src.start();
      const rendered = await ctx.startRendering();
      const pcm = rendered.getChannelData(0);
      const res2 = await api.asr.transcribe({ wavPcm: pcm, sampleRate: 16000, startSec: 0, endSec: 10 }).result;
      check('asr.transcribe(wavPcm)', res2.words.length >= 10 && res2.words.every((w) => w.e <= 10.5), { words: res2.words.length, durationSec: res2.durationSec });

      // Cancel path.
      const j3 = api.asr.transcribe({ path: media });
      setTimeout(() => api.asr.cancel(j3.reqId), 30);
      let cancelled = '';
      try { await j3.result; } catch (e) { cancelled = String(e.message); }
      check('asr.cancel', /^CANCELLED/.test(cancelled), { error: cancelled.slice(0, 60) });
    });
  }

  const ok = fails.length === 0;
  document.title = 'SMOKE:' + JSON.stringify({ ok, fails, ms: Math.round(performance.now() - t0), results });
})();
