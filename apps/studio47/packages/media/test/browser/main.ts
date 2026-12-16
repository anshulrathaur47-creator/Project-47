// Browser test page for @s47/media (bundled by Vite in run.mjs, driven by Playwright in Chromium).
// Each test returns JSON-able data; pixel/byte verification against ffmpeg/ffprobe happens in run.mjs.
import {
  applyCommands, createProject, sequentialIds,
  type AudioMixer, type Command, type Compositor, type CompositorFactory, type FrameProvider, type FrameSource, type Project, type RenderGraph, type RenderLayer,
} from '@s47/core';
import {
  BlobSink, ExportPipeline, MediaFrameProvider, decodeWaveformWebAudio, ThumbsWorkerClient, WaveformWorkerClient, generateThumbs, decodeWaveform, probeMedia, runQc,
  planAudioEncoder, probeCapabilities, isWasmAacRegistered, type ExportResult,
} from '../../src/index.ts';
// The documented Vite pattern for local ffmpeg.wasm core files (bundled, never a CDN).
import ffmpegCoreURL from '@ffmpeg/core?url';
import ffmpegWasmURL from '@ffmpeg/core/wasm?url';

const fx = (name: string) => new URL(`/fixtures/${name}`, location.href).href;
const blobOf = async (name: string) => (await fetch(fx(name))).blob();

function b64(u8: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

/** RGB bytes of a frame scaled to w×h (same size ffmpeg extracts on the Node side). */
function rgbOf(src: FrameSource, w = 160, h = 90): string {
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src as CanvasImageSource, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < d.length; i += 4) { out[j++] = d[i]; out[j++] = d[i + 1]; out[j++] = d[i + 2]; }
  return b64(out);
}

