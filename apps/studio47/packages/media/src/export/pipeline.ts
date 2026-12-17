/**
 * ExportPipeline: project → MP4 (H.264 + AAC) through WebCodecs/mediabunny, streamed to a sink.
 *
 * Per frame i (t = rangeStart + i/fps): `core.evaluate(project, t)` → `compositor.render(graph)` →
 * `CanvasSource.add(i/fps, 1/fps)` (awaited: encoder + writer backpressure). Audio is rendered once
 * by the `AudioMixer` (`buildOfflineMix`, OfflineAudioContext on the audio package side), conformed
 * to 48 kHz stereo and fed in 1 s `AudioSample`s interleaved with the video, so the muxer never
 * buffers more than ~1 s. The MP4 is `fastStart: 'reserve'` (moov near the start, IG-friendly) and
 * written through `StreamTarget` to a {@link WritableSink}.
 *
 * Encoder choice: {@link planVideoEncoder} ladder (prefer-hardware → no-preference → 16-aligned) and
 * {@link planAudioEncoder} (native AAC → WASM AAC → Opus). If no WebCodecs H.264 config works and
 * `ffmpeg` assets are provided, frames are rendered to JPEG and encoded by ffmpeg.wasm instead
 * (`@ffmpeg/ffmpeg` itself is only `import()`ed on that path, so it costs nothing otherwise).
 */
import {
  AudioSample, AudioSampleSource, CanvasSource, Mp4OutputFormat, Output, StreamTarget, type Quality,
} from 'mediabunny';
import {
  createRegistries, evaluate, projectDuration, toFrame,
  type AssetResolver, type AudioMixer, type AudioSourceResolver, type CompositorFactory, type CompositorOptions,
  type ExportSettings, type FontLoader, type FrameProvider, type Project, type Sec, type SfxCue,
} from '@s47/core';
import { planAudioEncoder, planVideoEncoder, type AudioEncodePlan, type CanEncodeAudioFn, type CanEncodeVideoFn, type VideoEncodePlan } from './capabilities.ts';
import { sinkToWritableStream, type WritableSink } from './sink.ts';
import { fitBitrateToSize, resolveExportSettings } from '../presets.ts';
import { encodeWithFfmpegWasm, type FfmpegWasmAssets, type PlanarAudio } from './ffmpegWasm.ts';

export type ExportPhase = 'prepare' | 'audio' | 'video' | 'finalize' | 'done';
export interface ExportProgress {
  phase: ExportPhase;
  /** Frames encoded so far / total. */
  frame: number; totalFrames: number;
  /** Overall 0..1 (audio mix ≈ 5 %, video ≈ 93 %, finalize 2 %). */
  fraction: number;
  /** Render+encode speed in frames per second (wall clock). */
  speed: number;
  /** Estimated seconds remaining. */
  eta: Sec;
  bytes: number;
}

export interface ExportRunOptions {
  project: Project;
  compositorFactory: CompositorFactory;
  /** Frame provider; the pipeline always asks it for `'export'` (exact) frames. */
  frames: FrameProvider;
  /** Audio mixer (from @s47/audio). Without one, a silent stereo track is written (`audio: 'auto'`). */
  mixer?: AudioMixer;
  sources?: AudioSourceResolver;
  sink: WritableSink;
  onProgress?: (p: ExportProgress) => void;
  signal?: AbortSignal;
  /** Preset id or settings override (default: `project.defaults.export`). */
  preset?: string | Partial<ExportSettings>;
  /** Timeline range to export (default: whole project). */
  range?: [Sec, Sec];
  /** Extra SFX cues for the mixer (transitions, captions, elements). */
  cues?: SfxCue[];
  /** 'auto' (mix if a mixer is given, else silence), 'silent', or 'none' (no audio track). */
  audio?: 'auto' | 'silent' | 'none';
  /** Extra compositor options (registries, assets, fonts, analysis, faceBox). */
  compositor?: Partial<Omit<CompositorOptions, 'width' | 'height' | 'frames' | 'canvas'>>;
  /** Injected encoder probes (tests / device quirks). */
  capabilities?: { canEncodeVideo?: CanEncodeVideoFn; canEncodeAudio?: CanEncodeAudioFn };
  /** MP4 layout: 'reserve' (default, moov first, streamable), false (moov last), 'in-memory'. */
  fastStart?: false | 'reserve' | 'in-memory';
  /** Local ffmpeg.wasm assets to enable the last-resort fallback encoder. */
  ffmpeg?: FfmpegWasmAssets;
  /** Force the ffmpeg.wasm path (testing / user choice). */
  forceFfmpeg?: boolean;
  /** Use a quality preset instead of an absolute bitrate (rarely needed). */
  quality?: Quality;
}

