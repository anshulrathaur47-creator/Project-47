/**
 * Last-resort encoder: single-thread ffmpeg.wasm (@ffmpeg/ffmpeg 0.12.15 + @ffmpeg/core 0.12.10),
 * used when WebCodecs cannot encode H.264 at all (e.g. an Android WebView without a usable
 * MediaCodec H.264 encoder). Loaded lazily (`import()`), so it costs nothing unless used.
 *
 * Never loads from a CDN: the caller passes LOCAL URLs of the core files. With Vite:
 *
 * ```ts
 * import coreURL from '@ffmpeg/core?url';          // node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js
 * import wasmURL from '@ffmpeg/core/wasm?url';     // node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm
 * const ffmpegAssets = { coreURL, wasmURL };       // bundled into dist/assets, served from the app origin
 * ```
 * `@ffmpeg/ffmpeg` spawns its own module worker via `new URL('./worker.js', import.meta.url)`, which
 * Vite bundles automatically; pass `classWorkerURL` only if your bundler cannot follow that pattern.
 * Single-thread core: no SharedArrayBuffer / COOP+COEP needed (Capacitor cannot send those headers).
 *
 * Strategy (bounded memory on phones): frames are written as JPEGs into the wasm FS in segments of
 * `segmentFrames`, each segment is encoded to raw Annex-B H.264 and the JPEGs are deleted; segments are
 * concatenated byte-wise (each starts with SPS/PPS + IDR) and finally muxed with the PCM audio
 * (AAC via ffmpeg's native encoder) into a fast-start MP4.
 */
export interface FfmpegWasmAssets {
  /** URL of `ffmpeg-core.js` (ESM build) on the app's own origin. */
  coreURL: string;
  /** URL of `ffmpeg-core.wasm`. */
  wasmURL: string;
  /** Optional URL of @ffmpeg/ffmpeg's `worker.js` when the bundler can't resolve it. */
  classWorkerURL?: string;
}

/** Planar float PCM (channel arrays of equal length). */
export interface PlanarAudio { sampleRate: number; channels: Float32Array[] }

export interface FfmpegEncodeOptions {
  assets: FfmpegWasmAssets;
  width: number; height: number; fps: number; totalFrames: number;
  /** Produce frame `i` as an encoded image (JPEG recommended, quality ≥ 0.9). */
  renderFrame(i: number): Promise<Blob>;
  audio?: PlanarAudio | null;
  videoBitrate: number; maxBitrate: number; audioBitrate: number;
  /** Frames per encode segment (default 150 = 5 s at 30 fps). */
  segmentFrames?: number;
  /** x264 preset (default 'veryfast'). */
  preset?: string;
  signal?: AbortSignal;
  onProgress?(fraction: number, frame: number): void;
  onLog?(line: string): void;
}

type FFmpegT = import('@ffmpeg/ffmpeg').FFmpeg;
let cached: { key: string; ff: Promise<FFmpegT> } | null = null;

/** Load (once) an ffmpeg.wasm instance from local asset URLs. Rejects CDN URLs outright. */
export async function loadFfmpegWasm(assets: FfmpegWasmAssets): Promise<FFmpegT> {
  if (!assets?.coreURL || !assets?.wasmURL) throw new Error('ffmpeg.wasm needs local coreURL and wasmURL (see ffmpegWasm.ts docs).');
  for (const u of [assets.coreURL, assets.wasmURL, assets.classWorkerURL]) {
    if (u && /(cdn\.jsdelivr|unpkg\.com|cdnjs|huggingface)/i.test(u)) throw new Error(`Refusing to load ffmpeg.wasm from a CDN: ${u}`);
  }
  const key = `${assets.coreURL}|${assets.wasmURL}`;
  if (cached?.key === key) return cached.ff;
  const ff = (async () => {
    const { FFmpeg } = await import('@ffmpeg/ffmpeg');
    const f = new FFmpeg();
    await f.load({ coreURL: assets.coreURL, wasmURL: assets.wasmURL, ...(assets.classWorkerURL ? { classWorkerURL: assets.classWorkerURL } : {}) });
    return f;
  })();
  cached = { key, ff };
  ff.catch(() => { if (cached?.key === key) cached = null; });
  return ff;
}

/** Terminate the cached instance (frees ~100 MB of wasm memory). */
export async function unloadFfmpegWasm(): Promise<void> {
  const c = cached; cached = null;
  if (c) (await c.ff.catch(() => null))?.terminate();
}

