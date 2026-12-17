// Placeholder renderer: shows diagnostics; with ?smoke=1 loads smoke.js (desktop IPC self-test).
(async () => {
  const dl = document.getElementById('diag');
  const row = (k, v) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); };
  row('crossOriginIsolated', String(self.crossOriginIsolated));
  row('SharedArrayBuffer', String(typeof SharedArrayBuffer !== 'undefined'));
  row('WebCodecs VideoEncoder', String(typeof VideoEncoder !== 'undefined'));
  const api = window.s47desktop;
  row('s47desktop', api ? `contract v${api.contractVersion}` : 'missing');
  if (api) {
    const info = await api.info();
    row('platform', `${info.platform} ${info.arch}, Electron ${info.versions.electron}`);
    row('userData', info.paths.userData);
    const [asr] = await api.models.status();
    row('ASR model', asr.installed ? `installed (${(asr.bytes / 1e6).toFixed(0)} MB)` : `not installed (${(asr.downloadBytes / 1e6).toFixed(0)} MB download)`);
  }
  if (new URLSearchParams(location.search).get('smoke') === '1') {
    const s = document.createElement('script');
    s.src = './smoke.js';
    document.body.append(s);
  }
})();