export interface ExportResult {
  frames: number; duration: Sec; fps: number; width: number; height: number;
  bytes: number; ms: number;
  video: VideoEncodePlan | { codec: 'avc'; encoder: 'ffmpeg-wasm'; width: number; height: number };
  audio: AudioEncodePlan | { codec: 'aac'; encoder: 'ffmpeg-wasm' } | null;
  warnings: string[];
}

const SR = 48000;
const AUDIO_CHUNK = SR; // 1 s per AudioSample

function abortError(signal?: AbortSignal): unknown {
  return signal?.reason ?? new DOMException('Export cancelled', 'AbortError');
}

/** Conform any planar audio to `channels`×`sampleRate` and exactly `length` frames (pad/trim). */
export function conformPlanar(a: PlanarAudio, sampleRate: number, channels: number, length: number): Float32Array[] {
  const src = a.channels.length ? a.channels : [new Float32Array(0)];
  let planes = src;
  if (a.sampleRate !== sampleRate) {
    // Windowed-sinc (Lanczos a=8) resampling with anti-alias cutoff when downsampling.
    const ratio = sampleRate / a.sampleRate;
    const outLen = Math.round(src[0].length * ratio);
    const cutoff = Math.min(1, ratio);
    const A = 8;
    planes = src.map((ch) => {
      const out = new Float32Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const x = i / ratio;
        const lo = Math.max(0, Math.ceil(x - A / cutoff)), hi = Math.min(ch.length - 1, Math.floor(x + A / cutoff));
        let s = 0, wsum = 0;
        for (let j = lo; j <= hi; j++) {
          const d = (x - j) * cutoff;
          const w = d === 0 ? 1 : (Math.sin(Math.PI * d) / (Math.PI * d)) * (Math.abs(d) < A ? Math.sin(Math.PI * d / A) / (Math.PI * d / A) : 0);
          s += ch[j] * w; wsum += w;
        }
        out[i] = wsum ? s / wsum : 0;
      }
      return out;
    });
  }
  const out: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    const from = planes.length === 1 ? planes[0] : planes[Math.min(c, planes.length - 1)];
    const p = new Float32Array(length);
    p.set(from.length > length ? from.subarray(0, length) : from);
    out.push(p);
  }
  return out;
}

/** AudioBuffer → planar copy (main thread only). */
function audioBufferToPlanar(b: AudioBuffer): PlanarAudio {
  return { sampleRate: b.sampleRate, channels: Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c).slice()) };
}

/** Resample with OfflineAudioContext when available (fast, native); else the JS sinc path. */
async function conformAudio(a: PlanarAudio, length: number): Promise<Float32Array[]> {
  if (a.sampleRate !== SR && typeof OfflineAudioContext !== 'undefined' && a.channels.length) {
    const ctx = new OfflineAudioContext(2, length, SR);
    const buf = ctx.createBuffer(a.channels.length, a.channels[0].length || 1, a.sampleRate);
    a.channels.forEach((ch, c) => buf.copyToChannel(ch as Float32Array<ArrayBuffer>, c));
    const node = ctx.createBufferSource();
    node.buffer = buf; node.connect(ctx.destination); node.start();
    const out = await ctx.startRendering();
    return [out.getChannelData(0).slice(), out.getChannelData(1).slice()];
  }
  return conformPlanar(a, SR, 2, length);
}