// ---------------------------------------------------------------- trivial compositor (core Compositor on OffscreenCanvas 2D)
class TinyCompositor implements Compositor {
  readonly canvas: OffscreenCanvas;
  private ctx: OffscreenCanvasRenderingContext2D;
  constructor(public width: number, public height: number, private frames: FrameProvider) {
    this.canvas = new OffscreenCanvas(width, height);
    this.ctx = this.canvas.getContext('2d')!;
  }
  resize(w: number, h: number): void { this.canvas.width = this.width = w; this.canvas.height = this.height = h; }
  async render(graph: { layers: RenderLayer[] }): Promise<void> {
    const { ctx, width: W, height: H } = this;
    ctx.globalAlpha = 1; ctx.fillStyle = '#101018'; ctx.fillRect(0, 0, W, H);
    await this.layers(graph.layers);
  }
  private async layers(ls: RenderLayer[]): Promise<void> {
    const { ctx, width: W, height: H } = this;
    for (const l of ls) {
      if (l.kind === 'media') {
        const f = await this.frames.getFrame(l.assetId, l.srcTime, 'export');
        if (!f) continue;
        const fw = (f as { displayWidth?: number }).displayWidth ?? (f as { width: number }).width;
        const fh = (f as { displayHeight?: number }).displayHeight ?? (f as { height: number }).height;
        const s = Math.max(W / fw, H / fh) * l.transform.scale; // cover
        ctx.globalAlpha = l.opacity;
        ctx.drawImage(f as CanvasImageSource, l.transform.x * W - (fw * s) / 2, l.transform.y * H - (fh * s) / 2, fw * s, fh * s);
      } else if (l.kind === 'draw') {
        ctx.globalAlpha = l.opacity;
        ctx.fillStyle = '#FFD400'; ctx.font = `bold ${Math.round(H * 0.04)}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(String(l.props.text ?? l.pluginId), l.transform.x * W, l.transform.y * H);
      } else if (l.kind === 'transition') {
        await this.layers(l.progress < 0.5 ? l.from : l.to);
      }
    }
    ctx.globalAlpha = 1;
  }
  dispose(): void { /* nothing pooled */ }
}
const tinyFactory: CompositorFactory = (o) => new TinyCompositor(o.width, o.height, o.frames);

/** AudioMixer stub: 440 Hz tone (left) + 660 Hz (right) at the requested rate, via OfflineAudioContext. */
function toneMixer(rate?: number): AudioMixer {
  return {
    async buildOfflineMix(_p, o) {
      const sr = rate ?? o.sampleRate ?? 48000;
      const [a, b] = o.range ?? [0, 2];
      const ctx = new OfflineAudioContext(2, Math.round((b - a) * sr), sr);
      const merger = ctx.createChannelMerger(2);
      [440, 660].forEach((f, ch) => {
        const osc = ctx.createOscillator(); osc.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = 0.25;
        osc.connect(g).connect(merger, 0, ch); osc.start();
      });
      merger.connect(ctx.destination);
      return ctx.startRendering();
    },
  };
}

/** 2 s project: one solid image clip + a text clip with the handle. */
async function exportProject(): Promise<{ project: Project; image: Blob }> {
  const c = new OffscreenCanvas(540, 960);
  const g = c.getContext('2d')!;
  g.fillStyle = '#E0457B'; g.fillRect(0, 0, 540, 960);
  g.fillStyle = '#2050FF'; g.fillRect(0, 0, 540, 200); // blue band at the top
  const image = await c.convertToBlob({ type: 'image/png' });
  const ids = sequentialIds('e');
  const p0 = createProject({ name: 'Export Test', now: 0, newId: ids });
  const main = p0.tracks.find((t) => t.kind === 'video')!;
  const text = p0.tracks.find((t) => t.kind === 'text')!;
  const cmds: Command[] = [
    { type: 'asset.add', label: '', payload: { asset: { id: 'img', kind: 'image', name: 'red.png', uri: { scheme: 'blob', path: 'red.png' }, width: 540, height: 960 } } },
    { type: 'clip.add', label: '', payload: { trackId: main.id, start: 0, clip: { type: 'media', assetId: 'img', in: 0, speed: 1, duration: 2, effects: [] } } },
    { type: 'clip.add', label: '', payload: { trackId: text.id, start: 0, clip: { type: 'text', duration: 2, text: 'Studio47 @anshul_rathaur47', styleId: 'plain', effects: [], transform: { x: 0.5, y: 0.6, scale: 1, rotation: 0 } } } },
  ];
  const r = applyCommands(p0, cmds, { now: 0, newId: ids });
  if (!r.result.ok) throw new Error(r.result.error);
  return { project: r.project, image };
}

async function runExport(o: { preset?: Parameters<typeof ExportPipeline.run>[0]['preset']; rate?: number; noAac?: boolean; ffmpeg?: boolean; range?: [number, number] }) {
  const { project, image } = await exportProject();
  const frames = new MediaFrameProvider({ open: () => image, kind: () => 'image' });
  const sink = new BlobSink();
  const progress: number[] = [];
  const res: ExportResult = await ExportPipeline.run({
    project, compositorFactory: tinyFactory, frames, mixer: toneMixer(o.rate), sink, preset: o.preset, range: o.range,
    capabilities: o.noAac ? { canEncodeAudio: async () => false } : undefined,
    forceFfmpeg: o.ffmpeg, ffmpeg: o.ffmpeg ? { coreURL: ffmpegCoreURL, wasmURL: ffmpegWasmURL } : undefined,
    onProgress: (p) => progress.push(p.fraction),
  });
  frames.release();
  const bytes = new Uint8Array(await sink.blob.arrayBuffer());
  const monotonic = progress.every((x, i) => i === 0 || x >= progress[i - 1] - 1e-9);
  return { result: res, mp4: b64(bytes), size: bytes.length, progressCalls: progress.length, lastProgress: progress[progress.length - 1], monotonic };
}

const tests: Record<string, () => Promise<unknown>> = {
  async capabilities() {
    const r = await probeCapabilities();
    return { ...r, wasmRegisteredBefore: isWasmAacRegistered() };
  },

  async exportReel() { return runExport({}); },

  async exportAacFallback() {
    const plan = await planAudioEncoder({}, { probe: async () => false });
    const r = await runExport({ preset: { width: 360, height: 640 }, rate: 44100, noAac: true });
    return { plan, ...r, wasmRegistered: isWasmAacRegistered() };
  },

  async exportFfmpegWasm() {
    return runExport({ preset: { width: 360, height: 640 }, ffmpeg: true, range: [0, 1] });
  },

  async exportCancel() {
    const { project, image } = await exportProject();
    const frames = new MediaFrameProvider({ open: () => image, kind: () => 'image' });
    const ac = new AbortController();
    let aborted = false;
    const sink = { write() {}, close() {}, abort() { aborted = true; } };
    let err = '';
    try {
      await ExportPipeline.run({ project, compositorFactory: tinyFactory, frames, sink, signal: ac.signal, audio: 'silent', onProgress: (p) => { if (p.frame === 10) ac.abort(); } });
    } catch (e) { err = (e as Error).name; }
    return { err, aborted };
  },

  async probe() {
    const blob = await blobOf('cuts.mp4');
    const viaBlob = await probeMedia(new File([blob], 'cuts.mp4', { type: 'video/mp4' }));
    const viaUrl = await probeMedia(fx('cuts.mp4')); // UrlSource + HTTP Range
    const wav = await probeMedia(fx('beat120.wav'));
    const c = new OffscreenCanvas(30, 20); c.getContext('2d')!.fillRect(0, 0, 30, 20);
    const png = await probeMedia(new File([await c.convertToBlob()], 'x.png', { type: 'image/png' }));
    return { viaBlob, viaUrl, wav, png };
  },

  async frameProvider() {
    const blob = await blobOf('cuts.mp4');
    const fp = new MediaFrameProvider({ open: () => blob });
    const out: Record<string, unknown> = {};
    // Colour checks (preview and export) at 0.5 / 1.5 / 3.0 / 4.5 s.
    for (const t of [0.5, 1.5, 3.0, 4.5]) {
      out[`export@${t}`] = rgbOf((await fp.getFrame('v', t, 'export'))!);
      out[`preview@${t}`] = rgbOf((await fp.getFrame('v', t, 'preview'))!);
    }
    // Exact frames, out of order, incl. a cut boundary and an end-of-stream clamp.
    const exact: { t: number; rgb: string }[] = [];
    for (const t of [48 / 30, 1.0 - 1e-3, 1.0, 75 / 30 + 0.01, 60 / 30, 61 / 30, 2.0 / 30, 89 / 30, 10.0, -1]) exact.push({ t, rgb: rgbOf((await fp.getFrame('v', t, 'export'))!) });
    out.exact = exact;
    // Sequential export walk (like a real export) frames 40..70.
    const walk: string[] = [];
    for (let i = 40; i <= 70; i++) walk.push(rgbOf((await fp.getFrame('v', i / 30, 'export'))!));
    out.walk = walk;
    // Preview playback: 0..2 s sequentially; should reuse one iterator.
    const before = { ...fp.stats };
    const play: string[] = [];
    for (let i = 0; i < 60; i++) { const f = await fp.getFrame('v', 3 + i / 30 * 0.5, 'preview'); if (i % 15 === 0) play.push(rgbOf(f!)); }
    out.playStats = { iteratorStarts: fp.stats.iteratorStarts - before.iteratorStarts, seeks: fp.stats.previewSeeks - before.previewSeeks, decoded: fp.stats.previewDecoded - before.previewDecoded };
    out.play = play;
    // Scrub: 30 requests fired at once at pseudo-random times; the newest one must be exact.
    const times = Array.from({ length: 30 }, (_, i) => ((i * 7919) % 149) / 30 + 0.001);
    const scrub = await Promise.all(times.map((t) => fp.getFrame('v', t, 'preview')));
    out.scrub = { allResolved: scrub.every((f) => !!f), last: { t: times[times.length - 1], rgb: rgbOf(scrub[scrub.length - 1]!) }, stale: fp.stats.previewStale };
    // Image asset through the same provider.
    const ic = new OffscreenCanvas(64, 64); const g = ic.getContext('2d')!; g.fillStyle = '#00FF00'; g.fillRect(0, 0, 64, 64);
    const img = await ic.convertToBlob();
    const fp2 = new MediaFrameProvider({ open: (id) => (id === 'img' ? img : null) });
    const bmp = await fp2.getFrame('img', 1, 'export');
    out.image = { isBitmap: bmp instanceof ImageBitmap, rgb: rgbOf(bmp!, 1, 1), missing: await fp2.getFrame('nope', 0, 'export') };
    out.stats = fp.stats;
    fp.release(); fp2.release();
    return out;
  },

  async thumbs() {
    const blob = await blobOf('cuts.mp4');
    const worker = new ThumbsWorkerClient(new Worker(new URL('../../src/thumbs.worker.ts', import.meta.url), { type: 'module' }));
    const t0 = performance.now();
    const strip = await worker.thumbs(blob, { count: 10, height: 90 });
    const ms = performance.now() - t0;
    worker.terminate();
    const direct = await generateThumbs(blob, { count: 4, height: 48 });
    return {
      count: strip.frames.length, width: strip.width, height: strip.height, times: strip.frames.map((f) => f.t), ms,
      rgb: strip.frames.map((f) => rgbOf(f.bitmap)), bitmapSizes: strip.frames.map((f) => [f.bitmap.width, f.bitmap.height]),
      direct: { count: direct.frames.length, h: direct.height },
    };
  },

  async waveform() {
    const blob = await blobOf('beat120.wav');
    const worker = new WaveformWorkerClient(new Worker(new URL('../../src/waveform.worker.ts', import.meta.url), { type: 'module' }));
    const prog: number[] = [];
    const p = await worker.waveform(blob, { bucketsPerSecond: 100 }, undefined, (x) => prog.push(x));
    worker.terminate();
    const direct = await decodeWaveform(fx('beat120.wav'), { bucketsPerSecond: 100 });
    const video = await decodeWaveform(await blobOf('cuts.mp4'), { bucketsPerSecond: 50 });
    const wa = await decodeWaveformWebAudio(blob, { bucketsPerSecond: 100 }); // decodeAudioData fallback path
    let waDiff = 0; for (let i = 0; i < Math.min(wa.max.length, p.max.length); i++) waDiff = Math.max(waDiff, Math.abs(wa.rms[i] - p.rms[i])); // RMS: peaks of clicks differ after resampling to the context rate
    return {
      sampleRate: p.sampleRate, duration: p.duration, buckets: p.max.length, bucketsPerSecond: p.bucketsPerSecond,
      max: Array.from(p.max), min: Array.from(p.min), progressCalls: prog.length, lastProgress: prog[prog.length - 1],
      sameAsDirect: p.max.length === direct.max.length && p.max.every((v, i) => v === direct.max[i]),
      videoAudio: { duration: video.duration, peak: Math.max(...video.max) },
      webAudio: { buckets: wa.max.length, sampleRate: wa.sampleRate, maxDiff: waDiff },
    };
  },

  /** Rotated source (display matrix 90°, generated by run.mjs from cuts.mp4): drawn upright in both modes. */
  async rotated() {
    const blob = await (await fetch(new URL('/rot90.mp4', location.href))).blob();
    const probe = await probeMedia(new File([blob], 'rot90.mp4', { type: 'video/mp4' }));
    const fp = new MediaFrameProvider({ open: () => blob });
    const out: Record<string, unknown> = { probe: { width: probe.width, height: probe.height, rotation: probe.rotation } };
    const dims = (f: FrameSource) => [(f as { displayWidth?: number }).displayWidth ?? (f as { width: number }).width, (f as { displayHeight?: number }).displayHeight ?? (f as { height: number }).height];
    // Export walk over 8 frames: the ring of reused canvases must not overwrite frames still held.
    const held: FrameSource[] = [];
    for (let i = 0; i < 8; i++) held.push((await fp.getFrame('r', (10 + i) / 30, 'export'))!);
    out.exportDims = dims(held[7]);
    out.export = rgbOf(held[7], 90, 160);
    out.heldIntact = rgbOf(held[2], 90, 160); // frame 12, 5 calls ago: must still be frame 12 (testsrc2 animates every frame)
    const pv = (await fp.getFrame('r', 20 / 30, 'preview'))!;
    out.previewDims = dims(pv);
    out.preview = rgbOf(pv, 90, 160);
    fp.release();
    return out;
  },

  /** 60 fps preset from a 30 fps project: every exported frame must be evaluated at its own time. */
  async exportFps60() {
    const { project, image } = await exportProject();
    const frames = new MediaFrameProvider({ open: () => image, kind: () => 'image' });
    const ts: number[] = [];
    const factory: CompositorFactory = (o) => {
      const c = new TinyCompositor(o.width, o.height, o.frames);
      const render = c.render.bind(c);
      c.render = async (g) => { ts.push((g as RenderGraph).t); return render(g); };
      return c;
    };
    const sink = new BlobSink();
    const res = await ExportPipeline.run({ project, compositorFactory: factory, frames, sink, audio: 'none', range: [0, 0.5], preset: { preset: 'reels_1080x1920_60', width: 360, height: 640, fps: 60 } });
    frames.release();
    return { projectFps: project.format.fps, frames: res.frames, fps: res.fps, distinctTimes: new Set(ts).size, ts: ts.slice(0, 4) };
  },

  async qc() {
    const black = await runQc(await blobOf('black1s.mp4'));
    const cuts = await runQc(await blobOf('cuts.mp4'));
    return { black, cuts };
  },
};

(window as unknown as { __tests: typeof tests }).__tests = tests;
document.title = 'ready';