/** 16-bit PCM WAV bytes from planar float audio. */
export function encodeWav(a: PlanarAudio): Uint8Array {
  const nc = a.channels.length, n = a.channels[0]?.length ?? 0;
  const dataBytes = n * nc * 2;
  const out = new Uint8Array(44 + dataBytes);
  const dv = new DataView(out.buffer);
  const w4 = (o: number, s: string) => { for (let i = 0; i < 4; i++) out[o + i] = s.charCodeAt(i); };
  w4(0, 'RIFF'); dv.setUint32(4, 36 + dataBytes, true); w4(8, 'WAVE'); w4(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true); dv.setUint32(24, a.sampleRate, true);
  dv.setUint32(28, a.sampleRate * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true);
  w4(36, 'data'); dv.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const v = Math.max(-1, Math.min(1, a.channels[c][i]));
    dv.setInt16(o, v < 0 ? Math.round(v * 0x8000) : Math.round(v * 0x7fff), true); o += 2;
  }
  return out;
}

function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

/** Encode frames + audio to an MP4 with ffmpeg.wasm. Returns the file bytes. */
export async function encodeWithFfmpegWasm(o: FfmpegEncodeOptions): Promise<Uint8Array> {
  const ff = await loadFfmpegWasm(o.assets);
  const log = (e: { message: string }) => o.onLog?.(e.message);
  ff.on('log', log);
  const seg = Math.max(1, o.segmentFrames ?? 150);
  const vb = String(Math.round(o.videoBitrate)), mr = String(Math.round(o.maxBitrate)), buf = String(Math.round(o.maxBitrate * 2));
  const fps = String(o.fps);
  const parts: Uint8Array[] = [];
  const fname = (i: number) => `f${String(i).padStart(6, '0')}.jpg`;
  try {
    for (let s0 = 0; s0 < o.totalFrames; s0 += seg) {
      const s1 = Math.min(o.totalFrames, s0 + seg);
      for (let i = s0; i < s1; i++) {
        checkAbort(o.signal);
        const blob = await o.renderFrame(i);
        await ff.writeFile(fname(i), new Uint8Array(await blob.arrayBuffer()));
        o.onProgress?.((i + 1) / o.totalFrames * 0.9, i);
      }
      const out = `seg${s0}.h264`;
      const rc = await ff.exec(['-y', '-framerate', fps, '-start_number', String(s0), '-i', 'f%06d.jpg', '-frames:v', String(s1 - s0),
        '-vf', `scale=${o.width}:${o.height}:flags=bicubic,format=yuv420p`, '-c:v', 'libx264', '-preset', o.preset ?? 'veryfast',
        '-b:v', vb, '-maxrate', mr, '-bufsize', buf, '-g', String(Math.round(o.fps * 2)), '-bf', '0', '-f', 'h264', out], -1, { signal: o.signal });
      for (let i = s0; i < s1; i++) await ff.deleteFile(fname(i)).catch(() => {});
      if (rc !== 0) throw new Error(`ffmpeg.wasm segment encode failed (rc ${rc})`);
      parts.push((await ff.readFile(out)) as Uint8Array);
      await ff.deleteFile(out).catch(() => {});
    }
    checkAbort(o.signal);
    const total = parts.reduce((n, p) => n + p.length, 0);
    const all = new Uint8Array(total);
    let off = 0;
    for (const p of parts) { all.set(p, off); off += p.length; }
    parts.length = 0;
    await ff.writeFile('all.h264', all);
    const args = ['-y', '-framerate', fps, '-i', 'all.h264'];
    if (o.audio && o.audio.channels.length) {
      await ff.writeFile('audio.wav', encodeWav(o.audio));
      args.push('-i', 'audio.wav', '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', String(o.audioBitrate), '-ar', '48000', '-ac', '2');
    }
    args.push('-c:v', 'copy', '-t', (o.totalFrames / o.fps).toFixed(6), '-movflags', '+faststart', 'out.mp4');
    const rc = await ff.exec(args, -1, { signal: o.signal });
    if (rc !== 0) throw new Error(`ffmpeg.wasm mux failed (rc ${rc})`);
    const bytes = (await ff.readFile('out.mp4')) as Uint8Array;
    o.onProgress?.(1, o.totalFrames);
    return bytes;
  } finally {
    ff.off('log', log);
    for (const f of ['all.h264', 'audio.wav', 'out.mp4']) await ff.deleteFile(f).catch(() => {});
  }
}