/**
 * The project as the export evaluates it. `core.evaluate` snaps `t` to `project.format.fps`, so a
 * preset whose fps differs from the project's (e.g. Reels 60 fps from a 30 fps project) would repeat
 * every other frame. The returned view carries the export fps (same object when they already match,
 * so the evaluate cache is shared with the editor).
 */
export function exportEvalProject(project: Project, fps: number): Project {
  return project.format.fps === fps ? project : { ...project, format: { ...project.format, fps } };
}

const defaultFonts: FontLoader = { ensure: async () => {}, isLoaded: () => true };

/** The export pipeline (stateless; `run` may be called repeatedly). */
export const ExportPipeline = {
  async run(o: ExportRunOptions): Promise<ExportResult> {
    const t0 = performance.now();
    const { project, signal } = o;
    const warnings: string[] = [];
    if (signal?.aborted) throw abortError(signal);
    const resolved = resolveExportSettings(project, o.preset);
    const fps = resolved.fps;
    const [r0, r1] = o.range ?? [0, projectDuration(project)];
    const nFrames = toFrame(Math.max(0, r1 - r0) + 1e-6, fps);
    if (nFrames <= 0) throw new Error('Export karne ke liye timeline khaali hai (duration 0).');
    const duration = nFrames / fps;
    const evalProject = exportEvalProject(project, fps);
    // Platform size caps (e.g. WhatsApp Status 16 MB): lower the bitrate up front instead of failing QC.
    const settings = { ...resolved, ...fitBitrateToSize(resolved, duration, resolved.maxBytes) };
    if (settings.videoBitrate < resolved.videoBitrate) warnings.push(`${resolved.maxBytes! / 1048576 | 0} MB limit ke liye bitrate ${(settings.videoBitrate / 1e6).toFixed(1)} Mbps kiya.`);
    if (settings.maxDuration && duration > settings.maxDuration + 1e-6) warnings.push(`Video ${duration.toFixed(1)} s ka hai; ${settings.preset} ki limit ${settings.maxDuration} s hai.`);

    let bytes = 0;
    let lastFrame = 0;
    const report = (phase: ExportPhase, frame: number, fraction: number) => {
      if (!o.onProgress) return;
      const el = (performance.now() - t0) / 1000;
      const speed = el > 0 ? frame / el : 0;
      const eta = fraction > 0 && fraction < 1 ? (el / fraction) * (1 - fraction) : 0;
      o.onProgress({ phase, frame, totalFrames: nFrames, fraction: Math.min(1, fraction), speed, eta, bytes });
    };
    report('prepare', 0, 0);

    // ---- encoders
    const videoPlan = o.forceFfmpeg ? null : await planVideoEncoder({ codec: settings.codec, width: settings.width, height: settings.height, fps, bitrate: settings.videoBitrate }, o.capabilities?.canEncodeVideo);
    const wantAudio = o.audio !== 'none';
    if (!videoPlan && !o.ffmpeg) throw new Error('Is device pe H.264 encoder nahi mila (WebCodecs). ffmpeg.wasm assets do ya Windows app use karo.');

    // ---- compositor (always fed exact frames)
    const exportFrames: FrameProvider = {
      getFrame: (id, t) => o.frames.getFrame(id, t, 'export'),
      prefetch: o.frames.prefetch?.bind(o.frames), release: o.frames.release?.bind(o.frames),
    };
    const assets: AssetResolver = o.compositor?.assets ?? { get: (id) => project.assets[id], image: () => undefined };
    const compositor = o.compositorFactory({
      registries: o.compositor?.registries ?? createRegistries(), assets, fonts: o.compositor?.fonts ?? defaultFonts,
      analysis: o.compositor?.analysis ?? ((id) => project.analysis[id]), faceBox: o.compositor?.faceBox,
      width: settings.width, height: settings.height, frames: exportFrames,
    });

    try {
      // ---- audio mix (5 %)
      let planes: Float32Array[] | null = null;
      if (wantAudio) {
        report('audio', 0, 0.01);
        const total = Math.round(duration * SR);
        if (o.mixer && o.audio !== 'silent') {
          const buf = await o.mixer.buildOfflineMix(project, { sources: o.sources ?? { sfxUrl: () => undefined, assetBlob: async () => { throw new Error('No audio sources'); } }, cues: o.cues, sampleRate: SR, range: [r0, r0 + duration] });
          if (signal?.aborted) throw abortError(signal);
          planes = await conformAudio(audioBufferToPlanar(buf), total);
        } else {
          planes = [new Float32Array(total), new Float32Array(total)];
        }
        report('audio', 0, 0.05);
      }

      if (!videoPlan) {
        return await runFfmpeg(o, { evalProject, settings, compositor, nFrames, fps, r0, planes, duration, warnings, t0, report: (f, fr) => { lastFrame = f; report('video', f, fr); } });
      }
      if (videoPlan.aligned) warnings.push(`Encoder ne ${settings.width}x${settings.height} reject kiya; ${videoPlan.width}x${videoPlan.height} pe encode hua (halka sa stretch).`);

      const audioPlan = planes ? await planAudioEncoder({ sampleRate: SR, channels: 2, bitrate: settings.audioBitrate }, o.capabilities?.canEncodeAudio ? { probe: o.capabilities.canEncodeAudio } : {}) : null;
      if (planes && !audioPlan) { warnings.push('Koi audio encoder nahi mila; video bina audio ke export hua.'); planes = null; }
      if (audioPlan) warnings.push(...audioPlan.warnings);

      // ---- output
      const encodeCanvas = videoPlan.aligned ? new OffscreenCanvas(videoPlan.width, videoPlan.height) : compositor.canvas;
      const blit = videoPlan.aligned ? (encodeCanvas as OffscreenCanvas).getContext('2d')! : null;
      const fastStart = o.fastStart ?? 'reserve';
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart }),
        target: new StreamTarget(sinkToWritableStream(o.sink, (end) => { bytes = end; }) as WritableStream, { chunked: true, chunkSize: 4 * 1024 * 1024 }),
      });
      const video = new CanvasSource(encodeCanvas, {
        codec: videoPlan.codec, bitrate: o.quality ?? settings.videoBitrate, keyFrameInterval: settings.keyFrameInterval,
        latencyMode: 'quality', bitrateMode: 'variable', hardwareAcceleration: videoPlan.hardwareAcceleration,
      });
      output.addVideoTrack(video, { frameRate: fps, maximumPacketCount: nFrames + 2 });
      let audioSrc: AudioSampleSource | null = null;
      if (planes && audioPlan) {
        audioSrc = new AudioSampleSource({ codec: audioPlan.codec, bitrate: audioPlan.bitrate });
        output.addAudioTrack(audioSrc, { maximumPacketCount: Math.ceil((planes[0].length / 960) * 1.1) + 32 });
      }
      output.setMetadataTags({ title: project.name, comment: `Made with Studio47 · ${project.defaults.handle}` });

      const onAbort = () => { void output.cancel().catch(() => {}); };
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        await output.start();
        let audioPos = 0; // frames of audio already added
        const feedAudioUntil = async (tSec: number) => {
          if (!audioSrc || !planes) return;
          const target = Math.min(planes[0].length, Math.ceil(tSec * SR));
          while (audioPos < target || (tSec >= duration && audioPos < planes[0].length)) {
            const n = Math.min(AUDIO_CHUNK, planes[0].length - audioPos);
            if (n <= 0) break;
            const data = new Float32Array(n * 2);
            data.set(planes[0].subarray(audioPos, audioPos + n), 0);
            data.set(planes[1].subarray(audioPos, audioPos + n), n);
            const s = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: audioPos / SR });
            try { await audioSrc.add(s); } finally { s.close(); }
            audioPos += n;
          }
        };

        for (let i = 0; i < nFrames; i++) {
          if (signal?.aborted) throw abortError(signal);
          const t = r0 + i / fps;
          await feedAudioUntil(i / fps + 1);
          const graph = evaluate(evalProject, t);
          await compositor.render(graph);
          if (blit) blit.drawImage(compositor.canvas, 0, 0, videoPlan.width, videoPlan.height);
          await video.add(i / fps, 1 / fps);
          lastFrame = i + 1;
          report('video', lastFrame, 0.05 + 0.93 * (lastFrame / nFrames));
        }
        await feedAudioUntil(duration);
        video.close();
        audioSrc?.close();
        report('finalize', nFrames, 0.98);
        await output.finalize();
        await o.sink.close();
      } catch (e) {
        if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => {});
        throw e;
      } finally {
        signal?.removeEventListener('abort', onAbort);
      }
      report('done', nFrames, 1);
      return {
        frames: nFrames, duration, fps, width: videoPlan.width, height: videoPlan.height, bytes, ms: Math.round(performance.now() - t0),
        video: videoPlan, audio: planes ? audioPlan : null, warnings,
      };
    } catch (e) {
      await o.sink.abort?.(e);
      if (signal?.aborted) throw abortError(signal);
      throw e;
    } finally {
      compositor.dispose();
      void lastFrame;
    }
  },
};

async function runFfmpeg(
  o: ExportRunOptions,
  x: { evalProject: Project; settings: ReturnType<typeof resolveExportSettings>; compositor: ReturnType<CompositorFactory>; nFrames: number; fps: number; r0: Sec; planes: Float32Array[] | null; duration: Sec; warnings: string[]; t0: number; report: (frame: number, fraction: number) => void },
): Promise<ExportResult> {
  x.warnings.push('WebCodecs H.264 encoder nahi mila; ffmpeg.wasm se export (slow) ho raha hai.');
  const { settings, compositor } = x;
  const snap = new OffscreenCanvas(settings.width, settings.height);
  const sctx = snap.getContext('2d')!;
  const bytes = await encodeWithFfmpegWasm({
    assets: o.ffmpeg!, width: settings.width, height: settings.height, fps: x.fps, totalFrames: x.nFrames,
    videoBitrate: settings.videoBitrate, maxBitrate: settings.maxBitrate, audioBitrate: settings.audioBitrate,
    audio: x.planes ? { sampleRate: SR, channels: x.planes } : null, signal: o.signal,
    async renderFrame(i) {
      await compositor.render(evaluate(x.evalProject, x.r0 + i / x.fps));
      sctx.drawImage(compositor.canvas, 0, 0, settings.width, settings.height);
      return snap.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    },
    onProgress: (f, i) => x.report(i + 1, 0.05 + 0.93 * f),
  });
  // Write in 4 MB slices so sinks with per-write limits (IPC, Capacitor) are happy.
  for (let off = 0; off < bytes.length; off += 4 * 1024 * 1024) await o.sink.write(off, bytes.subarray(off, Math.min(bytes.length, off + 4 * 1024 * 1024)));
  await o.sink.close();
  x.report(x.nFrames, 1);
  return {
    frames: x.nFrames, duration: x.duration, fps: x.fps, width: settings.width, height: settings.height, bytes: bytes.length,
    ms: Math.round(performance.now() - x.t0), video: { codec: 'avc', encoder: 'ffmpeg-wasm', width: settings.width, height: settings.height },
    audio: x.planes ? { codec: 'aac', encoder: 'ffmpeg-wasm' } : null, warnings: x.warnings,
  };
}
